import { Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  RESEARCH_CATALOGUE_APPROVER_FAMILY,
  type ResearchCatalogueApproverPort,
} from './research-catalogue-approver.port';

const logger = new Logger('ResearchCatalogue');

export interface CatalogueActor {
  readonly tenantId: string;
  readonly userId: string;
  /** The provider session whose second factor each write reads again. */
  readonly sessionId: string | null;
}

/** The actor inside one school: every query and write predicates both. */
export interface CatalogueScope extends CatalogueActor {
  readonly organizationId: string;
}

export const WITH_REVOCATION = {
  research_family_activation_revocations: true,
} satisfies Prisma.research_family_activationsInclude;

export type ActivationRow = Prisma.research_family_activationsGetPayload<{
  include: typeof WITH_REVOCATION;
}>;

/**
 * FR-025: refused unless the school named this caller. The denial log carries
 * the reason only, never the caller, tenant or school.
 */
export async function requireCatalogueApprover(
  approver: ResearchCatalogueApproverPort,
  scope: CatalogueScope,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  let decision;
  try {
    decision = await approver.decision(
      scope.organizationId,
      RESEARCH_CATALOGUE_APPROVER_FAMILY,
      scope.userId,
      tx,
    );
  } catch {
    decision = 'LOOKUP_FAILED';
  }
  if (decision === 'NAMED_APPROVER') return;
  logger.warn(`research_catalogue_denied_total{reason=${decision}}`);
  const denial = new DomainException(
    ErrorCode.RESEARCH_AUTHORITY_MISSING,
    decision === 'APPROVER_NOT_NAMED_YET'
      ? 'No approver named yet. Invite a person and name them as the research catalogue approver.'
      : 'Only the named research catalogue approver can do this',
  );
  throw Object.assign(denial, { provenNoEffect: true });
}

/** FR-029: the proof may have run out while the change waited for its locks. */
export async function requireLiveFactor(
  tx: Prisma.TransactionClient,
  { userId, sessionId }: CatalogueScope,
): Promise<void> {
  if (await loadSessionElevation(tx, userId, sessionId)) return;
  throw new StepUpRefusal(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'Verify your second factor before saving this school record.',
  );
}

/** Thrown before the first write only, so the same key works once the cause is gone. */
const beforeAnyWrite = (code: ErrorCode, message: string) =>
  Object.assign(new DomainException(code, message), { provenNoEffect: true });

export const catalogueConflict = (message: string) =>
  beforeAnyWrite(ErrorCode.RESEARCH_VERSION_CONFLICT, message);

export const activationNotFound = () =>
  beforeAnyWrite(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Research family activation not found',
  );

export const catalogueIntentConflict = () =>
  new DomainException(
    ErrorCode.RESEARCH_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );

/** Serialises changes to one school's catalogue until the transaction ends. */
export async function lockSchoolCatalogue(
  tx: Prisma.TransactionClient,
  scope: CatalogueScope,
): Promise<void> {
  const key = `research_catalogue:${scope.tenantId}:${scope.organizationId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}

/** FR-026: the database clock, read after the locks, not the server's. */
export async function catalogueNow(
  tx: Prisma.TransactionClient,
): Promise<Date> {
  const [row] = await tx.$queryRaw<
    { now: Date }[]
  >`SELECT clock_timestamp() AS now`;
  return row.now;
}

/** The allow-listed view of one activation and its appended revocation. */
export function activationView(row: ActivationRow) {
  const revocation = row.research_family_activation_revocations;
  const revokedAt = revocation?.revoked_at ?? row.revoked_at;
  return {
    id: row.id,
    family: row.family,
    profile_version: row.profile_version,
    activated_at: row.activated_at,
    activated_by: row.activated_by,
    reason: row.reason,
    revoked_at: revokedAt,
    revoked_by: revocation?.revoked_by ?? null,
    revoke_reason: revocation?.reason ?? null,
    live: revokedAt === null,
  };
}

/** FR-028: the audit row and fact, on the transaction that made the change. */
export async function auditCatalogueChange(
  tx: Prisma.TransactionClient,
  scope: CatalogueScope,
  action:
    | 'research.family.drafted'
    | 'research.family.activated'
    | 'research.family.revoked',
  activation: { id: string; family: string; profile_version: string },
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: scope.tenantId,
      user_id: scope.userId,
      action,
      resource_type:
        action === 'research.family.drafted'
          ? 'research_family_draft'
          : 'research_family_activation',
      resource_id: activation.id,
      school_id: scope.organizationId,
      changes: {
        family: activation.family,
        profile_version: activation.profile_version,
      },
      status: 'success',
    },
  });
}
