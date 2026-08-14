import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceMarkService } from './attendance-mark.service';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';
import { AttendanceSessionsService } from './attendance-sessions.service';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly recordsSvc: AttendanceRecordsService,
    private readonly bulkSvc: AttendanceBulkService,
    private readonly markSvc: AttendanceMarkService,
    private readonly statsSvc: AttendanceStatsService,
    private readonly trendsSvc: AttendanceTrendsService,
    private readonly sessionsSvc: AttendanceSessionsService,
  ) {}

  createRecord(
    userId: string,
    data: Prisma.attendance_recordsUncheckedCreateInput,
    roles?: string[],
  ) {
    return this.recordsSvc.createRecord(userId, data, roles);
  }

  async upsertEntry(
    data: Prisma.attendance_entriesUncheckedCreateInput,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    // Cross-tenant FK guard: the single-entry write endpoint carries a
    // client-supplied attendance_record_id + student_id; reject foreign refs
    // before the upsert (mirrors the bulk path's assertEntryRefsInTenant).
    await this.bulkSvc.assertEntryRefsInTenant([data], tenantId);
    // Object-level authz is applied inside recordsSvc.upsertEntry (mirrors the
    // bulk path's assertCanMarkEntries); thread the caller id + roles through.
    return this.recordsSvc.upsertEntry(data, tenantId, userId, roles);
  }

  validateStudentEnrollments(
    studentIds: string[],
    classId: string,
    tenantId: string,
  ) {
    return this.bulkSvc.validateStudentEnrollments(
      studentIds,
      classId,
      tenantId,
    );
  }

  bulkUpsertEntries(
    data: Prisma.attendance_entriesUncheckedCreateInput[],
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    return this.bulkSvc.bulkUpsertEntries(data, tenantId, userId, roles);
  }

  findAllRecords(
    userId: string,
    classId?: string,
    date?: Date,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    limit = 25,
  ) {
    return this.recordsSvc.findAllRecords(
      userId,
      classId,
      date,
      startDate,
      endDate,
      page,
      limit,
    );
  }

  findStudentRecords(
    userId: string,
    studentId: string,
    fromDate?: Date,
    toDate?: Date,
  ) {
    return this.recordsSvc.findStudentRecords(
      userId,
      studentId,
      fromDate,
      toDate,
    );
  }

  updateRecord(
    id: string,
    // R72-05: the records service now takes an explicit allowlist (no
    // session_type phantom), so the facade must use the same narrowed shape.
    data: { date?: string; status?: string; notes?: string },
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    return this.recordsSvc.updateRecord(id, data, tenantId, userId, roles);
  }

  removeRecord(
    id: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    return this.recordsSvc.removeRecord(id, tenantId, userId, roles);
  }

  findOneRecord(id: string, tenantId: string) {
    return this.recordsSvc.findOneRecord(id, tenantId);
  }

  markBulkAttendance(
    userId: string,
    classId: string,
    date: Date,
    studentIds: string[],
    status: string,
    roles?: string[],
  ) {
    return this.markSvc.markBulkAttendance(
      userId,
      classId,
      date,
      studentIds,
      status,
      roles,
    );
  }

  getStudentStats(
    userId: string,
    studentId: string,
    startDate?: Date,
    endDate?: Date,
  ) {
    return this.statsSvc.getStudentStats(userId, studentId, startDate, endDate);
  }

  getClassStats(userId: string, classId: string, date?: Date) {
    return this.statsSvc.getClassStats(userId, classId, date);
  }

  getSchoolStats(userId: string, date?: Date) {
    return this.statsSvc.getSchoolStats(userId, date);
  }

  getTeacherStats(userId: string, teacherId: string) {
    return this.statsSvc.getTeacherStats(userId, teacherId);
  }

  getTrends(userId: string, days = 7) {
    return this.trendsSvc.getTrends(userId, days);
  }

  listSessions(userId: string, limit = 20) {
    return this.sessionsSvc.listSessions(userId, limit);
  }

  createSession(
    userId: string,
    classSectionId: string,
    date: string,
    roles?: string[],
  ) {
    return this.sessionsSvc.createSession(userId, classSectionId, date, roles);
  }

  getWeeklySummary(userId: string) {
    return this.sessionsSvc.weeklySummary(userId);
  }
}
