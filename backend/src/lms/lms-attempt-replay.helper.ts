import { PrismaService } from '../prisma/prisma.service';
import {
  emitLmsSignal,
  intentReused,
} from './lms-assignment-model-access.helper';
import { loadSubmitView, type LmsSubmitView } from './lms-attempt-view.helper';

/**
 * The original outcome of an intent, or null when it never ran. The same intent bound to a
 * different request, or to another learner's attempt, is refused; a replay re-reads the
 * stored version, so the first receipt is returned unchanged and nothing new is written.
 */
export async function replayAttemptIntent(
  prisma: PrismaService,
  params: {
    tenantId: string;
    studentId: string;
    assignmentId: string;
    intentId: string;
    digest: string;
  },
): Promise<LmsSubmitView | null> {
  const { tenantId, studentId, assignmentId, intentId, digest } = params;
  const prior = await prisma.lms_attempt_versions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
  });
  if (!prior) return null;
  const owner = await prisma.lms_assignment_attempts.findFirst({
    where: {
      id: prior.attempt_id,
      tenant_id: tenantId,
      assignment_id: assignmentId,
      student_id: studentId,
    },
    select: { id: true },
  });
  if (!owner || prior.request_digest !== digest) throw intentReused();
  emitLmsSignal('attempt_duplicate_suppressed', {
    tenant_id: tenantId,
    assignment_id: assignmentId,
  });
  return loadSubmitView(prisma, tenantId, assignmentId, prior.id);
}
