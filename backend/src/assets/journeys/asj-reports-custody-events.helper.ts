import { PrismaService } from '../../prisma/prisma.service';
import type { CustodyEvent } from './asj-reports-custody.service';

/** Applied handover acknowledgements and assignment transitions for a page. */
export async function loadCustodyEvents(
  prisma: PrismaService,
  where: { tenant_id: string; organization_id: string },
  ids: string[],
): Promise<CustodyEvent[]> {
  if (ids.length === 0) return [];
  const [transitions, handovers] = await Promise.all([
    prisma.asset_assignment_transitions.findMany({
      where: { ...where, asset_id: { in: ids }, outcome: 'APPLIED' },
      select: { asset_id: true, created_at: true },
      take: ids.length * 20,
    }),
    prisma.asset_handovers.findMany({
      where: { ...where, asset_id: { in: ids }, state: 'ACKNOWLEDGED' },
      select: { handover_id: true, asset_id: true, recipient_id: true },
      take: ids.length * 20,
    }),
  ]);
  const acks = handovers.length
    ? await prisma.asset_handover_acks.findMany({
        where: {
          ...where,
          handover_id: { in: handovers.map((h) => h.handover_id) },
        },
        select: { handover_id: true, acknowledged_at: true },
        take: handovers.length,
      })
    : [];
  const ackAt = new Map(acks.map((a) => [a.handover_id, a.acknowledged_at]));
  const events: CustodyEvent[] = transitions.map((t) => ({
    asset_id: t.asset_id,
    at: t.created_at,
    holder: null,
  }));
  for (const h of handovers) {
    const at = ackAt.get(h.handover_id);
    if (at)
      events.push({
        asset_id: h.asset_id,
        at,
        holder: { type: 'user', id: h.recipient_id },
      });
  }
  return events;
}
