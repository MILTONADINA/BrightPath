import type { PrismaService } from '../prisma/prisma.service';

/** Load the bounded attendee page with canonical tenant-scoped profile identity. */
export async function listEventAttendeesWithProfiles(
  prisma: PrismaService,
  tenantId: string,
  eventId: string,
  query: { page?: number; limit?: number } = {},
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  const where = { event_id: eventId, tenant_id: tenantId, deleted_at: null };
  const [rows, total, attending, declined, checkedIn] = await Promise.all([
    prisma.event_attendees.findMany({
      where,
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.event_attendees.count({ where }),
    prisma.event_attendees.count({
      where: { ...where, response_status: { in: ['going', 'attending'] } },
    }),
    prisma.event_attendees.count({
      where: { ...where, response_status: { in: ['not_going', 'declined'] } },
    }),
    prisma.event_attendees.count({ where: { ...where, attended: true } }),
  ]);
  const profileIds = [
    ...new Set(
      rows.map((row) => row.user_id).filter((id): id is string => !!id),
    ),
  ];
  const profiles = profileIds.length
    ? await prisma.profiles.findMany({
        where: { id: { in: profileIds }, tenant_id: tenantId },
        select: { id: true, full_name: true, email: true },
        take: profileIds.length,
      })
    : [];
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  return {
    data: rows.map((row) => ({
      ...row,
      profile: row.user_id ? (profileById.get(row.user_id) ?? null) : null,
    })),
    meta: { page, limit, total, hasMore: page * limit < total },
    statistics: { totalInvited: total, attending, declined, checkedIn },
  };
}
