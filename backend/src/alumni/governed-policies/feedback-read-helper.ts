import { requireParticipant } from './feedback-participant-helper';
import { admitted, deny, scopeOf } from './governed-policy-helper';
import type { PolicyActor, PolicyDeps } from './governed-policy.ports';

export const streamOf = (eventId: string, participantId: string) =>
  `feedback:${eventId}:${participantId}`;

/** The participant's own grant in force, for the screen and the submit path to bind to. */
export async function readCurrentGrant(
  deps: PolicyDeps,
  actor: PolicyActor,
  input: { eventId: string; participantId: string },
  now: Date,
) {
  await admitted(deps, actor, 'alumni.event.feedback.grant.read');
  await requireParticipant(deps, actor, input.eventId, input.participantId);
  const latest = await deps.prisma.alumni_governed_policy_receipts.findFirst({
    where: {
      ...scopeOf(actor),
      stream: streamOf(input.eventId, input.participantId),
    },
    orderBy: { version_no: 'desc' },
  });
  const grant =
    latest?.operation === 'FEEDBACK_GRANT'
      ? await deps.prisma.alumni_event_feedback_grants.findFirst({
          where: {
            ...scopeOf(actor),
            id: latest.target_id ?? '',
            event_id: input.eventId,
            participant_id: input.participantId,
            purpose: 'EVENT_FEEDBACK',
            granted_at: { lte: now },
            withdrawn_at: null,
          },
        })
      : null;
  if (!latest || !grant)
    return deny(deps, actor, 'ALUMNI_FEEDBACK_GRANT_MISSING');
  return {
    grantId: grant.id,
    receiptId: latest.id,
    version: latest.version_no,
    audience: grant.audience,
  };
}
