import type { Prisma } from '@prisma/client';
import { nativeMayQueue } from '../common/graph-offline-boundaries-journeys.helper';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  type OfflineBoundaryProfile,
} from '../common/graph-offline-boundaries-policy.helper';
import { assertOfflineOperationAdmitted } from '../offline/offline-boundaries.helper';
import {
  OFFLINE_NAMEABLE_OPERATIONS,
  versionKey,
} from '../offline/offline-nameable-operations';

/** Sync table and action -> the nameable catalogue operation it performs. */
const NAMED_BY: Readonly<Record<string, string>> = Object.freeze({
  'attendance_records.upsert': 'attendance.capture.commit',
});

/**
 * Feature 27 FR-015: a queued record of an operation the compiled profile lets
 * a device queue also needs a published version naming it. Only refuses, with
 * the code the native client keeps the record under, so withdrawn work is never
 * dropped. While the profile admits no queued operation this reads nothing.
 */
export async function assertSyncReplayPublished(
  descriptor: { table: string; action: string },
  db: Prisma.TransactionClient,
  profile: OfflineBoundaryProfile = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  now: Date = new Date(),
): Promise<void> {
  const named = NAMED_BY[`${descriptor.table}.${descriptor.action}`];
  const operation = OFFLINE_NAMEABLE_OPERATIONS.find(
    (o) => o.catalogue_operation_id === named,
  );
  if (!operation) return;
  const id = operation.catalogue_operation_id;
  if (!nativeMayQueue(id, profile).allowed) return;
  const published = await db.surface_offline_boundary.findFirst({
    where: {
      ...versionKey(operation),
      custody_class: operation.custody_class,
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true },
  });
  assertOfflineOperationAdmitted(published !== null, id);
}
