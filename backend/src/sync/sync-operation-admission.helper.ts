import {
  type SecurityCapabilityGrantSource,
  assertSecurityCapabilityGranted,
} from '../security-ops/security-operations-capability.guard';
import type { Prisma } from '@prisma/client';
import type { OfflineBoundaryProfile } from '../common/graph-offline-boundaries-policy.helper';
import { requireAttendanceCaptureGrants } from '../attendance/attendance-capture-grant.helper';
import { assertSyncReplayPublished } from './offline-published-version.helper';
import type { SyncOperationDescriptor } from './sync-operation-catalogue';
import { refuseSecurityRoundRewrite } from './sync-security-round.runner';

/**
 * The record-independent part of a table's direct-route authority, run before
 * any target, base-version or intent read, so a refusal answers alike for
 * every record id (no existence oracle). Record-dependent checks stay in the
 * runners and SyncDeleteAuthzService, which also serve the legacy record and
 * conflict-resolution paths.
 *
 *   security_rounds.upsert  the `security.round.record` grant from the bound
 *                           grant source, as POST /security-ops/rounds
 *                           (feature 33 FR-007: a role label never implies a
 *                           security capability)
 *   security_rounds.delete  refused for everyone: no direct route deletes a
 *                           patrol round
 *   attendance_records.*    a current BP-ATTENDANCE-CAPTURE-001 grant somewhere
 *                           in the tenant (feature 01 FR-002); the class-level
 *                           grant and assignment check runs per record in the
 *                           direct routes' class helpers
 *                           (attendance-capture-grant.helper), then a published
 *                           offline version where the profile queues it
 *                           (feature 27 FR-015)
 */
export async function assertSyncOperationAdmissible(
  descriptor: SyncOperationDescriptor,
  securityGrants: SecurityCapabilityGrantSource | undefined,
  tenantId: string,
  userId: string,
  db: Prisma.TransactionClient,
  offlineProfile?: OfflineBoundaryProfile,
): Promise<void> {
  if (descriptor.table === 'attendance_records') {
    await requireAttendanceCaptureGrants(db, userId, tenantId);
    await assertSyncReplayPublished(descriptor, db, offlineProfile);
    return;
  }
  if (descriptor.table !== 'security_rounds') return;
  if (descriptor.action === 'delete') throw refuseSecurityRoundRewrite();
  await assertSecurityCapabilityGranted(securityGrants, tenantId, userId, [
    'security.round.record',
  ]);
}
