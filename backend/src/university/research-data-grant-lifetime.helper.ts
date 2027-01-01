import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import { intervalInvalid } from './university-research-calendar.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/** The registered intent conflict (same code and text as draftIntentConflict). */
function grantIntentConflict(): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_INTENT_CONFLICT,
    'This intent was already used for a different draft or grant',
  );
}

/**
 * Feature 77 FR-024 - how a research data purpose grant ends. Every grant
 * expires ("examiners and external reviewers receive purpose-scoped, expiring
 * access only", Least privilege): an issuer-set valid_to in the future is
 * mandatory, and an audited revocation by a research.grant.issue holder of the
 * project's school ends it earlier. A grant that is revoked, inactive, without
 * a valid_to, or at or past its valid_to satisfies no purpose check; every read
 * evaluates that at request time, so a revocation or an expiry takes effect on
 * the next request.
 */
export function currentDataGrantWhere(now: Date) {
  return {
    active: true,
    revoked_at: null,
    valid_to: { gt: now },
  } satisfies Prisma.research_data_grantsWhereInput;
}

/** The issuer's valid_to: mandatory (FR-024) and strictly in the future. */
export function grantValidTo(validTo: string | undefined, now: Date): Date {
  if (validTo === undefined) throw intervalInvalid('INTERVAL_INVALID');
  const at = new Date(validTo);
  if (!(at.getTime() > now.getTime()))
    throw intervalInvalid('INTERVAL_INVALID');
  return at;
}

/**
 * An active grant for the same holder, project and purpose whose valid_to has
 * passed is closed (active = false) before a new one is written, so the
 * one-active-grant index admits the re-issue. It is never reactivated.
 */
export async function closeExpiredGrants(
  tx: Db,
  scope: { tenantId: string; organizationId: string; projectId: string },
  holderUserId: string,
  purpose: string,
  now: Date,
) {
  await tx.research_data_grants.updateMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      project_id: scope.projectId,
      holder_user_id: holderUserId,
      purpose,
      active: true,
      valid_to: { lte: now },
    },
    data: { active: false },
  });
}

/**
 * Revokes one grant inside tenant, school and project scope, in one transaction
 * with its audit row. A grant outside that scope is 404. A repeat of the
 * committed revoke intent returns the revoked row; an already revoked grant
 * under another intent, or an intent already used for another grant, is an
 * intent conflict.
 */
export async function revokeDataGrant(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  project: ResearchProjectInScope,
  grantId: string,
  intentId: string,
  fence?: (tx: Db) => Promise<void>,
) {
  const { tenantId, userId } = context;
  const where = {
    id: grantId,
    tenant_id: tenantId,
    organization_id: project.organizationId,
    project_id: project.id,
  };
  const current = await prisma.research_data_grants.findFirst({ where });
  if (!current) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Research data grant not found',
    );
  }
  if (current.revoked_at !== null) {
    if (current.revoke_intent_id === intentId && current.revoked_by === userId)
      return current;
    throw grantIntentConflict();
  }
  try {
    return await prisma.$transaction(async (tx: Db) => {
      await fence?.(tx);
      const changed = await tx.research_data_grants.updateMany({
        where: { ...where, revoked_at: null },
        data: {
          active: false,
          revoked_at: new Date(),
          revoked_by: userId,
          revoke_intent_id: intentId,
        },
      });
      if (changed.count !== 1) throw grantIntentConflict();
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.grant.revoked',
          resource_type: 'research_data_grant',
          resource_id: current.id,
          school_id: project.organizationId,
          changes: { purpose: current.purpose },
          status: 'success',
        },
      });
      return tx.research_data_grants.findFirstOrThrow({
        where: { id: current.id, tenant_id: tenantId },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw grantIntentConflict();
    throw error;
  }
}
