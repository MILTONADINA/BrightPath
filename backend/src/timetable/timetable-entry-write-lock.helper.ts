import { Prisma } from '@prisma/client';

/**
 * Serialize timetable-entry conflict checks on stable parent rows.
 *
 * The concrete failure this prevents is two concurrent requests both finding
 * no overlapping committed entry and then booking the same teacher or room.
 * The new timetable_entries rows cannot be locked because they do not exist
 * yet, so the containing timetable is the natural stable row shared by every
 * conflicting write. Bulk imports lock every affected timetable in
 * deterministic id order so two multi-timetable imports cannot deadlock by
 * taking the parents in opposite orders.
 *
 * tenant_id is mandatory because backend Prisma uses service_role and bypasses
 * RLS; an id-only raw lock could otherwise serialize against another tenant.
 */
export async function lockTimetableEntryWriteScopes(
  tx: Prisma.TransactionClient,
  tenantId: string,
  timetableIds: Array<string | null | undefined>,
): Promise<void> {
  const ids = [
    ...new Set(
      timetableIds.filter(
        (id): id is string => typeof id === 'string' && id.length > 0,
      ),
    ),
  ].sort();
  if (ids.length === 0) return;

  const idList = Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`));
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM public.timetables
    WHERE tenant_id = ${tenantId}::uuid
      AND id IN (${idList})
    ORDER BY id
    FOR UPDATE
  `);
}
