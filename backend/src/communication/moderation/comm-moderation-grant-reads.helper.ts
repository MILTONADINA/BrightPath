import { liveTenantSchoolRoleGrantRead } from '../../auth/role-grants/role-grant.resolver';
import type { CapabilityHoldingClient } from '../../auth/role-grants/school-capability-holding.helper';
import { schoolsHolding } from '../../auth/role-grants/school-capability-schools.helper';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../outbox/comm-stored-grants';

/**
 * features/feature-09 FR-024.b. The two tenant-wide questions moderation asks of
 * the stored grants. They are read through `db`, so a caller inside a writing
 * transaction reads the live rows there. A source that answers them itself is
 * asked; any other source that is not the stored one answers nothing.
 */
export type ModerationGrantDb = CapabilityHoldingClient;

export async function moderationSchools(
  source: CommCapabilityGrantSource,
  ask: Parameters<NonNullable<CommCapabilityGrantSource['schoolsGranted']>>[0],
  db: ModerationGrantDb,
): Promise<string[]> {
  if (source.schoolsGranted) return source.schoolsGranted(ask);
  if (!(source instanceof StoredCommCapabilityGrants)) return [];
  return schoolsHolding(
    ask.tenantId,
    ask.actorId,
    ask.capability,
    new Date(),
    db,
    ask.secondFactorVerified,
  );
}

export async function isModerationGrantApprover(
  source: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  db: ModerationGrantDb,
): Promise<boolean> {
  if (source.isGrantApprover) return source.isGrantApprover(tenantId, actorId);
  if (!(source instanceof StoredCommCapabilityGrants)) return false;
  const read = await liveTenantSchoolRoleGrantRead(db, {
    tenantId,
    principalId: actorId,
    roles: ['school_administrator'],
    now: new Date(),
  });
  return read.rows.length > 0;
}
