import type { Prisma, bulk_notices } from '@prisma/client';
import type { BulkNoticeDto } from './dto/bulk-notice.dto';

/** Projection of stored notices; no user id of anyone leaves the server. */
export async function toBulkNoticeViews(
  db: Pick<Prisma.TransactionClient, 'classes'>,
  tenantId: string,
  actorId: string,
  rows: bulk_notices[],
): Promise<BulkNoticeDto[]> {
  if (rows.length === 0) return [];
  const classes = await db.classes.findMany({
    where: { tenant_id: tenantId, id: { in: rows.map((r) => r.class_id) } },
    select: { id: true, name: true },
    take: rows.length,
  });
  const names = new Map(classes.map((c) => [c.id, c.name]));
  return rows.map((row) => ({
    id: row.id,
    class_name: names.get(row.class_id) ?? '',
    title: row.title,
    body: row.body,
    status: row.status,
    estimated_count: row.estimated_count,
    recipient_count: row.recipient_count,
    requested_by_me: row.requested_by === actorId,
    created_at: row.created_at.toISOString(),
    transport: 'TEST',
  }));
}
