import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertTimetableEntryFksInTenant } from './timetable-entry-tenant-guard';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import {
  assertValidSlot,
  assertValidSlotForUpdate,
} from './timetable-slot-guard';
import { coerceSlotTimes } from './timetable-time-coerce';
import { assertNoTimetableConflicts } from './timetable-conflict-guard';
import { assertNoConflictsForUpdate } from './timetable-update-conflict-guard';

@Injectable()
export class TimetableEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** True only for a canonical UUID string (used to gate optional id filters). */
  private isUuid(value?: string): value is string {
    return (
      typeof value === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      )
    );
  }

  async createEntry(
    data: Prisma.timetable_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    assertValidSlot(data);
    // R9-01: validate every client FK belongs to the caller's tenant before the
    // create — otherwise the include join below leaks the foreign tenant's
    // subject/section names and teacher PII.
    await assertTimetableEntryFksInTenant(this.prisma, tenantId, [data]);
    // R63: reject a teacher/class double-booking (checkConflicts was advisory-
    // only; the DB @@unique doesn't cover a teacher across two sections).
    await assertNoTimetableConflicts(this.prisma, tenantId, [data]);
    // Coerce the validated HH:MM strings to @db.Time-compatible Date values —
    // Prisma rejects the raw string with PrismaClientValidationError otherwise.
    return this.prisma.timetable_entries.create({
      data: { ...coerceSlotTimes(data), tenant_id: tenantId },
      include: {
        class_sections: true,
        subjects: true,
        staff: { select: STAFF_IDENTITY_SELECT },
      },
    });
  }

  async findEntries(
    tenantId: string,
    filters?: {
      timetableId?: string;
      classSectionId?: string;
      teacherId?: string;
      dayOfWeek?: string;
    },
  ) {
    const where: Prisma.timetable_entriesWhereInput = { tenant_id: tenantId };

    // id filters arrive as free-text (the DTO no longer enforces @IsUUID so the
    // endpoint can't hard-400). Apply an id filter only when it is a valid UUID;
    // a blank/garbage value is simply ignored (returns the unfiltered list).
    const { timetableId, classSectionId, teacherId, dayOfWeek } = filters ?? {};
    if (this.isUuid(timetableId)) where.timetable_id = timetableId;
    if (this.isUuid(classSectionId)) where.class_section_id = classSectionId;
    if (this.isUuid(teacherId)) where.teacher_id = teacherId;
    if (dayOfWeek) where.day_of_week = dayOfWeek;

    return this.prisma.timetable_entries.findMany({
      where,
      take: 100,
      include: {
        class_sections: true,
        subjects: true,
        staff: { select: STAFF_IDENTITY_SELECT },
        timetables: true,
      },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }

  async findEntryById(id: string, tenantId: string) {
    const entry = await this.prisma.timetable_entries.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        class_sections: true,
        subjects: true,
        staff: { select: STAFF_IDENTITY_SELECT },
        timetables: true,
      },
    });

    if (!entry) throw new NotFoundException('Timetable entry not found');
    return entry;
  }

  async updateEntry(
    id: string,
    tenantId: string,
    data: Prisma.timetable_entriesUncheckedUpdateInput,
  ) {
    const existing = await this.findEntryById(id, tenantId);
    // Re-run the create-path slot invariant over the MERGED row: a bare update
    // admitted start_time >= end_time that createEntry()'s assertValidSlot
    // rejects. The merge + @db.Time→"HH:MM" coercion live in the shared guard.
    assertValidSlotForUpdate(existing, data);
    // R14-01: verifying only the entry row's own tenant is insufficient — an
    // update that re-points a CLIENT-supplied FK (timetable_id / section /
    // subject / teacher) could aim it at a foreign tenant's row, which the
    // include join below would then leak (subject name/code, section name,
    // teacher staff+profiles PII). Re-run the create-path FK guard on the FK
    // fields PRESENT in this update body before the write. Only plain-string
    // values are validatable; nested update operators are not re-pointed FKs.
    const fkFields = [
      'timetable_id',
      'class_section_id',
      'subject_id',
      'teacher_id',
    ] as const;
    const presentFks: Partial<Record<(typeof fkFields)[number], string>> = {};
    for (const field of fkFields) {
      const value = data[field];
      if (typeof value === 'string') presentFks[field] = value;
    }
    if (Object.keys(presentFks).length > 0)
      await assertTimetableEntryFksInTenant(this.prisma, tenantId, [
        presentFks,
      ]);
    // R63 parity: run the SAME double-booking guard the create paths enforce
    // over the MERGED row, excluding this entry's own committed row (the
    // create-guard's excludeId parameter is unused, so a dedicated update
    // guard performs the self-excluding conflict count).
    await assertNoConflictsForUpdate(this.prisma, tenantId, existing, data, id);
    return this.prisma.timetable_entries.update({
      where: { id },
      // Coerce any HH:MM start/end string in the patch to a @db.Time Date; times
      // omitted from the update pass through untouched.
      data: { ...coerceSlotTimes(data), updated_at: new Date() },
      include: {
        class_sections: true,
        subjects: true,
        staff: { select: STAFF_IDENTITY_SELECT },
      },
    });
  }

  async deleteEntry(id: string, tenantId: string) {
    await this.findEntryById(id, tenantId);
    return this.prisma.timetable_entries.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async bulkCreateEntries(
    entries: Prisma.timetable_entriesUncheckedCreateInput[],
    tenantId: string,
  ) {
    // Mirror the single-create path's slot invariant over EVERY entry: the bound
    // DTO validates only the HH:MM format / period_number>=1, NOT the cross-field
    // start_time<end_time ordering, so without this a bulk insert would persist
    // domain-impossible slots (e.g. start 10:00, end 08:00) that createEntry()
    // 400s — corrupting the weekly grid / overlap logic. One bad slot 400s the
    // whole batch.
    entries.forEach((e) => assertValidSlot(e));
    // R9-01: reject the WHOLE batch if ANY client FK (timetable/section/subject/
    // teacher) is foreign — a single cross-tenant FK in the batch would later
    // leak the foreign tenant's data via findEntries' include join.
    await assertTimetableEntryFksInTenant(this.prisma, tenantId, entries);
    // R63: reject intra-batch AND vs-committed teacher/class double-bookings —
    // bulk import previously had no overlap check at all.
    await assertNoTimetableConflicts(this.prisma, tenantId, entries);
    const withTenant = entries.map((e) => ({
      ...coerceSlotTimes(e),
      tenant_id: tenantId,
    }));
    return this.prisma.timetable_entries.createMany({
      data: withTenant,
      skipDuplicates: true,
    });
  }

  async clearTimetable(timetableId: string, tenantId: string) {
    return this.prisma.timetable_entries.deleteMany({
      where: { timetable_id: timetableId, tenant_id: tenantId },
    });
  }

  /** Delete every timetable entry for a class section, tenant-scoped. */
  async clearByClass(classSectionId: string, tenantId: string) {
    const { count } = await this.prisma.timetable_entries.deleteMany({
      where: { class_section_id: classSectionId, tenant_id: tenantId },
    });
    return { success: true, deleted: count };
  }
}
