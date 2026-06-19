import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertTimetableEntryFksInTenant } from './timetable-entry-tenant-guard';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';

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

  /** Reject impossible slots (end before start, non-positive period). */
  private assertValidSlot(data: Prisma.timetable_entriesUncheckedCreateInput) {
    const toMin = (t: unknown): number | null => {
      if (typeof t !== 'string') return null;
      const [h, m] = t.split(':').map(Number);
      return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
    };
    const s = toMin(data.start_time);
    const e = toMin(data.end_time);
    if (s != null && e != null && s >= e)
      throw new BadRequestException('start_time must be before end_time');
    if (data.period_number != null && Number(data.period_number) < 1)
      throw new BadRequestException('period_number must be >= 1');
  }

  async createEntry(
    data: Prisma.timetable_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    this.assertValidSlot(data);
    // R9-01: validate every client FK belongs to the caller's tenant before the
    // create — otherwise the include join below leaks the foreign tenant's
    // subject/section names and teacher PII.
    await assertTimetableEntryFksInTenant(this.prisma, tenantId, [data]);
    return this.prisma.timetable_entries.create({
      data: { ...data, tenant_id: tenantId },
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
    await this.findEntryById(id, tenantId);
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
    return this.prisma.timetable_entries.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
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
    // R9-01: reject the WHOLE batch if ANY client FK (timetable/section/subject/
    // teacher) is foreign — a single cross-tenant FK in the batch would later
    // leak the foreign tenant's data via findEntries' include join.
    await assertTimetableEntryFksInTenant(this.prisma, tenantId, entries);
    const withTenant = entries.map((e) => ({ ...e, tenant_id: tenantId }));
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
