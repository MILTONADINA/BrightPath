import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertHodDepartmentAuthority } from '../grades/hod-department-guard';
import { assertAssessmentReviewable } from '../hod/grade-review-target.helper';
import { gradeStatusEdgeCapabilities } from '../hod/hod-grade-verify-capability.helper';
import {
  isPrivilegedAssessmentRole,
  type AssessmentCaller,
} from './assessment-ownership';
import { assertAssessmentStatusEdge } from './assessment-status-graph';

/** Column patch for one validated status change; written with the row's other edits. */
export interface AssessmentStatusPatch {
  status: string;
  workflow_status: string;
  is_published: boolean;
  updated_at: Date;
}

/**
 * Validate a generic status change (graph, review capability, HOD binding) WITHOUT
 * writing. Callers persist the patch in a compare-and-set on the source status
 * (INV-AUTHZ-023), so a rejected request leaves the row unchanged.
 */
export async function resolveAssessmentStatusPatch(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    currentStatus: string | null;
    status: string;
    caller?: AssessmentCaller;
    effectiveRoles: string[];
  },
): Promise<AssessmentStatusPatch> {
  const { id, tenantId, caller, status, effectiveRoles } = args;
  assertAssessmentStatusEdge({
    current: args.currentStatus,
    target: status,
    privileged: !caller || isPrivilegedAssessmentRole(effectiveRoles),
  });
  // A review edge (entering verified, or leaving it other than by release) is
  // a grade review decision: BP-GRADE-APPROVE-001 in the school of the
  // assessment's subject department, never a role label (feature 01 Write
  // scope), not self-review (FR-014), and refused while impersonating. The
  // edge into `released` stamps verified_by and publishes, so it needs
  // BP-GRADE-APPROVE-001 AND BP-GRADE-PUBLISH-001 there (FR-009, FR-014). An
  // assessment outside every granted school gets this route's own missing
  // answer, so "not yours" and "not there" are identical.
  const capabilities = gradeStatusEdgeCapabilities(args.currentStatus, status);
  if (caller && capabilities) {
    await assertAssessmentReviewable(prisma, tenantId, id, caller, {
      capabilities,
      notFound: () =>
        new NotFoundException(`Assessment with ID ${id} not found`),
    });
  }
  // R75 follow-up: the named /grades verify-hod/reject transitions dept-bind a
  // plain HOD, but `hod` is also privileged, so the generic path applies the
  // same department binding (internally a no-op for non-HOD callers).
  if (caller && (status === 'verified' || status === 'released')) {
    await assertHodDepartmentAuthority(prisma, {
      userId: caller.userId,
      tenantId,
      assessmentId: id,
      roles: effectiveRoles,
    });
  }
  return {
    status,
    workflow_status: status,
    is_published:
      status === 'published' || status === 'verified' || status === 'released',
    updated_at: new Date(),
  };
}

/** update(): a status patch only when the request changes the status. */
export async function resolveUpdateStatusPatch(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    currentStatus: string | null;
    status?: string;
    caller?: AssessmentCaller;
    effectiveRoles: string[];
  },
): Promise<AssessmentStatusPatch | undefined> {
  if (!args.status || args.status === args.currentStatus) return undefined;
  return resolveAssessmentStatusPatch(prisma, {
    ...args,
    status: args.status,
  });
}
