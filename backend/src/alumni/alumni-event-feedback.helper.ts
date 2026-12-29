import { ApiProperty } from '@nestjs/swagger';
import { Prisma, type alumni_event_feedback_grants } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  feedbackVerdict,
  permissionsFromParticipation,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  type AlumniOecDeps,
  domainError,
  notFound,
  refuse,
  requestDigest,
} from './alumni-onboarding-events-contribution.helper';
import { AlumniFeedbackGrantsService } from './governed-policies/feedback-grants.service';
import {
  type AlumniPolicyPorts,
  REFUSED_ALUMNI_POLICY_PORTS,
} from './governed-policies/governed-policy.ports';

/**
 * Feature 48 FR-013 / US-48.8: event feedback under the exact grant.
 *
 * The submitter is the participant: the principal must be bound (feature 48
 * identity binding) to the graduate whose registration is `participant_id`,
 * in this tenant and leaf school. Registration, check-in and attendance derive
 * no feedback permission (`permissionsFromParticipation`); only the exact
 * `EVENT_FEEDBACK` grant for this event and participant whose latest governed
 * receipt is a grant (not a withdrawal) authorizes one response. A grant row
 * with no governed receipt authorizes nothing.
 *
 * The grant is re-read on every submission, so a participant who declined or
 * withdrew is refused even when the request is a queued or offline retry that
 * was composed while the grant was still current. A retry of an intent that
 * already committed answers the committed receipt (the response was valid when
 * it committed); nothing else about the event is written here.
 */

export const FEEDBACK_PURPOSE = 'EVENT_FEEDBACK';
const RESPONSE_VERSION = 1;
const OPERATION = 'event.feedback.submit';

export class AlumniEventOpsFeedbackReceiptResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  event_id!: string;

  @ApiProperty({ description: 'Retained response version', minimum: 1 })
  version!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'Receipt for the one submission under this grant',
  })
  receipt_id!: string;

  @ApiProperty({ description: 'Audience recorded on the effective grant' })
  audience!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  submitted_at!: string;
}

export interface FeedbackInput {
  tenantId: string;
  organizationId: string;
  principalId: string;
  eventId: string;
  intentId: string;
  participantId: string;
  answers: Array<{ question_ref: string; choice_ref: string }>;
}

type ResponseRow = {
  id: string;
  grant_id: string;
  event_id: string;
  participant_id: string;
  answers: Prisma.JsonValue;
  version: number;
  receipt_id: string;
  created_at: Date;
};

function normaliseAnswers(answers: FeedbackInput['answers']) {
  return answers
    .map((a) => ({ question_ref: a.question_ref, choice_ref: a.choice_ref }))
    .sort(
      (a, b) =>
        a.question_ref.localeCompare(b.question_ref) ||
        a.choice_ref.localeCompare(b.choice_ref),
    );
}

function receipt(
  row: ResponseRow,
  audience: string,
): AlumniEventOpsFeedbackReceiptResponseDto {
  return {
    id: row.id,
    event_id: row.event_id,
    version: row.version,
    receipt_id: row.receipt_id,
    audience,
    submitted_at: row.created_at.toISOString(),
  };
}

/** The principal must be the bound graduate of this registration. */
async function principalIsParticipant(
  deps: AlumniOecDeps,
  input: FeedbackInput,
): Promise<boolean> {
  const binding = await deps.prisma.alumni_identity_bindings.findFirst({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      principal_id: input.principalId,
    },
    select: { student_id: true },
  });
  if (!binding) return false;
  const registration = await deps.prisma.alumni_event_registrations.findFirst({
    where: {
      id: input.participantId,
      event_id: input.eventId,
      tenant_id: input.tenantId,
      alumni: {
        is: {
          tenant_id: input.tenantId,
          student_id: binding.student_id,
          students: { is: { organization_id: input.organizationId } },
        },
      },
    },
    select: { id: true },
  });
  return !!registration;
}

