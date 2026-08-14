import { Injectable, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertClassInTenant } from './attendance-record-fk-guard';
import { mapAttendanceSessionView } from './attendance-session-mapper';
import { assertCanMarkClass } from './attendance-class-ownership.helper';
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
    markerIds: string[],
  ): Promise<Map<string, string | null>> {
    if (markerIds.length === 0) return new Map();
    const profiles = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: bounded by the in:markerIds set (derived
      // from a single page of ≤100 sessions upstream)
      where: { id: { in: markerIds } },
      select: { id: true, full_name: true },
    });
    return new Map(profiles.map((p) => [p.id, p.full_name]));
  }

  async listSessions(
    userId: string,
    limit = 20,
  ): Promise<AttendanceSessionView[]> {
    const tenantId = await this.resolveTenant(userId);
    const take = Math.min(Math.max(limit, 1), 100);
    const records = await this.prisma.attendance_records.findMany({
      where: { tenant_id: tenantId },
      take,
      orderBy: { date: 'desc' },
      include: {
        classes: { select: { id: true, name: true } },
        attendance_entries: { select: { status: true } },
      },
    });

    const markerNames = await this.loadMarkerNames(
      Array.from(new Set(records.map((r) => r.marked_by))),
    );

    return records.map((r) =>
      mapAttendanceSessionView(
        r,
        r.classes ? { id: r.classes.id, name: r.classes.name } : null,
        markerNames.get(r.marked_by) ?? null,
      ),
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
    await assertCanMarkClass(this.prisma, userId, classId, tenantId, roles);

    const sessionDate = new Date(`${date.slice(0, 10)}T00:00:00Z`);
    const sectionView = { id: section.id, name: section.name };

    const loadExisting = async (): Promise<AttendanceSessionView | null> => {
      const rec = await this.prisma.attendance_records.findFirst({
        where: { tenant_id: tenantId, class_id: classId, date: sessionDate },
        include: { attendance_entries: { select: { status: true } } },
      });
      if (!rec) return null;
      const names = await this.loadMarkerNames([rec.marked_by]);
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
          marked_by: userId,
          marked_at: new Date(),
        },
      });
      const markerNames = await this.loadMarkerNames([userId]);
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
   * Weekly tenant attendance summary (last 7 days) for AttendanceSummaryCards.
   */
  async weeklySummary(userId: string): Promise<{
    totalRecords: number;
    totalPresent: number;
    totalAbsent: number;
    totalLate: number;
    attendanceRate: number;
  }> {
    const tenantId = await this.resolveTenant(userId);
    const weekAgo = new Date();
    weekAgo.setUTCHours(0, 0, 0, 0);
    weekAgo.setUTCDate(weekAgo.getUTCDate() - 7);

    const grouped = await this.prisma.attendance_entries.groupBy({
      by: ['status'],
      where: {
        tenant_id: tenantId,
        attendance_records: { tenant_id: tenantId, date: { gte: weekAgo } },
      },
      _count: { status: true },
    });

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLate = 0;
    let totalRecords = 0;
    for (const g of grouped) {
      const n = g._count.status;
      totalRecords += n;
      if (g.status === 'present') totalPresent += n;
      else if (g.status === 'absent') totalAbsent += n;
      else if (g.status === 'late') totalLate += n;
    }
    return {
      totalRecords,
      totalPresent,
      totalAbsent,
      totalLate,
      attendanceRate:
        totalRecords > 0
          ? Math.round((totalPresent / totalRecords) * 1000) / 10
          : 0,
    };
  }
}
