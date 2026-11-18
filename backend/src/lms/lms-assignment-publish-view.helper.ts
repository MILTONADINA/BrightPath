import { PrismaService } from '../prisma/prisma.service';
import { intentReused } from './lms-assignment-model-access.helper';
import { mapAssignment, type LmsAssignmentView } from './lms-assignment.helper';
import {
  mapPolicyVersion,
  type LmsPolicyVersionView,
} from './lms-policy-version-view.helper';

export interface LmsPublishView {
  assignment: LmsAssignmentView;
  policy: LmsPolicyVersionView;
}

/** The assignment and the policy version a publish or extension produced. */
export async function loadPublishView(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  version: number,
): Promise<LmsPublishView> {
  const [assignment, policy] = await Promise.all([
    prisma.lms_assignments.findFirstOrThrow({
      where: { id: assignmentId, tenant_id: tenantId },
      omit: { assignment_type: true, term_id: true },
    }),
    prisma.lms_assignment_policy_versions.findFirstOrThrow({
      where: { tenant_id: tenantId, assignment_id: assignmentId, version },
    }),
  ]);
  return {
    assignment: mapAssignment(assignment),
    policy: mapPolicyVersion(policy),
  };
}

/**
 * The stored outcome of an intent, or null when it never ran. The same intent bound to a
 * different request is refused; a replay returns the original result, never a new effect.
 */
export async function replayTransition(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  intentId: string,
  digest: string,
): Promise<LmsPublishView | null> {
  const prior = await prisma.lms_assignment_transitions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
  if (!prior) return null;
  if (prior.assignment_id !== assignmentId || prior.request_digest !== digest) {
    throw intentReused();
  }
  return loadPublishView(
    prisma,
    tenantId,
    assignmentId,
    prior.to_policy_version,
  );
}
