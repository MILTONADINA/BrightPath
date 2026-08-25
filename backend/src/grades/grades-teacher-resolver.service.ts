import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const TEACHER_ASSIGNMENT_PAGE_SIZE = 200;
const TEACHER_CLASS_SUBJECT_SELECT = {
  id: true,
  class_section_id: true,
  subject_id: true,
  class_sections: { select: { id: true, name: true } },
  subjects: { select: { id: true, name: true } },
} satisfies Prisma.timetable_entriesSelect;

type TeacherAssignmentRow = Prisma.timetable_entriesGetPayload<{
  select: typeof TEACHER_CLASS_SUBJECT_SELECT;
}>;
type TeacherClassSubject = Omit<TeacherAssignmentRow, 'id'>;

export const CROSS_TEACHER_DASHBOARD_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.HOD,
];

/**
 * Shared resolution helpers for teacher-scoped grade analytics.
 *
 * A `:teacherId` path param may arrive as a `staff.id`, `staff.user_id`
 * (auth/profile id — what the portal currently sends), or `staff.profile_id`.
 * All three resolve to the canonical `staff.id` used by
 * `timetable_entries.teacher_id`.
 */
@Injectable()
export class GradesTeacherResolverService {
  constructor(private prisma: PrismaService) {}

  async resolveStaffId(
    teacherId: string,
    tenantId: string,
  ): Promise<string | null> {
    const staff = await this.prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [
          { id: teacherId },
          { user_id: teacherId },
          { profile_id: teacherId },
        ],
      },
      select: { id: true },
    });
    return staff?.id ?? null;
  }

  /**
   * True only when both ids resolve to the SAME canonical staff.id within the
   * tenant (and that staff record exists). Used to self-scope plain TEACHER
   * callers on teacher-dashboard reads: a teacher may only view their own
   * stats, regardless of which id form (`staff.id` / `user_id` / `profile_id`)
   * the path param or their JWT carries.
   */
  async isSameStaff(
    idA: string,
    idB: string,
    tenantId: string,
  ): Promise<boolean> {
    if (!idA || !idB || !tenantId) return false;
    const [a, b] = await Promise.all([
      this.resolveStaffId(idA, tenantId),
      this.resolveStaffId(idB, tenantId),
    ]);
    return a !== null && a === b;
  }

  /** Require a leadership role row effective in the target teacher's school. */
  async assertCrossTeacherScope(
    callerUserId: string,
    teacherId: string,
    tenantId: string,
  ): Promise<void> {
    const target = await this.prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [
          { id: teacherId },
          { user_id: teacherId },
          { profile_id: teacherId },
        ],
      },
      select: { organization_id: true },
    });
    if (!target) {
      throw new ForbiddenException('Teacher is outside the caller scope');
    }
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      callerUserId,
      CROSS_TEACHER_DASHBOARD_ROLES,
    );
    assertScopeCoversOrganization(
      scope,
      target.organization_id,
      'the teacher school',
    );
  }

  /** Distinct (class_section_id, subject_id) pairs the teacher is timetabled for. */
  async getTeacherClassSubjects(staffId: string, tenantId: string) {
    // INV-TRUTH-004: teacher stats and performance consume this scope as
    // complete. The old `take: 200` discarded assignments beyond that cap, so
    // exhaust stable keyset pages before de-duplicating timetable slots.
    const distinctPairs = new Map<string, TeacherClassSubject>();
    let scannedAssignments = 0;
    let cursor: CreatedAtCursor | null = null;

    for (;;) {
      const page: TeacherAssignmentRow[] =
        await this.prisma.timetable_entries.findMany({
          where: { teacher_id: staffId, tenant_id: tenantId },
          select: TEACHER_CLASS_SUBJECT_SELECT,
          orderBy: { id: 'asc' },
          take: TEACHER_ASSIGNMENT_PAGE_SIZE,
          ...createdAtCursorArgs(cursor),
        });
      const incomingRows = materializedPageWeight(page, () => 2);
      assertMaterializationWithinLimit(
        scannedAssignments,
        incomingRows,
        'teacher class-subject assignments',
      );
      scannedAssignments += incomingRows;
      for (const { id: _entryId, ...pair } of page) {
        const key = `${pair.class_section_id}\u0000${pair.subject_id}`;
        if (!distinctPairs.has(key)) distinctPairs.set(key, pair);
      }
      if (page.length < TEACHER_ASSIGNMENT_PAGE_SIZE) {
        return [...distinctPairs.values()];
      }
      cursor = { id: page[page.length - 1].id };
    }
  }
}
