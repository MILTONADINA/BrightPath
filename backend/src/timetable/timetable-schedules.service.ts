import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STAFF_IDENTITY_SELECT } from './staff-identity-select';
import { timetableTimeToDate } from './timetable-time-coerce';

const STANDARD_SLOTS = [
  { periodNumber: 1, start: '08:00', end: '08:40', name: 'Period 1' },
  { periodNumber: 2, start: '08:40', end: '09:20', name: 'Period 2' },
  { periodNumber: 3, start: '09:20', end: '10:00', name: 'Period 3' },
  { periodNumber: 4, start: '10:20', end: '11:00', name: 'Period 4' },
  { periodNumber: 5, start: '11:00', end: '11:40', name: 'Period 5' },
  { periodNumber: 6, start: '11:40', end: '12:20', name: 'Period 6' },
  { periodNumber: 7, start: '13:00', end: '13:40', name: 'Period 7' },
  { periodNumber: 8, start: '13:40', end: '14:20', name: 'Period 8' },
];

@Injectable()
export class TimetableSchedulesService {
  constructor(private readonly prisma: PrismaService) {}

  async getTeacherSchedule(
    teacherId: string,
    tenantId: string,
    activeTimetableId: string | null,
  ) {
    if (!activeTimetableId) return [];

    return this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetableId,
        teacher_id: teacherId,
      },
      take: 100,
      include: { class_sections: true, subjects: true },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }

  async getClassSchedule(
    classSectionId: string,
    tenantId: string,
    activeTimetableId: string | null,
  ) {
    if (!activeTimetableId) return [];

    return this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetableId,
        class_section_id: classSectionId,
      },
      take: 100,
      // PII clamp: served to STUDENT callers — narrow staff identity only.
      include: { subjects: true, staff: { select: STAFF_IDENTITY_SELECT } },
      orderBy: [{ day_of_week: 'asc' }, { period_number: 'asc' }],
    });
  }

  async checkConflicts(
    tenantId: string,
    activeTimetableId: string | null,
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
    if (!activeTimetableId) return { hasConflict: false };

    const where: Prisma.timetable_entriesWhereInput = {
      tenant_id: tenantId,
      timetable_id: activeTimetableId,
      day_of_week: data.dayOfWeek,
      OR: [
        {
          // @db.Time cols reject a raw 'HH:MM' string — coerce (see write paths).
          start_time: { lte: timetableTimeToDate(data.endTime) },
          end_time: { gte: timetableTimeToDate(data.startTime) },
        },
      ],
    };

    if (data.periodNumber) {
      if (where.OR && Array.isArray(where.OR)) {
        where.OR.push({ period_number: data.periodNumber });
      }
    }

    const resourceConditions: Prisma.timetable_entriesWhereInput[] = [];
    if (data.classSectionId)
      resourceConditions.push({ class_section_id: data.classSectionId });
    if (data.teacherId) resourceConditions.push({ teacher_id: data.teacherId });
    if (resourceConditions.length > 0) {
      where.AND = [{ OR: resourceConditions }];
    }

    if (data.excludeEntryId) where.id = { not: data.excludeEntryId };

    const count = await this.prisma.timetable_entries.count({ where });
    return { hasConflict: count > 0 };
  }

  async getAvailableSlots(
    tenantId: string,
    activeTimetableId: string | null,
    filters: { classId?: string; teacherId?: string; dayOfWeek: string },
  ) {
    const allSlots = STANDARD_SLOTS.map((s) => ({
      start: s.start,
      end: s.end,
      name: s.name,
    }));

    if (!activeTimetableId) return allSlots;

    const bookedConditions: Prisma.timetable_entriesWhereInput[] = [];
    if (filters.classId)
      bookedConditions.push({ class_section_id: filters.classId });
    if (filters.teacherId)
      bookedConditions.push({ teacher_id: filters.teacherId });

    if (bookedConditions.length === 0) return allSlots;

    const bookedEntries = await this.prisma.timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        timetable_id: activeTimetableId,
        day_of_week: filters.dayOfWeek,
        OR: bookedConditions,
      },
      select: { period_number: true, start_time: true, end_time: true },
      take: 200,
    });

    const bookedPeriods = new Set(bookedEntries.map((e) => e.period_number));
    return STANDARD_SLOTS.filter(
      (slot) => !bookedPeriods.has(slot.periodNumber),
    ).map((s) => ({ start: s.start, end: s.end, name: s.name }));
  }

  async assignTeacher(
    tenantId: string,
    data: {
      userId: string;
      subjectId: string;
      classId: string;
      timetableId?: string;
    },
    _activeTimetableId: string | null,
  ) {
    // Verify the teacher is a staff member of this tenant, AND that the class
    // section and subject belong to the caller's tenant. The upsert match key
    // (class_section_id, subject_id) is a GLOBAL unique constraint
    // (schema.prisma @@unique) and Prisma bypasses RLS, so without these checks
    // a tenant-A admin who knows a tenant-B (class_section_id, subject_id) pair
    // could overwrite that class+subject's teacher_id via the update branch.
    const [staff, classSection, subject] = await Promise.all([
      this.prisma.staff.findFirst({
        where: { user_id: data.userId, tenant_id: tenantId },
        select: { id: true },
      }),
      this.prisma.class_sections.findFirst({
        where: { id: data.classId, tenant_id: tenantId },
        select: { id: true },
      }),
      this.prisma.subjects.findFirst({
        where: { id: data.subjectId, tenant_id: tenantId },
        select: { id: true },
      }),
    ]);
    if (!staff) throw new NotFoundException('Staff profile not found');
    if (!classSection) throw new NotFoundException('Class section not found');
    if (!subject) throw new NotFoundException('Subject not found');

    // Persist the teacher↔subject↔class assignment in the purpose-built
    // class_subjects table (upsert on the unique class+subject) instead of
    // polluting timetable_entries with a junk monday/00:00/period-0 row.
    return this.prisma.class_subjects.upsert({
      where: {
        class_section_id_subject_id: {
          class_section_id: data.classId,
          subject_id: data.subjectId,
        },
      },
      update: { teacher_id: data.userId },
      create: {
        tenant_id: tenantId,
        class_section_id: data.classId,
        subject_id: data.subjectId,
        teacher_id: data.userId,
      },
    });
  }
}