async function replayCommitted(deps: AlumniOecDeps, input: FeedbackInput) {
  const scope = {
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
  };
  const prior = (await deps.prisma.alumni_event_feedback_responses.findFirst({
    where: { ...scope, intent_id: input.intentId },
  })) as ResponseRow | null;
  if (!prior) return null;
  const same =
    prior.event_id === input.eventId &&
    prior.participant_id === input.participantId &&
    requestDigest(prior.answers) ===
      requestDigest(normaliseAnswers(input.answers));
  if (!same) throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
  const grant = await deps.prisma.alumni_event_feedback_grants.findFirst({
    where: { ...scope, id: prior.grant_id },
    select: { audience: true },
  });
  return receipt(prior, grant?.audience ?? '');
}

export async function submitEventFeedback(
  deps: AlumniOecDeps & { policyPorts?: AlumniPolicyPorts },
  input: FeedbackInput,
  now: Date = new Date(),
): Promise<AlumniEventOpsFeedbackReceiptResponseDto> {
  const actor = {
    tenantId: input.tenantId,
    organizationId: input.organizationId,
    userId: input.principalId,
  };

  // The participant relationship is checked first: an unrelated principal
  // learns nothing about the intent, event or grant (404).
  if (!(await principalIsParticipant(deps, input))) throw notFound();

  const committed = await replayCommitted(deps, input);
  if (committed) return committed;

  // Attendance and registration never stand in for the grant.
  if (permissionsFromParticipation().feedback)
    throw domainError(ErrorCode.ALUMNI_CONSENT_MISSING);

  const grants = new AlumniFeedbackGrantsService({
    prisma: deps.prisma,
    audit: deps.audit,
    ports: deps.policyPorts ?? REFUSED_ALUMNI_POLICY_PORTS,
  });
  try {
    // The grant read and the response write share the lock a withdrawal
    // takes, so a withdrawal lands before both or after both.
    const outcome = await grants.withCurrentGrant(
      actor,
      { eventId: input.eventId, participantId: input.participantId },
      (tx, grant) => writeResponse(deps, tx, grant, input),
      now,
      () =>
        refuse(deps, actor, OPERATION, {
          code: ErrorCode.ALUMNI_CONSENT_MISSING,
          signal: 'purpose_grant_missing',
        }),
    );
    // A refusal is recorded after the lock is released.
    if (!outcome.ok)
      return await refuse(deps, actor, OPERATION, outcome.refused);
    return outcome.stored;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      // Concurrent submission: the same intent replays; another intent on the
      // same grant is the one-response-per-grant refusal.
      const replay = await replayCommitted(deps, input);
      if (replay) return replay;
      throw domainError(ErrorCode.ALUMNI_INTENT_REUSED);
    }
    throw error;
  }
}

type Written =
  | { ok: false; refused: Parameters<typeof refuse>[3] }
  | { ok: true; stored: AlumniEventOpsFeedbackReceiptResponseDto };

/** Runs inside the grant lock: one response per grant, with its audit row. */
async function writeResponse(
  deps: AlumniOecDeps,
  tx: Prisma.TransactionClient,
  grant: alumni_event_feedback_grants,
  input: FeedbackInput,
): Promise<Written> {
  const scope = {
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
  };
  const existing = await tx.alumni_event_feedback_responses.findFirst({
    where: { ...scope, grant_id: grant.id },
    select: { id: true },
  });
  const verdict = feedbackVerdict({
    grant: {
      eventId: grant.event_id,
      participantId: grant.participant_id,
      purpose: grant.purpose,
      withdrawnAt: grant.withdrawn_at,
    },
    eventId: input.eventId,
    participantId: input.participantId,
    alreadyResponded: !!existing,
  });
  if (!verdict.ok) return { ok: false, refused: verdict };
  const row = (await tx.alumni_event_feedback_responses.create({
    data: {
      ...scope,
      grant_id: grant.id,
      event_id: input.eventId,
      participant_id: input.participantId,
      answers: normaliseAnswers(input.answers),
      version: RESPONSE_VERSION,
      intent_id: input.intentId,
    },
  })) as ResponseRow;
  await deps.audit.logAwait(
    {
      tenantId: input.tenantId,
      userId: input.principalId,
      action: 'CREATE',
      resourceType: 'alumni.event.feedback.submitted',
      resourceId: row.id,
      schoolId: input.organizationId,
      // Answers are not copied into the audit trail (minimum disclosure).
      changes: {
        version: row.version,
        receipt_id: row.receipt_id,
        answer_count: input.answers.length,
      },
    },
    { tx },
  );
  return { ok: true, stored: receipt(row, grant.audience) };
}
