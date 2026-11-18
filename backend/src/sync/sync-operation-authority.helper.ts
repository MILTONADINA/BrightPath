import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { rolesEffectiveInOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  SyncOperationAuthorityTupleDto,
  SyncOperationRecordDto,
} from './dto/sync-operation-record.dto';
import { SyncOfflineProfile } from './sync-offline-profile';
import {
  assertIntentMatches,
  findOperationIntent,
} from './sync-operation-intent.helper';

/** Terminal intent status recorded for an FR-013 changed-authority refusal. */
export const CHANGED_AUTHORITY_INTENT_STATUS = 'CHANGED_AUTHORITY';

/**
 * Which part of the captured tuple no longer holds. A category only: it names
 * nothing protected (the actor's own authority, never another record).
 */
export type ChangedAuthorityReason =
  | 'SCHOOL'
  | 'ROLES'
  | 'PROFILE'
  | 'ROSTER_UNVERIFIABLE';

/** The request-scoped client: the gate runs before the operation transaction. */
export type AuthorityDb = PrismaService;

function changedAuthority(reason?: ChangedAuthorityReason): DomainException {
  return new DomainException(
    ErrorCode.SYNC_AUTHORITY_CHANGED,
    'Authority changed since the intent was captured',
    reason ? { reason } : undefined,
  );
}

/**
 * Compares the captured tuple with the actor's CURRENT authority, read from the
 * verified session's own role rows (tenant AND school predicates). The tuple is
 * never used to grant: it can only turn an otherwise-allowed send into
 * CHANGED_AUTHORITY. Returns null when nothing changed.
 */
export async function compareCapturedAuthority(
  db: AuthorityDb,
  tenantId: string,
  userId: string,
  tuple: SyncOperationAuthorityTupleDto,
  profile: SyncOfflineProfile,
): Promise<ChangedAuthorityReason | null> {
  // academic_assignment_versions is not in this schema: a captured roster
  // version cannot be verified, so it is refused, never silently committed.
  if (tuple.roster_version !== undefined && tuple.roster_version !== null) {
    return 'ROSTER_UNVERIFIABLE';
  }
  if (tuple.profile_version !== profile.profile_version) return 'PROFILE';
  const school = await db.organizations.findFirst({
    where: { id: tuple.school_id, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) return 'SCHOOL';
  const rows = await db.user_roles.findMany({
    // prisma-scan-allow-unbounded: the comparison needs the caller's complete
    // role set in ONE school; DISTINCT bounds it by the finite role catalogue.
    where: {
      tenant_id: tenantId,
      user_id: userId,
      OR: [{ organization_id: tuple.school_id }, { organization_id: null }],
    },
    select: { role: true, organization_id: true },
    distinct: ['role', 'organization_id'],
  });
  const current = new Set(
    rolesEffectiveInOrganization(rows, tuple.school_id).map((r) =>
      r.toLowerCase(),
    ),
  );
  if (current.size === 0) return 'SCHOOL';
  const captured = new Set(tuple.roles.map((r) => r.toLowerCase()));
  if (captured.size !== current.size) return 'ROLES';
  for (const role of captured) if (!current.has(role)) return 'ROLES';
  return null;
}

/**
 * Records the refusal on the intent (terminal, no effect) with its audit row in
 * ONE transaction, so authenticated status answers CHANGED_AUTHORITY after a
 * reconnect. The school is not stored: a narrowed actor may have lost it, and
 * the status read still binds the row to its own principal and tenant.
 * Returns the status of the row that now owns the intent id.
 */
async function recordChangedAuthority(
  db: AuthorityDb,
  tenantId: string,
  userId: string,
  dto: SyncOperationRecordDto,
  reason: ChangedAuthorityReason,
): Promise<string | null> {
  return db.$transaction(async (tx) => {
    const claimed = await tx.sync_operation_intents.createMany({
      data: [
        {
          tenant_id: tenantId,
          intent_id: dto.intent_id,
          operation_id: dto.operation_id,
          record_id: dto.record_id,
          semantic_digest: dto.semantic_digest,
          idempotency_key: dto.idempotency_key,
          principal_id: userId,
          organization_id: null,
          status: CHANGED_AUTHORITY_INTENT_STATUS,
        },
      ],
      skipDuplicates: true,
    });
    if (claimed.count !== 1) {
      const owner = await findOperationIntent(tx, tenantId, dto.intent_id);
      return owner ? String(owner.status) : null;
    }
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'sync.operation.changed_authority',
        resource_type: 'SyncOperationIntent',
        resource_id: dto.record_id,
        school_id: null,
        changes: {
          via: 'offline-sync',
          operation_id: dto.operation_id,
          intent_id: dto.intent_id,
          reason,
        },
        status: 'denied',
      },
    });
    return CHANGED_AUTHORITY_INTENT_STATUS;
  });
}

/**
 * FR-013 gate, run before scope resolution and before any effect:
 *  1. an intent already refused as CHANGED_AUTHORITY stays refused on every
 *     replay (same intent id, same content), never re-evaluated into an effect;
 *  2. an intent already claimed or committed follows the existing idempotency
 *     path keyed by intent_id (a committed replay answers success, no effect);
 *  3. otherwise a captured tuple that no longer matches is recorded as
 *     CHANGED_AUTHORITY and answered SYNC.AUTHORITY.CHANGED (409).
 * Without a captured tuple the operation proceeds under the existing checks.
 */
export async function assertCapturedAuthorityCurrent(
  db: AuthorityDb,
  tenantId: string,
  userId: string,
  dto: SyncOperationRecordDto,
  profile: SyncOfflineProfile,
): Promise<void> {
  const stored = await findOperationIntent(db, tenantId, dto.intent_id);
  if (stored) {
    assertIntentMatches(stored, dto);
    if (String(stored.status) === CHANGED_AUTHORITY_INTENT_STATUS) {
      throw changedAuthority();
    }
    return;
  }
  const tuple = dto.captured_authority;
  if (!tuple) return;
  const reason = await compareCapturedAuthority(
    db,
    tenantId,
    userId,
    tuple,
    profile,
  );
  if (!reason) return;
  const owner = await recordChangedAuthority(db, tenantId, userId, dto, reason);
  if (owner === CHANGED_AUTHORITY_INTENT_STATUS) throw changedAuthority(reason);
  // A concurrent request owns the intent id: committed answers through the
  // normal replay path; anything else is the existing concurrent-claim refusal.
  if (owner === 'COMMITTED') return;
  throw new DomainException(
    ErrorCode.SYNC_INTENT_CONFLICT,
    'Intent was claimed by a concurrent request',
  );
}
