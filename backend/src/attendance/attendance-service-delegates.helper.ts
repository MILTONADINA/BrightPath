import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { AttendanceMarkAuthorization } from './attendance-mark-authorization.helper';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceMarkService } from './attendance-mark.service';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';

/** Method-bearing facade extracted so the injectable service stays compositional. */
export class AttendanceServiceDelegates {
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
    await this.bulkSvc.assertEntryRefsInTenant([data], tenantId, userId);
    return this.recordsSvc.upsertEntry(data, tenantId, userId, roles);
  }

  validateStudentEnrollments(
    studentIds: string[],
    classId: string,
    tenantId: string,
    attendanceDate: Date,
  ) {
    return this.bulkSvc.validateStudentEnrollments(
      studentIds,
      classId,
      tenantId,
      attendanceDate,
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
    roles: string[] = [],
  ) {
    return this.recordsSvc.findAllRecords(
      userId,
      classId,
      date,
      startDate,
      endDate,
      page,
      limit,
      roles,
    );
  }

  findStudentRecords(
    userId: string,
    studentId: string,
    fromDate?: Date,
    toDate?: Date,
    page = 1,
    limit = 25,
    roles: string[] = [],
    onlySchool?: string,
  ) {
    return this.recordsSvc.findStudentRecords(
      userId,
      studentId,
      fromDate,
      toDate,
      page,
      limit,
      roles,
      ...(onlySchool ? [onlySchool] : []),
    );
  }

  updateRecord(
    id: string,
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

  findOneRecord(
    id: string,
    tenantId: string,
    userId: string,
    roles: string[] = [],
  ) {
    return this.recordsSvc.findOneRecord(id, tenantId, userId, roles);
  }

  markBulkAttendance(
    authorization: AttendanceMarkAuthorization,
    classId: string,
    date: Date,
    studentIds: string[],
    status: string,
  ) {
    return this.markSvc.markBulkAttendance(
      authorization,
      classId,
      date,
      studentIds,
      status,
    );
  }

  getStudentStats(
    userId: string,
    studentId: string,
    startDate?: Date,
    endDate?: Date,
    roles: string[] = [],
  ) {
    return this.statsSvc.getStudentStats(
      userId,
      studentId,
      startDate,
      endDate,
      roles,
    );
  }

  getClassStats(
    userId: string,
    classId: string,
    date?: Date,
    roles: string[] = [],
  ) {
    return this.statsSvc.getClassStats(userId, classId, date, roles);
  }

  getSchoolStats(userId: string, date?: Date, scope?: ActorOrganizationScope) {
    return this.statsSvc.getSchoolStats(userId, date, scope);
  }

  getTeacherStats(
    userId: string,
    teacherId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.statsSvc.getTeacherStats(userId, teacherId, scope);
  }

  getTrends(userId: string, days = 7, scope?: ActorOrganizationScope) {
    return this.trendsSvc.getTrends(userId, days, scope);
  }

  listSessions(
    userId: string,
    limit = 20,
    roles: string[] = [],
    after?: string,
  ) {
    return this.sessionsSvc.listSessions(userId, limit, roles, after);
  }

  getSession(userId: string, id: string, roles: string[] = []) {
    return this.sessionsSvc.getSession(userId, id, roles);
  }

  createSession(
    userId: string,
    classSectionId: string,
    date: string,
    roles?: string[],
  ) {
    return this.sessionsSvc.createSession(userId, classSectionId, date, roles);
  }

  getWeeklySummary(userId: string, roles: string[] = []) {
    return this.sessionsSvc.weeklySummary(userId, roles);
  }
}
