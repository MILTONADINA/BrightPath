import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { DomainException } from '../common/errors/domain.exception';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  ASSIGNMENT_SELECT,
  AssignmentRow,
  AssignmentView,
  assertAssignmentRange,
  assertPublishedCohortHere,
  assertStaffEmployedFor,
  assignmentHistory,
  listAssignments,
  toAssignmentView,
} from './academic-assignment-version.helper';
import {
  ACADEMIC_VERSION_INTENTS_MIGRATION,
  ACADEMIC_VERSIONS_FEATURE,
  academicIntentDigest,
  academicVersionNotFound,
  academicVersionStale,
  assertSameIntentDigest,
  fromDbDate,
  rethrowAcademicWriteError,
  toDbDate,
} from './academic-version-common.helper';
import {
  RecordBoundaryAssignmentEndDto,
  RecordBoundaryAssignmentListQueryDto,
  RecordBoundaryAssignmentPublishDto,
  RecordBoundaryAssignmentSupersedeDto,
} from './dto/record-boundary-assignment.dto';

interface AssignmentFields {
  staff_id: string;
  cohort_version_id: string;
  subject_code: string;
  effective_from: string;
  effective_to?: string;
}

/**
 * Staff subject/cohort/period assignments (BP-ACADEMIC-ASSIGNMENT-001, FR-001,
 * FR-002). Assigning, changing and ending are each one appended version; the
 * database refuses an overlapping published assignment for the same staff, subject
 * and cohort, and never edits a published version in place.
 */
@Injectable()
export class AcademicAssignmentVersionService {
  constructor(private readonly prisma: PrismaService) {}

  publish(actorId: string, tenantId: string, scope: ActorOrganizationScope, dto: RecordBoundaryAssignmentPublishDto) {
    return this.write(actorId, tenantId, scope, dto, async (_tx, org) => {
      await this.assertInputs(tenantId, org, dto);
      return { key: randomUUID(), versionNo: 1, fields: dto, baseId: null };
    });
  }

  supersede(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    assignmentKey: string,
    dto: RecordBoundaryAssignmentSupersedeDto,
  ) {
    return this.write(actorId, tenantId, scope, dto, async (tx, org) => {
      const current = await this.current(tx, tenantId, org, assignmentKey, dto.base_version_no);
      const fields = { ...dto, staff_id: current.staff_id };
      await this.assertInputs(tenantId, org, fields);
      return { key: assignmentKey, versionNo: current.version_no + 1, fields, baseId: current.id };
    });
  }

  /** Removal is an appended version with an end day; work before it stays attributed. */
  end(actorId: string, tenantId: string, scope: ActorOrganizationScope, assignmentKey: string, dto: RecordBoundaryAssignmentEndDto) {
    return this.write(actorId, tenantId, scope, dto, async (tx, org) => {
      const current = await this.current(tx, tenantId, org, assignmentKey, dto.base_version_no);
      const fields: AssignmentFields = {
        staff_id: current.staff_id,
        cohort_version_id: current.cohort_version_id,
        subject_code: current.subject_code,
        effective_from: fromDbDate(current.effective_from),
        effective_to: dto.effective_to,
      };
      assertAssignmentRange(fields.effective_from, fields.effective_to);
      return { key: assignmentKey, versionNo: current.version_no + 1, fields, baseId: current.id };
    });
  }

  list(actorId: string, tenantId: string, scope: ActorOrganizationScope, query: RecordBoundaryAssignmentListQueryDto) {
    return this.guarded(async () =>
      listAssignments(this.prisma, tenantId, await this.school(actorId, tenantId, scope), query),
    );
  }

  history(actorId: string, tenantId: string, scope: ActorOrganizationScope, assignmentKey: string) {
    return this.guarded(async () =>
      assignmentHistory(this.prisma, tenantId, await this.school(actorId, tenantId, scope), assignmentKey),
    );
  }

  private write(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: { intent_id: string },
    plan: (
      tx: Prisma.TransactionClient,
      org: string,
    ) => Promise<{ key: string; versionNo: number; fields: AssignmentFields; baseId: string | null }>,
  ): Promise<AssignmentView> {
    return this.guarded(async () => {
      const org = await this.school(actorId, tenantId, scope);
      const digest = academicIntentDigest(dto);
      const replay = await this.byIntent(tenantId, org, dto.intent_id, digest);
      if (replay) return replay;
      try {
        const row = await this.prisma.$transaction(async (tx) => {
          const next = await plan(tx, org);
          if (next.baseId) {
            await tx.academic_assignment_versions.updateMany({
              where: { id: next.baseId, tenant_id: tenantId, organization_id: org, status: 'published' },
              data: { status: 'superseded' },
            });
          }
          return tx.academic_assignment_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: org,
              assignment_key: next.key,
              version_no: next.versionNo,
              staff_id: next.fields.staff_id,
              cohort_version_id: next.fields.cohort_version_id,
              subject_code: next.fields.subject_code,
              effective_from: toDbDate(next.fields.effective_from),
              effective_to: next.fields.effective_to ? toDbDate(next.fields.effective_to) : null,
              status: 'published',
              published_by: actorId,
              intent_id: dto.intent_id,
              intent_digest: digest,
            },
            select: ASSIGNMENT_SELECT,
          });
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        return toAssignmentView(row);
      } catch (error) {
        if (error instanceof DomainException) throw error;
        const winner = await this.byIntent(tenantId, org, dto.intent_id, digest);
        if (winner) return winner;
        return rethrowAcademicWriteError(error, 'The assignment');
      }
    });
  }

  private async assertInputs(tenantId: string, org: string, fields: AssignmentFields) {
    assertAssignmentRange(fields.effective_from, fields.effective_to);
    await assertPublishedCohortHere(this.prisma, tenantId, org, fields.cohort_version_id);
    await assertStaffEmployedFor(this.prisma, tenantId, org, fields.staff_id, fields.effective_from, fields.effective_to);
  }

  private async current(
    tx: Prisma.TransactionClient,
    tenantId: string,
    org: string,
    assignmentKey: string,
    baseVersionNo: number,
  ): Promise<AssignmentRow> {
    const current = await tx.academic_assignment_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: org, assignment_key: assignmentKey, status: 'published' },
      select: ASSIGNMENT_SELECT,
    });
    if (!current) throw academicVersionNotFound('Assignment');
    if (current.version_no !== baseVersionNo) throw academicVersionStale('The assignment');
    return current;
  }

  private async byIntent(tenantId: string, org: string, intentId: string, digest: string) {
    const row = await this.prisma.academic_assignment_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: org, intent_id: intentId },
      select: ASSIGNMENT_SELECT,
    });
    if (!row) return null;
    assertSameIntentDigest(row.intent_digest, digest);
    return toAssignmentView(row);
  }

  private guarded<T>(work: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(ACADEMIC_VERSIONS_FEATURE, ACADEMIC_VERSION_INTENTS_MIGRATION, work);
  }

  private school(actorId: string, tenantId: string, scope: ActorOrganizationScope) {
    return attendanceSchoolScope(this.prisma, actorId, tenantId, scope);
  }
}
