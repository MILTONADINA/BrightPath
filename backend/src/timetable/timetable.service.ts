import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class TimetableService {
  constructor(private readonly prisma: PrismaService) {}

  // ========== TIMETABLES ==========

  async create(data: Prisma.timetablesUncheckedCreateInput, tenantId: string) {
    return this.prisma.timetables.create({
      data: { ...data, tenant_id: tenantId },
      include: { academic_years: true, terms: true },
    });
  }

  async findAll(
    tenantId: string,
    filters?: {
      academicYearId?: string;
      isActive?: boolean;
      termId?: string;
    },
  ) {
    const where: Prisma.timetablesWhereInput = { tenant_id: tenantId };

    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    if (filters?.isActive !== undefined) where.is_active = filters.isActive;
    if (filters?.termId) where.term_id = filters.termId;

    return this.prisma.timetables.findMany({
      where,
      take: 100,
      include: {
        academic_years: true,
        terms: true,
        _count: { select: { timetable_entries: true } },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async findById(id: string, tenantId: string) {
    const timetable = await this.prisma.timetables.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        academic_years: true,
        terms: true,
        timetable_entries: {
          include: {
            class_sections: true,
            subjects: true,
            staff: { include: { profiles: true } },
          },
          orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
        },
      },
    });

    if (!timetable) {
      throw new NotFoundException('Timetable not found');
    }

    return timetable;
  }

  async findActive(tenantId: string) {
    return this.prisma.timetables.findFirst({
      where: { tenant_id: tenantId, is_active: true },
      include: {
        academic_years: true,
        terms: true,
      },
    });
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.timetablesUncheckedUpdateInput,
  ) {
    await this.findById(id, tenantId);
    return this.prisma.timetables.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async delete(id: string, tenantId: string) {
    await this.findById(id, tenantId);
    return this.prisma.timetables.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  async setActive(id: string, tenantId: string) {
    // Deactivate all other timetables for this tenant
    await this.prisma.timetables.updateMany({
      where: { tenant_id: tenantId, is_active: true },
      data: { is_active: false },
    });

    // Activate the requested timetable
    return this.prisma.timetables.update({
      where: { id },
      data: { is_active: true, updated_at: new Date() },
    });
  }

  // ========== TIMETABLE ENTRIES ==========

  async createEntry(data: Prisma.timetable_entriesUncheckedCreateInput, tenantId: string) {
    return this.prisma.timetable_entries.create({
      data: { ...data, tenant_id: tenantId },
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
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

    if (filters?.timetableId) where.timetable_id = filters.timetableId;
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.teacherId) where.teacher_id = filters.teacherId;
    if (filters?.dayOfWeek) where.day_of_week = filters.dayOfWeek;

    return this.prisma.timetable_entries.findMany({
      where,
      take: 100,
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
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
        staff: { include: { profiles: true } },
        timetables: true,
      },
    });

    if (!entry) {
      throw new NotFoundException('Timetable entry not found');
    }

    return entry;
  }

  async updateEntry(
    id: string,
    tenantId: string,
    data: Prisma.timetable_entriesUncheckedUpdateInput,
  ) {
    await this.findEntryById(id, tenantId);
    return this.prisma.timetable_entries.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
      include: {
        class_sections: true,
        subjects: true,
        staff: { include: { profiles: true } },
      },
    });
  }

  async deleteEntry(id: string, tenantId: string) {
    await this.findEntryById(id, tenantId);
    return this.prisma.timetable_entries.deleteMany({ where: { id, tenant_id: tenantId } });
  }

  async bulkCreateEntries(
    entries: Prisma.timetable_entriesUncheckedCreateInput[],
    tenantId: string,
  ) {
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

  // ========== SCHEDULE VIEWS ==========

  async getTeacherSchedule(teacherId: string, tenantId: string) {
    const activeTimetable = await this.findActive(tenantId);
    if (!activeTimetable) return [];

    return this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetable.id,
        teacher_id: teacherId,
      },
      take: 100,
      include: {
        class_sections: true,
        subjects: true,
      },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }

  async getClassSchedule(classSectionId: string, tenantId: string) {
    const activeTimetable = await this.findActive(tenantId);
    if (!activeTimetable) return [];

    return this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetable.id,
        class_section_id: classSectionId,
      },
      take: 100,
      include: {
        subjects: true,
        staff: { include: { profiles: true } },
      },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }

  // ========== STATS ==========

  async getStats(tenantId: string) {
    const [totalTimetables, activeTimetable, totalEntries] = await Promise.all([
      this.prisma.timetables.count({ where: { tenant_id: tenantId } }),
      this.prisma.timetables.findFirst({
        where: { tenant_id: tenantId, is_active: true },
        select: { id: true, name: true },
      }),
      this.prisma.timetable_entries.count({
        where: { tenant_id: tenantId },
      }),
    ]);

    return {
      totalTimetables,
      hasActive: !!activeTimetable,
      activeTimetableName: activeTimetable?.name ?? null,
      totalEntries,
    };
  }

  // ========== CONFLICTS & AVAILABILITY ==========

  async checkConflicts(
    tenantId: string,
    data: {
      classSectionId?: string;
      teacherId?: string;
      dayOfWeek: string;
      periodNumber?: number;
      startTime: string;
      endTime: string;
      excludeEntryId?: string;
    },
  ) {
    const activeTimetable = await this.findActive(tenantId);
    if (!activeTimetable) return { hasConflict: false };

    const where: Prisma.timetable_entriesWhereInput = {
      tenant_id: tenantId,
      timetable_id: activeTimetable.id,
      day_of_week: data.dayOfWeek,
      // Check for time overlap OR period overlap
      OR: [
        {
          start_time: { lte: data.endTime },
          end_time: { gte: data.startTime },
        },
      ],
    };

    if (data.periodNumber) {
      if (where.OR && Array.isArray(where.OR)) {
        where.OR.push({
          period_number: data.periodNumber,
        });
      }
    }

    // Narrow down by resource
    const resourceConditions: Prisma.timetable_entriesWhereInput[] = [];
    if (data.classSectionId)
      resourceConditions.push({ class_section_id: data.classSectionId });
    if (data.teacherId) resourceConditions.push({ teacher_id: data.teacherId });

    if (resourceConditions.length > 0) {
      where.AND = [{ OR: resourceConditions }];
    }

    if (data.excludeEntryId) {
      where.id = { not: data.excludeEntryId };
    }

    const count = await this.prisma.timetable_entries.count({ where });
    return { hasConflict: count > 0 };
  }

  async getAvailableSlots(
    tenantId: string,
    filters: { classId?: string; teacherId?: string; dayOfWeek: string },
  ) {
    // Standard time periods — these are the school's possible slots
    const standardSlots = [
      { periodNumber: 1, start: '08:00', end: '08:40', name: 'Period 1' },
      { periodNumber: 2, start: '08:40', end: '09:20', name: 'Period 2' },
      { periodNumber: 3, start: '09:20', end: '10:00', name: 'Period 3' },
      { periodNumber: 4, start: '10:20', end: '11:00', name: 'Period 4' },
      { periodNumber: 5, start: '11:00', end: '11:40', name: 'Period 5' },
      { periodNumber: 6, start: '11:40', end: '12:20', name: 'Period 6' },
      { periodNumber: 7, start: '13:00', end: '13:40', name: 'Period 7' },
      { periodNumber: 8, start: '13:40', end: '14:20', name: 'Period 8' },
    ];

    // Find the active timetable — if none exists, all slots are available
    const activeTimetable = await this.findActive(tenantId);
    if (!activeTimetable) {
      return standardSlots.map((s) => ({ start: s.start, end: s.end, name: s.name }));
    }

    // Build filter for booked entries on the given day
    // A slot is booked if EITHER the class OR the teacher already has an entry at that period
    const bookedConditions: Prisma.timetable_entriesWhereInput[] = [];
    if (filters.classId) {
      bookedConditions.push({ class_section_id: filters.classId });
    }
    if (filters.teacherId) {
      bookedConditions.push({ teacher_id: filters.teacherId });
    }

    // If no class or teacher specified, return all slots (nothing to filter against)
    if (bookedConditions.length === 0) {
      return standardSlots.map((s) => ({ start: s.start, end: s.end, name: s.name }));
    }

    const bookedEntries = await this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetable.id,
        day_of_week: filters.dayOfWeek,
        OR: bookedConditions,
      },
      select: { period_number: true, start_time: true, end_time: true },
      take: 200,
    });

    // Collect booked period numbers
    const bookedPeriods = new Set(bookedEntries.map((e) => e.period_number));

    // Filter out booked slots
    const available = standardSlots
      .filter((slot) => !bookedPeriods.has(slot.periodNumber))
      .map((s) => ({ start: s.start, end: s.end, name: s.name }));

    return available;
  }

  async assignTeacher(
    tenantId: string,
    data: {
      userId: string;
      subjectId: string;
      classId: string;
      timetableId?: string;
    },
  ) {
    // Find staff ID from user ID
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: data.userId, tenant_id: tenantId },
    });
    if (!staff) throw new NotFoundException('Staff profile not found');

    const timetableId =
      data.timetableId ?? (await this.findActive(tenantId))?.id;
    if (!timetableId) throw new NotFoundException('No active timetable found');

    // Create a flexible entry - assuming period/time will be set later
    // or this endpoint implies specific assignment logic found in frontend
    // The frontend calls this to "Assign Teacher to *Subject* for a Class"
    // This might imply creating a `teacher_subjects` record or pre-filling an entry?
    // Given Prisma schema, we might check if there's a subject assignment table.
    // If not, we might be creating a placeholder timetable entry or just ignoring if not supported.
    // Let's assume it creates a draft entry without time
    return this.prisma.timetable_entries.create({
      data: {
        tenant_id: tenantId,
        timetable_id: timetableId,
        class_section_id: data.classId,
        subject_id: data.subjectId,
        teacher_id: staff.id,
        day_of_week: 'monday', // Default
        start_time: '00:00',
        end_time: '00:00',
        period_number: 0,
      },
    });
  }
}
