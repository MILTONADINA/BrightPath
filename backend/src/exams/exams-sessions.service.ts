import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertInvigilatorRefsInTenant } from './exam-tenant-guard';
import { STAFF_IDENTITY_SELECT } from '../timetable/staff-identity-select';
import {
  CreateExamSessionDto,
  CreateExamTimetableEntryDto,
} from './dto/exams.dto';
import {
  createExamSessionForTenant,
  createExamTimetableEntryForTenant,
} from './exams-create.helper';

@Injectable()
export class ExamsSessionsService {
  constructor(private prisma: PrismaService) {}

  createSession(dto: CreateExamSessionDto, tenantId: string, userId: string) {
    // FK guards, org-stamp and the explicit allowlist live in the helper to keep
    // this service under the backend god-file line limit (R12-03).
    return createExamSessionForTenant(this.prisma, dto, tenantId, userId);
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
    // Re-run the create-path date invariant (exams-create.helper:39) over the
    // MERGED dates: a bare update admitted an end_date before start_date that
    // create() rejects. The patch fields are optional, so fall back to the
    // existing row's value for whichever date the PATCH omits.
    const start =
      data.start_date === undefined
        ? existing.start_date
        : new Date(data.start_date as string);
    const end =
      data.end_date === undefined
        ? existing.end_date
        : new Date(data.end_date as string);
    if (start && end && new Date(end) < new Date(start)) {
      throw new BadRequestException('end_date must not be before start_date');
    }
    // The @db.Date columns reject a bare date-only string ("2026-03-25", the
    // documented/portal <input type="date"> wire format) with a
    // PrismaClientValidationError → 500. Write the already-coerced Date locals
    // back into the payload so the update lands as a clean 200.
    if (data.start_date !== undefined) data.start_date = start;
    if (data.end_date !== undefined) data.end_date = end;
    return this.prisma.exam_sessions.update({ where: { id }, data });
  }

  createTimetableEntry(dto: CreateExamTimetableEntryDto, tenantId: string) {
    // FK guards, time coercion and the explicit allowlist live in the helper
    // (R12-02). All NOT-NULL columns are now required on the DTO.
    return createExamTimetableEntryForTenant(this.prisma, dto, tenantId);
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
    // All three totals are DB-side counts over the FULL session (a university/
    // TVET session can hold hundreds of papers). The prior take:100 page capped
    // totalExams at 100 and counted seating/invigilators over only that arbitrary
    // subset — under-reporting every metric. Relation filter scopes seating +
    // invigilator counts to this session's entries without an unbounded id list.
    const [totalExams, totalCandidates, totalInvigilators] = await Promise.all([
      this.prisma.exam_timetable_entries.count({
        where: { exam_session_id: examSessionId, tenant_id: tenantId },
      }),
      this.prisma.exam_seating.count({
        where: {
          tenant_id: tenantId,
          exam_timetable_entries: { exam_session_id: examSessionId },
        },
      }),
      this.prisma.invigilator_assignments.count({
        where: {
          tenant_id: tenantId,
          exam_timetable_entries: { exam_session_id: examSessionId },
        },
      }),
    ]);
    return { totalExams, totalCandidates, totalInvigilators };
  }

  async assignInvigilator(data: {
    exam_timetable_entry_id: string;
    staff_id: string;
    room: string;
    role?: string;
    notes?: string;
    tenant_id: string;
  }) {
    // R12-01: validate the client-supplied exam_timetable_entry_id and staff_id
    // belong to the caller's tenant (stamped on the body) before the write, so
    // an invigilator row cannot be attached to a foreign tenant's timetable /
    // staff (whose name later leaks via getInvigilatorAssignments' staff join).
    await assertInvigilatorRefsInTenant(this.prisma, data.tenant_id, {
      exam_timetable_entry_id: data.exam_timetable_entry_id,
      staff_id: data.staff_id,
    });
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
      // SECURITY: clamp the embedded staff row to the identity fields the
      // invigilator UI renders. A bare `include` leaked the FULL staff row
      // (salary/bank_*/national_id/tax_pin/nssf/nhif/date_of_birth/address)
      // to TEACHER/exam-officer callers — PII the dedicated staff endpoints
      // restrict. STAFF_IDENTITY_SELECT projects only id/staff_number/
      // designation + profiles.full_name.
      include: { staff: { select: STAFF_IDENTITY_SELECT } },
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
