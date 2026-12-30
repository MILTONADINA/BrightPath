import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementLogDeviceAckPageDto,
  TvetPlacementLogPageQueryDto,
} from './dto/logbook-sync.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { loadLearnerSyncPlacement } from './tvet-logbook-sync.helper';

export const PLACEMENT_LOG_PAGE_MAX = 100;

export function pageOf(query?: TvetPlacementLogPageQueryDto) {
  const limit = Math.min(
    query?.limit ?? PLACEMENT_LOG_PAGE_MAX,
    PLACEMENT_LOG_PAGE_MAX,
  );
  const page = query?.page ?? 1;
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * US-92.7 truthful loss state: what the server has acknowledged per device for
 * the learner's own placement. An entry a device holds above
 * `last_acknowledged_seq` (or on a device not listed) is not saved on the
 * server; a client shows it as unsynced, and a lost device's unsynced entries
 * as lost, never as saved. Tenant, leaf-school, placement and author
 * predicates are explicit; at most 100 devices per page.
 */
export async function listLearnerDeviceAcks(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  attachmentId: string,
  query?: TvetPlacementLogPageQueryDto,
): Promise<TvetPlacementLogDeviceAckPageDto> {
  const p = await loadLearnerSyncPlacement(prisma, ctx, attachmentId);
  const { page, limit, skip } = pageOf(query);
  const groups = await prisma.placement_log_sync_records.groupBy({
    by: ['device_id'],
    where: {
      tenant_id: ctx.tenantId,
      organization_id: p.organizationId,
      placement_id: p.id,
      author_id: ctx.userId,
    },
    _max: { device_seq: true, server_received_at: true },
    _count: { _all: true },
    orderBy: { device_id: 'asc' },
    skip,
    take: limit + 1,
  });
  const items = groups.slice(0, limit).map((g) => ({
    device_id: g.device_id,
    last_acknowledged_seq: Number(g._max.device_seq ?? 0),
    acknowledged_entries: g._count._all,
    last_server_received_at: (
      g._max.server_received_at ?? new Date(0)
    ).toISOString(),
  }));
  return { items, page, limit, has_more: groups.length > limit };
}
