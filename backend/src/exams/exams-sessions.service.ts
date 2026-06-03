import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ExamsSessionsService {
  constructor(private prisma: PrismaService) {}

  async createSession(
    data: Prisma.exam_sessionsUncheckedCreateInput,
    userId: string,
  ) {
    return this.prisma.exam_sessions.create({
      data: { ...data, created_by: userId, status: 'draft' },
    });
  }

  async findAllSessions(tenantId: string, academicYearId?: string) {
    const where: Prisma.exam_sessionsWhereInput = { tenant_id: tenantId };
    if (academicYearId) where.academic_year_id = academicYearId;
    const sessions = await this.prisma.exam_sessions.findMany({
      where,
      take: 100,
      orderBy: { start_date: 'desc' },
      include: { _count: { select: { exam_timetable_entries: true } } },
    });
    return sessions.map((s) => ({
      ...s,
      exam_timetable_entries: { count: s._count.exam_timetable_entries },
    }));
  }

  async findOneSession(id: string, tenantId: string) {
    return this.prisma.exam_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async updateSession(
    id: string,
    tenantId: string,
    data: Prisma.exam_sessionsUncheckedUpdateInput,
  ) {
    const existing = await this.prisma.exam_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new BadRequestException('Exam session not found');
    return this.prisma.exam_sessions.update({ where: { id }, data });
  }

  async createTimetableEntry(
    data: Prisma.exam_timetable_entriesUncheckedCreateInput,
    tenantId: string,
  ) {
    return this.prisma.exam_timetable_entries.create({
      data: { ...data, tenant_id: tenantId },
    });
  }

  async getTimetable(sessionId: string, tenantId: string) {
    return this.prisma.exam_timetable_entries
      .findMany({
        where: { exam_session_id: sessionId, tenant_id: tenantId },
        take: 100,
        orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
        include: {
          subjects: true,
          grade_levels: true,
          _count: {
            select: { exam_seating: true, invigilator_assignments: true },
          },
        },
      })
      .then((entries) =>
        entries.map((e) => ({
          ...e,
          exam_seating: { count: e._count.exam_seating },
          invigilator_assignments: { count: e._count.invigilator_assignments },
        })),
      );
  }

  async getStatistics(examSessionId: string, tenantId: string) {
    const entries = await this.prisma.exam_timetable_entries.findMany({
      where: { exam_session_id: examSessionId, tenant_id: tenantId },
      select: { id: true },
      take: 100,
    });
    const entryIds = entries.map((e) => e.id);
    const [seatingCount, invigilatorsCount] = await Promise.all([
      this.prisma.exam_seating.count({
        where: { exam_timetable_entry_id: { in: entryIds } },
      }),
      this.prisma.invigilator_assignments.count({
        where: { exam_timetable_entry_id: { in: entryIds } },
      }),
    ]);
    return {
      totalExams: entries.length,
      totalCandidates: seatingCount,
      totalInvigilators: invigilatorsCount,
    };
  }

  async assignInvigilator(data: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: string;
    notes?: string;
    tenant_id: string;
  }) {
    return this.prisma.invigilator_assignments.create({
      data: {
        exam_timetable_entry_id: data.exam_timetable_entry_id,
        staff_id: data.staff_id,
        room: data.room,
        role: data.role || 'invigilator',
        notes: data.notes,
        tenant_id: data.tenant_id,
      },
    });
  }

  async getInvigilatorAssignments(entryId: string, tenantId: string) {
    return this.prisma.invigilator_assignments.findMany({
      where: { exam_timetable_entry_id: entryId, tenant_id: tenantId },
      take: 100,
      include: {
        staff: {
          include: { users: { select: { first_name: true, last_name: true } } },
        },
      },
    });
  }

  async getStaffSchedule(
    staffId: string,
    examSessionId: string,
    tenantId: string,
  ) {
    return this.prisma.invigilator_assignments.findMany({
      where: {
        staff_id: staffId,
        tenant_id: tenantId,
        exam_timetable_entries: { exam_session_id: examSessionId },
      },
      take: 100,
      include: {
        exam_timetable_entries: {
          include: { subjects: true, exam_sessions: true },
        },
      },
      orderBy: { exam_timetable_entries: { exam_date: 'asc' } },
    });
  }
}
