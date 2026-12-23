import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { requireTenantId } from '../common/require-tenant-id';
import { RESTRICTION_ENFORCE_CAP } from '../communication/moderation/comm-moderation-restriction-enforce.helper';
import { withholdRestrictedPreviews } from '../notifications/notification-message-preview.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * features/feature-09 "FR-006 every reader of a restricted message": what a
 * same-key retry of either data export is answered with. The stored response
 * holds each notification body as first exported, so it is projected on the way
 * out. The stored row is not touched, and a failed lookup propagates so the
 * stored body is never returned unchecked.
 */

interface StoredExport {
  data: { notifications: Array<{ id: string; body: string }> };
}

/** The ids whose stored text may be answered now; an unfound row is not one. */
async function readableIds(
  prisma: PrismaService,
  tenantId: string,
  ids: readonly string[],
): Promise<Set<string>> {
  const readable = new Set<string>();
  const now = new Date();
  for (let from = 0; from < ids.length; from += RESTRICTION_ENFORCE_CAP) {
    const chunk = ids.slice(from, from + RESTRICTION_ENFORCE_CAP);
    const rows = await prisma.notifications.findMany({
      where: { tenant_id: tenantId, id: { in: chunk } },
      select: { id: true, body: true, metadata: true },
      take: chunk.length,
    });
    const visible = await withholdRestrictedPreviews(
      prisma,
      tenantId,
      rows,
      now,
    );
    for (const row of visible) {
      if (row.body !== '') readable.add(row.id);
    }
  }
  return readable;
}

export const exportReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
) => {
  // The service answers with `success`, so the envelope keeps it as it is.
  const stored = cached as StoredExport;
  const { notifications } = stored.data;
  const readable = await readableIds(
    prisma,
    requireTenantId(tenantId),
    notifications.map((n) => n.id),
  );
  return {
    ...stored,
    data: {
      ...stored.data,
      notifications: notifications.map((n) =>
        readable.has(n.id) ? n : { ...n, body: '' },
      ),
    },
  };
};
