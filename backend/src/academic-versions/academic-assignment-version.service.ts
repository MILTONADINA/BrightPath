import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignmentFields,
  assertInputs,
  currentAssignment,
  guarded,
  school,
  writeAssignment,
} from './academic-assignment-version-write.helper';
import {
  assertAssignmentRange,
  assignmentHistory,
  listAssignments,
} from './academic-assignment-version.helper';
import { fromDbDate } from './academic-version-common.helper';
import {
  RecordBoundaryAssignmentEndDto,
  RecordBoundaryAssignmentListQueryDto,
  RecordBoundaryAssignmentPublishDto,
  RecordBoundaryAssignmentSupersedeDto,
} from './dto/record-boundary-assignment.dto';

/**
 * Staff subject/cohort/period assignments (BP-ACADEMIC-ASSIGNMENT-001, FR-001,
 * FR-002). Assigning, changing and ending are each one appended version; the
 * database refuses an overlapping published assignment for the same staff, subject
 * and cohort, and never edits a published version in place.
 */
@Injectable()
export class AcademicAssignmentVersionService {
  constructor(private readonly prisma: PrismaService) {}

  publish(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryAssignmentPublishDto,
  ) {
    return writeAssignment(
      this.prisma,
      actorId,
      tenantId,
      scope,
      dto,
      async (tx, org) => {
        // On the transaction: a read on the pool waits for a second connection.
        await assertInputs(tx, tenantId, org, dto);
        return { key: randomUUID(), versionNo: 1, fields: dto, baseId: null };
      },
    );
  }

  supersede(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    assignmentKey: string,
    dto: RecordBoundaryAssignmentSupersedeDto,
  ) {
    return writeAssignment(
      this.prisma,
      actorId,
      tenantId,
      scope,
      dto,
      async (tx, org) => {
        const current = await currentAssignment(
          tx,
          tenantId,
          org,
          assignmentKey,
          dto.base_version_no,
        );
        const fields = { ...dto, staff_id: current.staff_id };
        await assertInputs(tx, tenantId, org, fields);
        return {
          key: assignmentKey,
          versionNo: current.version_no + 1,
          fields,
          baseId: current.id,
        };
      },
    );
  }

  /** Removal is an appended version with an end day; work before it stays attributed. */
  end(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    assignmentKey: string,
    dto: RecordBoundaryAssignmentEndDto,
  ) {
    return writeAssignment(
      this.prisma,
      actorId,
      tenantId,
      scope,
      dto,
      async (tx, org) => {
        const current = await currentAssignment(
          tx,
          tenantId,
          org,
          assignmentKey,
          dto.base_version_no,
        );
        const fields: AssignmentFields = {
          staff_id: current.staff_id,
          cohort_version_id: current.cohort_version_id,
          subject_code: current.subject_code,
          effective_from: fromDbDate(current.effective_from),
          effective_to: dto.effective_to,
        };
        assertAssignmentRange(fields.effective_from, fields.effective_to);
        return {
          key: assignmentKey,
          versionNo: current.version_no + 1,
          fields,
          baseId: current.id,
        };
      },
    );
  }

  list(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: RecordBoundaryAssignmentListQueryDto,
  ) {
    return guarded(async () =>
      listAssignments(
        this.prisma,
        tenantId,
        await school(this.prisma, actorId, tenantId, scope),
        query,
      ),
    );
  }

  history(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    assignmentKey: string,
  ) {
    return guarded(async () =>
      assignmentHistory(
        this.prisma,
        tenantId,
        await school(this.prisma, actorId, tenantId, scope),
        assignmentKey,
      ),
    );
  }
}
