import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import { draftIntentConflict } from './university-research-drafts.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { closeExpiredGrants } from './research-data-grant-lifetime.helper';
import type { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';

type Db = Prisma.TransactionClient;

/**
 * Feature 77 FR-010 / FR-024 - writes one purpose grant and its audit row in
 * one transaction, in the project's tenant and school. An expired grant of the
 * same holder, project and purpose is closed first so the re-issue is admitted;
 * a concurrent duplicate intent is an intent conflict.
 */
export async function insertDataGrant(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  project: ResearchProjectInScope,
  dto: CreatePurposeGrantDto,
  window: { now: Date; validTo: Date | null },
) {
  const { tenantId, userId } = context;
  try {
    return await prisma.$transaction(async (tx: Db) => {
      await closeExpiredGrants(
        tx,
        {
          tenantId,
          organizationId: project.organizationId,
          projectId: project.id,
        },
        dto.holder_user_id,
        dto.purpose,
        window.now,
      );
      const created = await tx.research_data_grants.create({
        data: {
          tenant_id: tenantId,
          organization_id: project.organizationId,
          project_id: project.id,
          holder_user_id: dto.holder_user_id,
          purpose: dto.purpose,
          granted_by: userId,
          intent_id: dto.intent_id,
          valid_to: window.validTo,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.grant.created',
          resource_type: 'research_data_grant',
          resource_id: created.id,
          school_id: project.organizationId,
          changes: { purpose: dto.purpose, expires: window.validTo !== null },
          status: 'success',
        },
      });
      return created;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw draftIntentConflict();
    throw error;
  }
}

/**
 * Audited grant refusal before any effect. The record names a reason only,
 * never the holder or the project.
 */
export async function refuseGrant(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  organizationId: string,
  reason: 'SELF_GRANT',
): Promise<never> {
  await prisma.audit_logs.create({
    data: {
      tenant_id: context.tenantId,
      user_id: context.userId,
      action: 'research.grant.denied',
      resource_type: 'research_data_grant',
      resource_id: null,
      school_id: organizationId,
      changes: { reason },
      status: 'denied',
    },
  });
  throw new DomainException(
    ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
    'A research data grant cannot be issued to its own issuer',
  );
}
