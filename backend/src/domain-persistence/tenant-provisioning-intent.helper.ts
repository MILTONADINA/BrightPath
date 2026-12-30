import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  intentReused,
  isUniqueViolation,
} from './domain-persistence-identity.helper';
import {
  PROVISION_RECOVERY_HINTS,
  type DomainPersistenceProvisionResultView,
  type DomainPersistenceProvisionTenantDto,
} from './dto/domain-persistence-provision.dto';

/**
 * Lease on an uncommitted intent. The spec names `expires_at` but no duration;
 * this reuses the 24 h idempotency horizon (IdempotencyInterceptor) until the
 * owner sets one (open question). An expired uncommitted intent is ABANDONED.
 */
export const INTENT_LEASE_MS = 24 * 60 * 60 * 1000;

export type IntentRow = {
  id: string;
  state: string;
  provider_subject_hash: string;
  request_digest: string;
  tenant_id: string | null;
  organization_ids: string[];
  expires_at: Date;
};

type IntentStore = Pick<PrismaService, 'tenant_provisioning_intents'>;

const INTENT_SELECT = {
  id: true,
  state: true,
  provider_subject_hash: true,
  request_digest: true,
  tenant_id: true,
  organization_ids: true,
  expires_at: true,
} as const;

/** PROVISIONING class row: looked up only by its globally unique intent id. */
export function findProvisioningIntent(
  db: IntentStore,
  intentId: string,
): Promise<IntentRow | null> {
  return db.tenant_provisioning_intents.findUnique({
    where: { intent_id: intentId },
    select: INTENT_SELECT,
  });
}

export function provisioningSubjectConflict(): DomainException {
  return new DomainException(
    ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT,
    'Provisioning subject does not match this intent',
  );
}

/**
 * Insert the PENDING intent. A concurrent duplicate of the same intent wins
 * or loses the unique insert and both re-read the same row; another live
 * intent for the same subject trips the partial unique index and is refused.
 */
export async function createProvisioningIntent(
  db: IntentStore,
  args: {
    dto: DomainPersistenceProvisionTenantDto;
    subjectHash: string;
    digest: string;
    operatorId: string;
    now: Date;
  },
): Promise<IntentRow> {
  try {
    await db.tenant_provisioning_intents.create({
      data: {
        intent_id: args.dto.intent_id,
        provider_subject_hash: args.subjectHash,
        request_digest: args.digest,
        topology: args.dto.topology,
        state: 'PENDING',
        recovery_owner: 'platform-operations',
        operator_id: args.operatorId,
        expires_at: new Date(args.now.getTime() + INTENT_LEASE_MS),
      },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
  const row = await findProvisioningIntent(db, args.dto.intent_id);
  if (!row || row.provider_subject_hash !== args.subjectHash) {
    throw provisioningSubjectConflict();
  }
  if (row.request_digest !== args.digest) throw intentReused();
  return row;
}

export function intentExpired(intent: IntentRow, now: Date): boolean {
  return (
    intent.state !== 'COMMITTED' && intent.expires_at.getTime() < now.getTime()
  );
}

export async function abandonProvisioningIntent(
  db: IntentStore,
  intent: IntentRow,
): Promise<IntentRow> {
  await db.tenant_provisioning_intents.updateMany({
    where: { id: intent.id, state: { in: ['PENDING', 'FAILED'] } },
    data: { state: 'ABANDONED', updated_at: new Date() },
  });
  return { ...intent, state: 'ABANDONED' };
}

/** The aggregate rolled back: record the failure so recovery is visible. */
export async function failProvisioningIntent(
  db: IntentStore,
  id: string,
  error: unknown,
): Promise<void> {
  const code = error instanceof DomainException ? error.code : 'INTERNAL';
  await db.tenant_provisioning_intents.updateMany({
    where: { id, state: { in: ['PENDING', 'FAILED'] } },
    data: { state: 'FAILED', failure_code: code, updated_at: new Date() },
  });
}

export function provisioningView(
  intent: IntentRow,
  owner: Pick<
    DomainPersistenceProvisionResultView,
    'owner_state' | 'owner_invitation_expires_at'
  > = {
    owner_state: null,
    owner_invitation_expires_at: null,
  },
): DomainPersistenceProvisionResultView {
  const committed = intent.state === 'COMMITTED';
  return {
    tenant_id: committed ? intent.tenant_id : null,
    organization_ids: committed ? intent.organization_ids : [],
    state: intent.state,
    recovery_hint:
      committed && owner.owner_state === 'INVITATION_UNUSABLE'
        ? OWNER_INVITATION_RECOVERY_HINT
        : (PROVISION_RECOVERY_HINTS[intent.state] ?? null),
    owner_state: committed ? owner.owner_state : null,
    owner_invitation_expires_at: committed
      ? owner.owner_invitation_expires_at
      : null,
  };
}

/** OWNER-INVITE-001: recovery from an unusable owner invitation. */
export const OWNER_INVITATION_RECOVERY_HINT =
  'The owner invitation is no longer usable; revoke it and issue a new administrator invitation for this school.';
