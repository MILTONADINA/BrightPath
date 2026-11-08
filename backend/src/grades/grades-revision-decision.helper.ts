import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { grade_revisions } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from './grade-audit.helper';
import { assertAssessmentsAcceptGradeWrites } from './grades-assessment-write-lock.helper';
import { GRADE_REVISION_POLICY } from './grades-revision-policy';
import {
  loadRevisionGrade,
  notFoundGrade,
  requireRoleInGradeSchool,
} from './grades-revision-target.helper';

export type GradeRevisionDecision = 'APPROVE' | 'REJECT';

interface DecisionArgs {
  gradeId: string;
  revisionId: string;
  tenantId: string;
  userId: string;
  decision: GradeRevisionDecision;
}

type RevisionRow = grade_revisions;

/**
 * Approve or reject one pending grade revision. Approval applies the revision to
 * the grade in the same transaction as the decision, guarded by a compare-and-set
 * on the prior value snapshot: if the grade changed since the request, the
 * approval fails and the revision stays PENDING for rejection or re-request.
 * Replaying the same decision by the same approver returns the stored outcome.
 */
export async function decideGradeRevision(
  prisma: PrismaService,
  audit: AuditService,
  args: DecisionArgs,
): Promise<RevisionRow> {
  const grade = await loadRevisionGrade(prisma, args.gradeId, args.tenantId);
  if (!grade) throw notFoundGrade(args.gradeId);
  const revision = await prisma.grade_revisions.findFirst({
    where: {
      id: args.revisionId,
      tenant_id: args.tenantId,
      grade_id: args.gradeId,
      organization_id: grade.organizationId,
    },
  });
  if (!revision) {
    throw new NotFoundException(`Grade revision ${args.revisionId} not found`);
  }
  if (
    !GRADE_REVISION_POLICY.requesterMayApprove &&
    revision.requested_by === args.userId
  ) {
    throw new ForbiddenException(
      'The requester of a grade revision cannot decide it',
    );
  }
  const outcome = args.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  if (revision.status !== 'PENDING') {
    if (revision.status === outcome && revision.decided_by === args.userId) {
      return revision;
    }
    throw new ConflictException(
      `Grade revision is already ${revision.status.toLowerCase()}`,
    );
  }
  await requireRoleInGradeSchool(
    prisma,
    args.tenantId,
    args.userId,
    GRADE_REVISION_POLICY.approverRoles,
    grade.organizationId,
  );
  const decidedAt = new Date();
  const claim = {
    id: args.revisionId,
    tenant_id: args.tenantId,
    grade_id: args.gradeId,
    status: 'PENDING' as const,
  };
  const decision = {
    status: outcome,
    decided_by: args.userId,
    decided_at: decidedAt,
  };

  await prisma.$transaction(async (tx) => {
    const claimed = await tx.grade_revisions.updateMany({
      where: claim,
      data: decision,
    });
    if (claimed.count !== 1) {
      throw new ConflictException('Grade revision was decided concurrently');
    }
    if (args.decision === 'REJECT') return;
    // Same lock as every sibling grade write: FOR UPDATE on the assessment refuses a
    // released assessment (SCOPE-1) and refuses a maximum that changed after the
    // CORRECT revision was requested (SCOPE-2; WITHDRAW stores no max, so none is checked).
    await assertAssessmentsAcceptGradeWrites(tx, args.tenantId, [
      {
        assessmentId: grade.assessment_id,
        marksObtained:
          revision.action === 'CORRECT' && revision.new_marks_obtained != null
            ? Number(revision.new_marks_obtained)
            : undefined,
        expectedMaxMarks: revision.new_max_marks,
      },
    ]);
    const applied = await tx.grades.updateMany({
      where: {
        id: args.gradeId,
        tenant_id: args.tenantId,
        deleted_at: null,
        verified_at: { not: null },
        marks_obtained: revision.prior_marks_obtained,
        max_marks: revision.prior_max_marks,
        letter_grade: revision.prior_letter_grade,
        remarks: revision.prior_remarks,
      },
      data: revisionEffect(revision, decidedAt),
    });
    if (applied.count !== 1) {
      throw new ConflictException(
        'The grade changed after this revision was requested; reject it and request it again',
      );
    }
  });

  logGradeMutation(audit, args.tenantId, args.userId, 'UPDATE', args.gradeId, {
    operation: `revision-${outcome.toLowerCase()}`,
    action: revision.action,
    revisionId: args.revisionId,
  });
  const reloaded = await prisma.grade_revisions.findFirst({
    where: { id: args.revisionId, tenant_id: args.tenantId },
  });
  if (!reloaded) throw notFoundGrade(args.gradeId);
  return reloaded;
}

function revisionEffect(revision: RevisionRow, at: Date) {
  if (revision.action === 'WITHDRAW') {
    // Removes the grade from the current view (every live read filters
    // deleted_at) and marks it withdrawn so no upsert can restore it. The row,
    // its values and the revision history remain.
    return { deleted_at: at, withdrawn_at: at, updated_at: at };
  }
  if (revision.new_marks_obtained == null || revision.new_max_marks == null) {
    throw new ConflictException('Grade revision has no corrected value');
  }
  return {
    marks_obtained: revision.new_marks_obtained,
    max_marks: revision.new_max_marks,
    letter_grade: revision.new_letter_grade,
    remarks: revision.new_remarks,
    updated_at: at,
  };
}
