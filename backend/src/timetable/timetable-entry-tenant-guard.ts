import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R9-01 tenant guard for the timetable-entry create / bulk-create paths.
 *
 * createEntry/bulkCreateEntries stamp the new row's tenant_id from the JWT but
 * write the CLIENT-supplied timetable_id / class_section_id / subject_id /
 * teacher_id FKs. Prisma bypasses RLS and the DB FK constraint only requires the
 * referenced row to exist in SOME tenant, so without these checks a tenant-A
 * admin could create an in-tenant entry (tenant A) referencing tenant-B's
 * timetable/section/subject/teacher. The read paths (findEntries/findEntryById)
 * then follow `include:{ class_sections, subjects, staff:{ profiles } }` with no
 * tenant predicate and leak the foreign tenant's subject name/code, section name,
 * and teacher staff+profiles PII. Mirrors timetable-schedules.assignTeacher's
 * Promise.all FK validation. For bulk, ALL distinct FKs are validated up front and
 * the WHOLE batch 404s if any single id is foreign.
 *
 * NB: class_sections / subjects / timetables have no deleted_at column, so only
 * staff (teacher_id) carries the soft-delete predicate.
 */
// Partial: the create paths pass the full FK set, while updateEntry (R14-01)
// passes only the FK fields PRESENT in the patch body. The guard tolerates
// missing FKs (uniq filters non-strings), so accepting a partial set is correct.
type EntryFks = Partial<
  Pick<
    Prisma.timetable_entriesUncheckedCreateInput,
    'timetable_id' | 'class_section_id' | 'subject_id' | 'teacher_id'
  >
>;

const uniq = (ids: (string | null | undefined)[]): string[] => [
  ...new Set(ids.filter((id): id is string => typeof id === 'string' && !!id)),
];

/**
 * Validate that every distinct FK across `entries` belongs to `tenantId`.
 * Throws NotFoundException (404) on the first foreign id, rejecting the whole
 * batch. Used for both the single-create (one entry) and bulk-create paths.
 */
export async function assertTimetableEntryFksInTenant(
  prisma: PrismaService,
  tenantId: string,
  entries: EntryFks[],
): Promise<void> {
  const timetableIds = uniq(entries.map((e) => e.timetable_id));
  const sectionIds = uniq(entries.map((e) => e.class_section_id));
  const subjectIds = uniq(entries.map((e) => e.subject_id));
  const teacherIds = uniq(entries.map((e) => e.teacher_id));

  const requireAll = async (
    ids: string[],
    find: (ids: string[]) => Promise<{ id: string }[]>,
    message: string,
  ) => {
    if (ids.length === 0) return;
    const found = await find(ids);
    if (found.length !== ids.length) throw new NotFoundException(message);
  };

  await Promise.all([
    requireAll(
      timetableIds,
      (ids) =>
        prisma.timetables.findMany({
          where: { id: { in: ids }, tenant_id: tenantId },
          select: { id: true },
          take: ids.length,
        }),
      'Timetable not found',
    ),
    requireAll(
      sectionIds,
      (ids) =>
        prisma.class_sections.findMany({
          where: { id: { in: ids }, tenant_id: tenantId },
          select: { id: true },
          take: ids.length,
        }),
      'Class section not found',
    ),
    requireAll(
      subjectIds,
      (ids) =>
        prisma.subjects.findMany({
          where: { id: { in: ids }, tenant_id: tenantId },
          select: { id: true },
          take: ids.length,
        }),
      'Subject not found',
    ),
    requireAll(
      teacherIds,
      (ids) =>
        prisma.staff.findMany({
          where: { id: { in: ids }, tenant_id: tenantId, deleted_at: null },
          select: { id: true },
          take: ids.length,
        }),
      'Teacher not found',
    ),
  ]);
}
