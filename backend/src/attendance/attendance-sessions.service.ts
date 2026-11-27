import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertClassInTenant } from './attendance-record-fk-guard';
import { mapAttendanceSessionView } from './attendance-session-mapper';
import { resolveMarkableClassLeaf } from './attendance-leaf-scope.helper';
import { assertNotFutureTenantDay } from './attendance-tenant-day.helper';
import { ATTENDANCE_RECORD_STATUS } from './attendance-record-status';
import {
  AttendanceWeeklySummary,
  computeWeeklySummary,
} from './attendance-weekly-summary.helper';
import { attendanceRecordReadWhere } from './attendance-read-scope.helper';
import {
  getAttendanceSession,
  listAttendanceSessions,
  type AttendanceSessionPage,
} from './attendance-session-read.helper';
/**
 * Portal read/write view over attendance_records (one row per class+date, with
 * per-student attendance_entries as a status array; there is no separate
 * attendance_sessions table). Every query is tenant-scoped from the caller.
 */
export interface AttendanceSessionView {
  id: string;
  date: string;
  session_type: string | null;
  created_at: string;
  class_sections: { id: string; name: string } | null;
  courses: { id: string; name: string } | null;
  profiles: { full_name: string | null } | null;
  attendance_records: { status: string }[];
}
@Injectable()
export class AttendanceSessionsService {
  constructor(private prisma: PrismaService) {}
  private async resolveTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new ForbiddenException('User not found or no tenant associated');
    return user.tenant_id;
  }

  /** Map markers' profile full_name once for a batch of records. */
  private async loadMarkerNames(
    tenantId: string,
    markerIds: string[],
  ): Promise<Map<string, string | null>> {
    if (markerIds.length === 0) return new Map();
    const profiles = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:markerIds set (derived
      // from a single page of ≤100 sessions upstream)
      where: { id: { in: markerIds }, tenant_id: tenantId },
      select: { id: true, full_name: true },
    });
    return new Map(profiles.map((p) => [p.id, p.full_name]));
  }

  async listSessions(
    userId: string,
    limit = 20,
    roles: string[] = [],
    after?: string,
  ): Promise<AttendanceSessionPage> {
    const tenantId = await this.resolveTenant(userId);
    return listAttendanceSessions(
      this.prisma,
      tenantId,
      userId,
      limit,
      roles,
      after,
    );
  }

  async getSession(
    userId: string,
    sessionId: string,
    roles: string[] = [],
  ): Promise<AttendanceSessionView> {
    const tenantId = await this.resolveTenant(userId);
    return getAttendanceSession(
      this.prisma,
      tenantId,
      userId,
      sessionId,
      roles,
    );
  }

  /**
   * Create a session (an attendance_records row). Resolves the posted
   * class_section_id to the classes.id that attendance_records.class_id FKs.
   * Idempotent under replay AND concurrent double-submit (offline-sync retry):
   * a repeat for the same class+day returns the existing row, never a P2002 500.
   */
  async createSession(
    userId: string,
    classSectionId: string,
    date: string,
    roles?: string[],
  ): Promise<AttendanceSessionView> {
    const tenantId = await this.resolveTenant(userId);
    // The submitted calendar day as the UTC-midnight instant that IS that day.
    // Hoisted above the section lookup so the day guard runs at the same point
    // in the flow as the bulk path's — right after tenant resolution.
    const sessionDate = new Date(`${date.slice(0, 10)}T00:00:00Z`);
    // R113-37 (completion): the real "no future day" bound, previously wired
    // into the BULK path only. @IsReasonableDate now admits UTC-today + 1 so a
    // UTC+ tenant's legitimate local today is not 400'd and its marks dropped —
    // which means the DTO alone lets a genuinely-future day reach THIS path.
    // A session IS the attendance_records row every entry hangs off, so a
    // session dated tomorrow is how future attendance (and its guardian absence
    // alerts) gets created at all. Reject past the TENANT's own calendar day,
    // before authz and before either the read or the insert.
    await assertNotFutureTenantDay(this.prisma, tenantId, sessionDate);
    const section = await this.prisma.class_sections.findFirst({
      where: { id: classSectionId, tenant_id: tenantId },
      select: { id: true, name: true, class_id: true },
    });
    if (!section)
      throw new ForbiddenException('Class section not found in tenant');

    // class_sections.class_id may be null for standalone sections; fall back to
    // the section id only when it is itself a valid classes row in the tenant.
    const classId = section.class_id ?? section.id;
    await assertClassInTenant(this.prisma, tenantId, classId);
    // FR-016: authorize the class and take its school leaf for every statement.
    const organization_id = await resolveMarkableClassLeaf(this.prisma, userId, classId, tenantId, roles); // prettier-ignore

    const sectionView = { id: section.id, name: section.name };

    const loadExisting = async (): Promise<AttendanceSessionView | null> => {
      const rec = await this.prisma.attendance_records.findFirst({
        where: { tenant_id: tenantId, organization_id, class_id: classId, date: sessionDate }, // prettier-ignore
        include: { attendance_entries: { select: { status: true } } },
      });
      if (!rec) return null;
      const names = await this.loadMarkerNames(tenantId, [rec.marked_by]);
      return mapAttendanceSessionView(
        rec,
        sectionView,
        names.get(rec.marked_by) ?? null,
      );
    };

    const existing = await loadExisting();
    if (existing) return existing;

    try {
      const record = await this.prisma.attendance_records.create({
        data: {
          class_id: classId,
          date: sessionDate,
          tenant_id: tenantId,
          organization_id,
          marked_by: userId,
          marked_at: new Date(),
          status: ATTENDANCE_RECORD_STATUS.DRAFT,
        },
      });
      const markerNames = await this.loadMarkerNames(tenantId, [userId]);
      return mapAttendanceSessionView(
        { ...record, attendance_entries: [] },
        sectionView,
        markerNames.get(userId) ?? null,
      );
    } catch (e) {
      // Concurrent double-submit: both miss loadExisting, the unique
      // (tenant_id,class_id,date) rejects the 2nd insert (P2002) → re-read.
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const raced = await loadExisting();
        if (raced) return raced;
      }
      throw e;
    }
  }

  /**
   * Weekly attendance summary (last 7 days) for AttendanceSummaryCards; the
   * aggregation lives in attendance-weekly-summary.helper.ts (200-line cap).
   */
  async weeklySummary(
    userId: string,
    roles: string[] = [],
  ): Promise<AttendanceWeeklySummary> {
    const tenantId = await this.resolveTenant(userId);
    return computeWeeklySummary(
      this.prisma,
      tenantId,
      await attendanceRecordReadWhere(this.prisma, tenantId, userId, roles),
    );
  }
}
