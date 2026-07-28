import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import {
  bulkCreateTimetableEntriesInTransaction,
  createTimetableEntryInTransaction,
  updateTimetableEntryInTransaction,
} from './timetable-entry-write.helper';

/**
 * A legal 1,000-row import bounds request-side work to four parallel FK reads,
 * one parent lock, one committed-candidate read, at most 499,500 intra-batch
 * comparisons, and one createMany. Ten seconds gives the normal bounded batch
 * headroom without inheriting Prisma's 5s default (which surfaced as P2028),
 * but still cuts off an unusually large committed candidate set; maxWait fails
 * promptly under pool saturation instead of starting another lock-holder late.
 */
const TIMETABLE_WRITE_TRANSACTION_OPTIONS = {
  maxWait: 2_000,
  timeout: 10_000,
} as const;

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
    return this.prisma.$transaction(
      (tx) => createTimetableEntryInTransaction(tx, data, tenantId),
      TIMETABLE_WRITE_TRANSACTION_OPTIONS,
    );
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
    return this.prisma.$transaction(
      (tx) => updateTimetableEntryInTransaction(tx, id, tenantId, data),
      TIMETABLE_WRITE_TRANSACTION_OPTIONS,
    );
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
    return this.prisma.$transaction(
      (tx) => bulkCreateTimetableEntriesInTransaction(tx, entries, tenantId),
      TIMETABLE_WRITE_TRANSACTION_OPTIONS,
    );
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
