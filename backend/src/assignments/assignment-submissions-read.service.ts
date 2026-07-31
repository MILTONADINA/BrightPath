import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertSubmissionRowAccessible,
  filterSubmissionRowsForCaller,
  resolveCallerStudentId,
  resolveSubmissionTenant,
} from './assignment-submission-access.helper';

/** Relations pulled onto every submission read (student + parent assignment). */
const submissionInclude = {
  students: {
    select: {
      id: true,
      admission_number: true,
      profiles: { select: { id: true, full_name: true, email: true } },
    },
  },
  lms_assignments: {
    select: {
      id: true,
      title: true,
      description: true,
      due_date: true,
      max_score: true,
      class_id: true,
      subject_id: true,
      is_published: true,
      created_by: true,
    },
  },
} satisfies Prisma.assignment_submissionsInclude;

type SubmissionRow = Prisma.assignment_submissionsGetPayload<{
  include: typeof submissionInclude;
}>;
type FileRow = Prisma.submission_filesGetPayload<object>;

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
    const rows = await this.prisma.submission_files.findMany({
      where: { tenant_id: tenantId, submission_id: { in: submissionIds } },
      take: 1000,
    });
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
  ): Promise<Map<string, string>> {
    const distinct = [...new Set(ids.filter((x): x is string => !!x))];
    if (!distinct.length) return new Map();
    const rows = await this.prisma.profiles.findMany({
      where: { id: { in: distinct } },
      select: { id: true, full_name: true },
      take: 1000,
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
    const files = await this.loadFiles([row.id], tenantId);
    const graders = await this.loadGraderNames([row.graded_by]);
    return this.mapRow(row, files.get(row.id) ?? [], graders);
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
    const rows = await this.prisma.assignment_submissions.findMany({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { created_at: 'desc' },
      take: 1000,
      include: submissionInclude,
    });
    if (!rows.length) return [];
    const visibleRows = await filterSubmissionRowsForCaller(
      this.prisma,
      { tenantId, userId, roles, callerStudentId: callerStudent },
      rows,
    );
    if (!visibleRows.length) return [];
    const files = await this.loadFiles(
      visibleRows.map((r) => r.id),
      tenantId,
    );
    const graders = await this.loadGraderNames(
      visibleRows.map((r) => r.graded_by),
    );
    return visibleRows.map((r) =>
      this.mapRow(r, files.get(r.id) ?? [], graders),
    );
  }
}
