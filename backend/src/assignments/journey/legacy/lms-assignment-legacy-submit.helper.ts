import { PrismaService } from '../../../prisma/prisma.service';
import { resolveJourneyAssignment } from '../../lms-assignment-journey.helper';
import type { LmsAssignmentAttemptService } from '../lms-assignment-attempt.service';
import type { AttemptBody } from '../lms-assignment-attempt.helper';
import {
  type LmsLegacyLatenessProjection,
  legacyLatenessProjection,
} from '../../../lms/lms-submit-policy.helper';
import { dualWriteLegacySubmission } from './lms-assignment-legacy-dual-write.helper';

/**
 * Feature 64 Risks: "One shared attempt service; the LMS route delegates to it". Both legacy
 * submit routes (POST /assignments/:id/submit and POST /lms/assignments/:id/submit) call this
 * one function, so they cannot drift: a numbered, version-bound attempt with intent_id and the
 * Idempotency-Key, the five-outcome set (FR-006), the lateness fact recorded beside it (FR-011)
 * and no penalty or refusal of late work (FR-012, LB-07-VALUES 'none').
 */

export interface LegacySubmitInput {
  tenantId: string;
  userId: string;
  assignmentId: string;
  intentId: string;
  text?: string | null;
  notes?: string;
  idempotencyHeader?: string;
}

export type LegacyAttemptBody = AttemptBody & Omit<LmsLegacyLatenessProjection, 'status'>;

export interface LegacySubmitOutcome {
  replayed: boolean;
  body: LegacyAttemptBody;
}

export async function submitThroughJourney(
  prisma: PrismaService,
  attempts: Pick<LmsAssignmentAttemptService, 'submit'>,
  input: LegacySubmitInput,
): Promise<LegacySubmitOutcome> {
  const text = input.text?.trim() ? input.text : undefined;
  const outcome = await attempts.submit(
    input.tenantId,
    input.userId,
    input.assignmentId,
    { intent_id: input.intentId, ...(text !== undefined ? { text } : {}) },
    input.idempotencyHeader,
  );
  if (outcome.body.state === 'COMMITTED' && outcome.body.attemptId) {
    const scope = await resolveJourneyAssignment(prisma, input.tenantId, input.assignmentId);
    await dualWriteLegacySubmission(prisma, {
      scope,
      attemptId: outcome.body.attemptId,
      notes: input.notes,
    });
  }
  const { review, lateTreatment } = legacyLatenessProjection(outcome.body.lateness);
  return {
    replayed: outcome.replayed,
    body: { ...outcome.body, review, lateTreatment },
  };
}
