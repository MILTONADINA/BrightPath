import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSubmissionRowAccessible,
  filterSubmissionRowsForCaller,
  resolveCallerStudentId,
  resolveSubmissionTenant,
} from './assignment-submission-access.helper';
import {
  exhaustAssignmentCursorPages,
  type FileRow,
  type SubmissionRow,
  submissionInclude,
} from './assignment-complete-read.helper';
import { maskUnreadableLearnerAssignments } from './assignment-learner-visibility.helper';

/**
 * AssignmentSubmissionsReadService — detail reads of assignment_submissions that
 * the portal contract needs (`fetchSubmissionWithDetails`,
 * `fetchStudentSubmissions`). Tenant is ALWAYS resolved from the caller's JWT
 * (req.user.sub); a caller with no tenant gets an honest empty/404 result. The
 * Prisma DB role bypasses RLS, so students are restricted to their own rows and
 * plain teachers to assignments they own or whose class + subject they teach.
 */
@Injectable()
export class AssignmentSubmissionsReadService {
  constructor(private readonly prisma: PrismaService) {}

  /** submission_files has no Prisma relation — batch-load + group by submission. */
  private async loadFiles(
    submissionIds: string[],
    tenantId: string,
  ): Promise<Map<string, FileRow[]>> {
    const map = new Map<string, FileRow[]>();
    const rows = await exhaustAssignmentCursorPages((page) =>
      this.prisma.submission_files.findMany({
        // prisma-scan-allow-unbounded: page supplies take:1000 + an id cursor.
        // INV-TRUTH-004: grouping requires every file; a capped page is partial.
        where: { tenant_id: tenantId, submission_id: { in: submissionIds } },
        orderBy: { id: 'asc' },
        ...page,
      }),
    );
    for (const r of rows) {
      const arr = map.get(r.submission_id) ?? [];
      arr.push(r);
      map.set(r.submission_id, arr);
    }
    return map;
  }

  /** full_name of each grader (graded_by is a user id; names live on profiles). */
  private async loadGraderNames(
    ids: (string | null)[],
    tenantId: string,
  ): Promise<Map<string, string>> {
    const distinct = [...new Set(ids.filter((x): x is string => !!x))];
    if (!distinct.length) return new Map();
    const rows = await this.prisma.profiles.findMany({
      // prisma-scan-allow-unbounded: INV-TRUTH-004 — this exact unique IN-list
      // is bounded by the already-complete authorized submission result.
      // INV-TENANCY-001: profile enrichment still needs an explicit tenant
      // predicate because the backend database role bypasses RLS.
      where: { id: { in: distinct }, tenant_id: tenantId },
      select: { id: true, full_name: true },
    });
    return new Map(rows.map((r) => [r.id, r.full_name ?? '']));
  }

  private mapRow(
    row: SubmissionRow,
    files: FileRow[],
    graders: Map<string, string>,
  ) {
    const { students, lms_assignments, score, ...rest } = row;
    const graderName = row.graded_by ? graders.get(row.graded_by) : undefined;
    return {
      ...rest,
      score: score != null ? Number(score) : null,
      assignment: lms_assignments
        ? {
            ...lms_assignments,
            max_score:
              lms_assignments.max_score != null
                ? Number(lms_assignments.max_score)
                : null,
          }
        : null,
      student: students
        ? {
            id: students.id,
            admission_number: students.admission_number,
            profile: students.profiles
              ? {
                  id: students.profiles.id,
                  full_name: students.profiles.full_name ?? '',
                  email: students.profiles.email ?? '',
                }
              : null,
          }
        : null,
      graded_by_profile:
        row.graded_by && graderName !== undefined
          ? { id: row.graded_by, full_name: graderName }
          : null,
      files: files.map((f) => ({
        name: f.file_name,
        url: f.file_path,
        type: f.mime_type ?? '',
        size: f.file_size ?? 0,
      })),
    };
  }

  /** One submission with details; 404 for no-tenant, not-found, or a peer's row. */
  async getOne(userId: string, submissionId: string, roles: string[] = []) {
    const tenantId = await resolveSubmissionTenant(this.prisma, userId);
    if (!tenantId) throw new NotFoundException('Submission not found');
    const studentId = await resolveCallerStudentId(
      this.prisma,
      userId,
      tenantId,
    );
    const row = await this.prisma.assignment_submissions.findFirst({
      where: {
        id: submissionId,
        tenant_id: tenantId,
        ...(studentId ? { student_id: studentId } : {}),
      },
      include: submissionInclude,
    });
    if (!row) throw new NotFoundException('Submission not found');
    await assertSubmissionRowAccessible(
      this.prisma,
      { tenantId, userId, roles, callerStudentId: studentId },
      row,
    );
    const [shown] = await maskUnreadableLearnerAssignments(
      this.prisma,
      { tenantId, userId, callerStudentId: studentId },
      [row],
    );
    const files = await this.loadFiles([shown.id], tenantId);
    const graders = await this.loadGraderNames([shown.graded_by], tenantId);
    return this.mapRow(shown, files.get(shown.id) ?? [], graders);
  }

  /** All of one student's submissions across assignments (tenant-scoped). */
  async getForStudent(userId: string, studentId: string, roles: string[] = []) {
    const tenantId = await resolveSubmissionTenant(this.prisma, userId);
    if (!tenantId) return [];
    const callerStudent = await resolveCallerStudentId(
      this.prisma,
      userId,
      tenantId,
    );
    if (callerStudent && callerStudent !== studentId) return [];
    const rows = await exhaustAssignmentCursorPages(
      (page) =>
        this.prisma.assignment_submissions.findMany({
          // prisma-scan-allow-unbounded: page supplies take:1000 + an id cursor.
          // INV-TRUTH-004: authorize only after every stable page is exhausted.
          where: { tenant_id: tenantId, student_id: studentId },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          include: submissionInclude,
          ...page,
        }),
      // R121-20 / INV-TRUTH-006: charge both eager relations and the nested
      // student profile against the same fixed materialisation ceiling.
      (row) =>
        Number(Boolean(row.students)) +
        Number(Boolean(row.students?.profiles)) +
        Number(Boolean(row.lms_assignments)),
    );
    if (!rows.length) return [];
    const visibleRows = await filterSubmissionRowsForCaller(
      this.prisma,
      { tenantId, userId, roles, callerStudentId: callerStudent },
      rows,
    );
    if (!visibleRows.length) return [];
    const shown = await maskUnreadableLearnerAssignments(
      this.prisma,
      { tenantId, userId, callerStudentId: callerStudent },
      visibleRows,
    );
    const files = await this.loadFiles(
      shown.map((r) => r.id),
      tenantId,
    );
    const graders = await this.loadGraderNames(
      shown.map((r) => r.graded_by),
      tenantId,
    );
    return shown.map((r) =>
      this.mapRow(r, files.get(r.id) ?? [], graders),
    );
  }
}
