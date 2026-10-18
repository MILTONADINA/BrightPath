import { ANNOUNCEMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** Applied-schema-compatible tenant-wide feed for university leadership. */
export function universityAnnouncements(
  prisma: PrismaService,
  tenantId: string,
) {
  return prisma.announcements.findMany({
    where: {
      tenant_id: tenantId,
      target_audience: { in: ['all', 'staff', 'students'] },
    },
    orderBy: { created_at: 'desc' },
    take: 5,
    omit: ANNOUNCEMENTS_UNAPPLIED_OMIT,
  });
}
