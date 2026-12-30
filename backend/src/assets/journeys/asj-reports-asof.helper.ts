import type { PrismaService } from '../../prisma/prisma.service';

type Where = { tenant_id: string; organization_id: string };

export interface AsOfStatus {
  status: string | null;
  outOfService: boolean;
}

/**
 * Reconstructs each page row's state at `asOf` from the append-only journey
 * records (disposal evidence and reversals, applied LOST/RETURN transitions,
 * out-of-service controls). A row with no journey record keeps its current
 * status; the register reports `sourceVersion` so this is explicit.
 */
export async function asOfStatuses(
  prisma: PrismaService,
  where: Where,
  rows: Array<{ id: string; status: string | null }>,
  asOf: Date,
): Promise<Map<string, AsOfStatus>> {
  const ids = rows.map((r) => r.id);
  const result = new Map<string, AsOfStatus>();
  if (ids.length === 0) return result;
  const [disposals, transitions, controls] = await Promise.all([
    prisma.asset_disposals.findMany({
      where: {
        ...where,
        asset_id: { in: ids },
        state: { in: ['DISPOSED', 'REVERSED'] },
      },
      select: { id: true, asset_id: true },
      take: ids.length * 10,
    }),
    prisma.asset_assignment_transitions.findMany({
      where: {
        ...where,
        asset_id: { in: ids },
        outcome: 'APPLIED',
        created_at: { lte: asOf },
      },
      select: { asset_id: true, kind: true, created_at: true },
      orderBy: { created_at: 'asc' },
      take: ids.length * 20,
    }),
    prisma.maintenance_out_of_service.findMany({
      where: {
        ...where,
        asset_id: { in: ids },
        created_at: { lte: asOf },
        OR: [{ released_at: null }, { released_at: { gt: asOf } }],
      },
      select: { asset_id: true },
      take: ids.length * 10,
    }),
  ]);
  const disposalIds = disposals.map((d) => d.id);
  const [evidence, reversals] = disposalIds.length
    ? await Promise.all([
        prisma.asset_disposal_evidence.findMany({
          where: {
            ...where,
            disposal_id: { in: disposalIds },
            created_at: { lte: asOf },
          },
          select: { disposal_id: true },
          take: disposalIds.length,
        }),
        prisma.asset_disposal_corrections.findMany({
          where: {
            ...where,
            disposal_id: { in: disposalIds },
            kind: 'REVERSAL',
            created_at: { lte: asOf },
          },
          select: { disposal_id: true },
          take: disposalIds.length,
        }),
      ])
    : [[], []];
  const disposedAt = new Set(evidence.map((e) => e.disposal_id));
  const reversed = new Set(reversals.map((r) => r.disposal_id));
  const journeyAssets = new Set(disposals.map((d) => d.asset_id));
  const disposedAssets = new Set(
    disposals
      .filter((d) => disposedAt.has(d.id) && !reversed.has(d.id))
      .map((d) => d.asset_id),
  );
  const lastLossState = new Map<string, boolean>();
  for (const t of transitions) {
    if (t.kind === 'LOST') lastLossState.set(t.asset_id, true);
    else if (t.kind === 'RETURN') lastLossState.set(t.asset_id, false);
  }
  const oos = new Set(controls.map((c) => c.asset_id));
  for (const row of rows) {
    let status = row.status;
    if (journeyAssets.has(row.id)) {
      status = disposedAssets.has(row.id)
        ? 'disposed'
        : status === 'disposed'
          ? 'in_use'
          : status;
    }
    if (lastLossState.has(row.id)) {
      status = lastLossState.get(row.id)
        ? 'lost'
        : status === 'lost'
          ? 'in_use'
          : status;
    }
    result.set(row.id, { status, outOfService: oos.has(row.id) });
  }
  return result;
}
