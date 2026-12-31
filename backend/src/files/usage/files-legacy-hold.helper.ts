/**
 * Feature 55 GR-11: is any evidence hold in force over the bytes a legacy path
 * names? Call it with the transaction that deletes: it row-locks every record
 * naming those bytes, the same lock a hold publication takes (GR-07).
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { StorageRemoveOutcome } from '../path-safety.helper';
import { EVIDENCE_HOLD_TARGET_FILE_OBJECT } from './files-use-states';

export const EVIDENCE_HOLD_TARGET_FILE_RECORD = 'file_record';

/** The provider delete runs while the rows stay locked. */
export const PURGE_TRANSACTION = { maxWait: 5_000, timeout: 60_000 };

interface NamedRow {
  id: string;
  organization_id: string | null;
  legal_hold?: boolean;
}

/**
 * A hold of the row's own school or a tenant-wide one. A row with no school is
 * tenant-wide content, which any school's hold on it preserves.
 */
const holdOn = (target_type: string, row: NamedRow) => ({
  target_type,
  target_id: row.id,
  ...(row.organization_id
    ? {
        OR: [
          { organization_id: row.organization_id },
          { organization_id: null },
        ],
      }
    : {}),
});

export async function legacyBytesHeld(
  tx: Prisma.TransactionClient,
  tenantId: string,
  paths: string[],
): Promise<boolean> {
  // Tenant-wide on purpose: the storage namespace is the tenant prefix.
  const records = await tx.$queryRaw<NamedRow[]>`
    SELECT id, organization_id FROM public.file_records
     WHERE tenant_id = ${tenantId}::uuid
       AND (path IN (${Prisma.join(paths)})
            OR promoted_path IN (${Prisma.join(paths)}))
     ORDER BY id FOR UPDATE`;
  const objects = await tx.$queryRaw<NamedRow[]>`
    SELECT id, organization_id, legal_hold FROM public.file_objects
     WHERE tenant_id = ${tenantId}::uuid
       AND server_path IN (${Prisma.join(paths)})
     ORDER BY id FOR UPDATE`;
  if (objects.some((row) => row.legal_hold)) return true;
  const targets = [
    ...records.map((row) => holdOn(EVIDENCE_HOLD_TARGET_FILE_RECORD, row)),
    ...objects.map((row) => holdOn(EVIDENCE_HOLD_TARGET_FILE_OBJECT, row)),
  ];
  if (targets.length === 0) return false;
  const hold = await tx.evidence_holds.findFirst({
    where: {
      tenant_id: tenantId,
      AND: [
        { OR: targets },
        // A legal hold never lapses by time.
        {
          OR: [
            { legal_hold: true },
            { expires_at: null },
            { expires_at: { gt: new Date() } },
          ],
        },
      ],
    },
    select: { id: true },
  });
  return hold !== null;
}

/** The rejected-upload delete: refused, and reported as such, while held. */
export async function removeUnlessHeld(
  prisma: PrismaService,
  tenantId: string,
  path: string,
  remove: () => Promise<StorageRemoveOutcome>,
): Promise<StorageRemoveOutcome> {
  return prisma.$transaction(
    async (tx) =>
      (await legacyBytesHeld(tx, tenantId, [path]))
        ? { error: { message: 'retained under an evidence hold' } }
        : remove(),
    PURGE_TRANSACTION,
  );
}
