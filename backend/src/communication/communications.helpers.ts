import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type CommRow = Prisma.communicationsGetPayload<Record<string, never>>;
export interface SenderProfile {
  full_name: string | null;
  avatar_url: string | null;
}
export interface RecipientCounts {
  recipients: number;
  sent: number;
  failed: number;
}

/** Fetch sender display profiles for a set of sender ids. */
export async function fetchSenderProfiles(
  prisma: PrismaService,
  tenantId: string,
  ids: string[],
): Promise<Map<string, SenderProfile>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const rows = await prisma.profiles.findMany({
    where: { id: { in: unique }, tenant_id: tenantId },
    select: { id: true, full_name: true, avatar_url: true },
    take: unique.length,
  });
  return new Map(
    rows.map((r) => [
      r.id,
      { full_name: r.full_name, avatar_url: r.avatar_url },
    ]),
  );
}

/** Per-communication recipient/sent/failed counts. */
export async function fetchRecipientCounts(
  prisma: PrismaService,
  tenantId: string,
  commIds: string[],
): Promise<Map<string, RecipientCounts>> {
  const ids = [...new Set(commIds.filter(Boolean))];
  const counts = new Map<string, RecipientCounts>();
  if (ids.length === 0) return counts;
  const grouped = await prisma.communication_recipients.groupBy({
    by: ['communication_id', 'delivery_status'],
    where: { tenant_id: tenantId, communication_id: { in: ids } },
    _count: { _all: true },
  });
  for (const g of grouped) {
    const c = counts.get(g.communication_id) ?? {
      recipients: 0,
      sent: 0,
      failed: 0,
    };
    c.recipients += g._count._all;
    if (g.delivery_status === 'sent' || g.delivery_status === 'delivered')
      c.sent += g._count._all;
    if (g.delivery_status === 'failed') c.failed += g._count._all;
    counts.set(g.communication_id, c);
  }
  return counts;
}

/** Map a communication row to the portal's CommunicationWithDetails shape. */
export function toCommunicationDetails(
  row: CommRow,
  sender: SenderProfile | null,
  counts: RecipientCounts,
) {
  return {
    id: row.id,
    type: row.type,
    subject: row.subject,
    body: row.body ?? '',
    status: row.status ?? 'draft',
    sent_at: row.sent_at?.toISOString() ?? null,
    created_at: row.created_at?.toISOString() ?? null,
    profiles: sender,
    _count: counts,
  };
}

/** Map a communication row to the parent-inbox / student-announcement shape. */
export function toInboxMessage(row: CommRow, sender: SenderProfile | null) {
  return {
    id: row.id,
    type: row.type,
    subject: row.subject,
    body: row.body ?? '',
    created_at: row.created_at?.toISOString() ?? null,
    sent_at: row.sent_at?.toISOString() ?? null,
    sender_name: sender?.full_name ?? 'School',
    profiles: sender ? { full_name: sender.full_name } : null,
  };
}
