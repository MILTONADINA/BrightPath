import { PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Flag for an asset whose completed disposal its current row contradicts. */
export const DISPOSED_VERIFY = 'DISPOSED_VERIFY' as const;
/** Rows read per page; every read is keyset-paginated and bounded. */
export const DISPOSAL_CHECK_PAGE_SIZE = 100;
/** Hard ceiling of completed disposals one run may compare. */
export const DISPOSAL_CHECK_MAX_ROWS = 10_000;
/** Hard ceiling of contradicted disposals one run may report. */
export const DISPOSAL_CHECK_MAX_MISMATCHES = 100;

/** The terminal disposal state (FR-007); REVERSED returns custody by design. */
const COMPLETED_DISPOSAL_STATE = 'DISPOSED';
/** The asset status the disposal completion write sets. */
const DISPOSED_ASSET_STATUS = 'disposed';

export interface DisposedVerifyMismatch {
  flag: typeof DISPOSED_VERIFY;
  disposal_id: string;
  asset_id: string;
  organization_id: string;
  /** The current, contradicting status (null when the column is empty). */
  current_status: string | null;
}

export interface DisposalRestoreCheck {
  mismatches: DisposedVerifyMismatch[];
  /** False when the school-scope ceiling left leaves unchecked. */
  complete: boolean;
}

/**
 * School leaves inside one tenant to check: the caller's granted leaves, or,
 * when tenant-wide, the leaves holding a completed disposal (bounded).
 */
async function readCheckScopes(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationIds: string[] | null,
): Promise<{ ids: string[]; complete: boolean }> {
  if (organizationIds !== null) {
    return {
      ids: organizationIds.slice(0, DISPOSAL_CHECK_PAGE_SIZE),
      complete: organizationIds.length <= DISPOSAL_CHECK_PAGE_SIZE,
    };
  }
  const rows = await db.asset_disposals.findMany({
    where: { tenant_id: tenantId, state: COMPLETED_DISPOSAL_STATE },
    distinct: ['organization_id'],
    select: { organization_id: true },
    orderBy: { organization_id: 'asc' },
    take: DISPOSAL_CHECK_PAGE_SIZE,
  });
  return {
    ids: rows.map((r) => r.organization_id),
    complete: rows.length < DISPOSAL_CHECK_PAGE_SIZE,
  };
}

/**
 * FR-012 / BP-BLUEPRINT-0764-001: after a backup restore, a completed (DISPOSED)
 * disposal whose asset row is no longer `disposed` (it came back available,
 * assigned, in use, ...) is reported as DISPOSED_VERIFY. Read-only: it never
 * changes the asset or the disposal; the runbook's forward correction decides,
 * and availability is never restored from this signal. Every read predicates
 * tenant AND school leaf (Prisma bypasses RLS) and is keyset-bounded.
 */
export async function checkDisposalRestore(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationIds: string[] | null,
): Promise<DisposalRestoreCheck> {
  const scopes = await readCheckScopes(db, tenantId, organizationIds);
  const mismatches: DisposedVerifyMismatch[] = [];
  let read = 0;
  for (const organizationId of scopes.ids) {
    let afterId: string | null = null;
    for (;;) {
      const page: { id: string; asset_id: string }[] =
        await db.asset_disposals.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            state: COMPLETED_DISPOSAL_STATE,
            id: afterId ? { gt: afterId } : undefined,
          },
          select: { id: true, asset_id: true },
          orderBy: { id: 'asc' },
          take: DISPOSAL_CHECK_PAGE_SIZE,
        });
      // INV-TRUTH-006: past a ceiling the run fails; it never reports a part.
      if (read + page.length > DISPOSAL_CHECK_MAX_ROWS)
        throw new PayloadTooLargeException(
          'Disposal restore check exceeded the 10,000-row ceiling',
        );
      read += page.length;
      if (page.length > 0) {
        const assets = await db.assets.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            id: { in: page.map((d) => d.asset_id) },
          },
          select: { id: true, status: true },
          take: DISPOSAL_CHECK_PAGE_SIZE,
        });
        const status = new Map(assets.map((a) => [a.id, a.status]));
        for (const d of page) {
          if (!status.has(d.asset_id)) continue;
          const current = status.get(d.asset_id) ?? null;
          if (current === DISPOSED_ASSET_STATUS) continue;
          if (mismatches.length >= DISPOSAL_CHECK_MAX_MISMATCHES)
            throw new PayloadTooLargeException(
              'Disposal restore check found more than 100 contradicted disposals',
            );
          mismatches.push({
            flag: DISPOSED_VERIFY,
            disposal_id: d.id,
            asset_id: d.asset_id,
            organization_id: organizationId,
            current_status: current,
          });
        }
      }
      if (page.length < DISPOSAL_CHECK_PAGE_SIZE) break;
      afterId = page[page.length - 1].id;
    }
  }
  return { mismatches, complete: scopes.complete };
}
