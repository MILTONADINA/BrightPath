import type { PrismaService } from '../prisma/prisma.service';
import { withholdRestrictedPreviews } from '../notifications/notification-message-preview.helper';

/**
 * The notification category of both data exports (self and staff). The preview
 * of a restricted message is withheld from either one (features/feature-09
 * "FR-006 every reader of a restricted message"); the row is still listed.
 */
export async function exportedNotifications(
  prisma: PrismaService,
  tenantId: string,
  rows: Awaited<ReturnType<PrismaService['notifications']['findMany']>>,
) {
  const visible = await withholdRestrictedPreviews(prisma, tenantId, rows);
  return visible.map((n) => ({
    id: n.id,
    subject: n.subject,
    body: n.body,
    channel: n.channel,
    status: n.status,
    created_at: n.created_at,
  }));
}
