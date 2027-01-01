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
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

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
  window: { now: Date; validTo: Date },
  fence?: (tx: Db) => Promise<void>,
) {
  const { tenantId, userId } = context;
  try {
    return await prisma.$transaction(async (tx: Db) => {
      await fence?.(tx);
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
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.grant.created',
          resource_type: 'research_data_grant',
          resource_id: created.id,
          school_id: project.organizationId,
          changes: { purpose: dto.purpose, expires: true },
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
 * Feature 77 FR-024: the holder must be a principal with a role membership in
 * the same tenant covering the project's school (a row in that school, or a
 * tenant-wide row). The role label is not read: role rank grants nothing
 * (FR-022), the grant itself is the authority. An unknown id and a principal of
 * another tenant or school get the same audited 404, so the refusal never
 * tells them apart.
 */
export async function assertGrantHolder(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  organizationId: string,
  holderUserId: string,
): Promise<void> {
  const membership = await prisma.user_roles.findFirst({
    where: {
      user_id: holderUserId,
      tenant_id: context.tenantId,
      OR: [{ organization_id: organizationId }, { organization_id: null }],
    },
    select: { id: true },
  });
  if (!membership)
    await refuseGrant(prisma, context, organizationId, 'HOLDER_NOT_ELIGIBLE');
}

const REFUSALS = {
  SELF_GRANT: () =>
    new DomainException(
      ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
      'A research data grant cannot be issued to its own issuer',
    ),
  DRAFTER_CANNOT_ISSUE: () =>
    new DomainException(
      ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
      "The project's researcher or protocol submitter cannot issue its data grants",
    ),
  HOLDER_NOT_ELIGIBLE: () =>
    new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Grant holder not found'),
} as const;

/**
 * Audited grant refusal before any effect. The record names a reason only,
 * never the holder or the project.
 */
export async function refuseGrant(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  organizationId: string,
  reason: keyof typeof REFUSALS,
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
  throw REFUSALS[reason]();
}
