import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  buildEventBody,
  buildSignedHeaders,
  vetDestinationUrl,
} from '../common/graph-provider-webhook-delivery-policy-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  WEBHOOK_ATTEMPT_TIMEOUT_MS,
  resolveAndVet,
  type PinnedPost,
  type WebhookResolver,
} from '../queues/provider-webhook-delivery.helper';

/**
 * Feature 76 FR-002 / US-76.1 registration and verification ceremony.
 * The destination is vetted (HTTPS, every resolved address public) at
 * registration, and the ceremony POSTs a signed single-use challenge to the
 * pinned vetted address; the destination proves control by echoing the
 * challenge in a 2xx answer. Redirects are never followed.
 */

/** Only expose withdrawal of a type already on this scoped page. */
export async function withdrawnEvents(
  prisma: Pick<PrismaService, 'webhook_event_types'>,
  subscriptions: readonly { events: string[] }[],
) {
  const events = [...new Set(subscriptions.flatMap((row) => row.events))];
  if (!events.length) return new Set<string>();
  const rows = await prisma.webhook_event_types.findMany({
    where: { event_type: { in: events }, withdrawn_at: { not: null } },
    select: { event_type: true },
    take: events.length,
  });
  return new Set(rows.map((row) => row.event_type));
}

/** Only approved catalogue event types may be subscribed (FR-002). */
export async function assertApprovedEventTypes(
  prisma: Pick<PrismaService, 'webhook_event_types'>,
  events: readonly string[],
): Promise<void> {
  const approved = await prisma.webhook_event_types.findMany({
    where: {
      event_type: { in: [...events] },
      approved_at: { not: null },
      withdrawn_at: null,
    },
    select: { event_type: true },
    take: events.length,
  });
  if (approved.length !== new Set(events).size) {
    throw new DomainException(
      ErrorCode.WEBHOOK_EVENT_TYPE_NOT_APPROVED,
      'One or more event types are not available for subscription',
    );
  }
}

const NOT_PUBLIC_MESSAGE =
  'We could not reach this address. Check that it is a public HTTPS endpoint.';

/** Registration-time vetting; the reason class is never echoed. */
export async function assertPublicDestination(
  url: string,
  resolver: WebhookResolver,
): Promise<void> {
  const parsed = vetDestinationUrl(url);
  const decision = parsed.ok
    ? await resolveAndVet(
        url,
        resolver,
        false,
        Date.now() + WEBHOOK_ATTEMPT_TIMEOUT_MS,
      )
    : null;
  if (!decision || !decision.allow) {
    throw new DomainException(
      ErrorCode.WEBHOOK_DESTINATION_NOT_PUBLIC,
      NOT_PUBLIC_MESSAGE,
    );
  }
}

/** Bytes kept from the destination's answer: enough for the echo only. */
const CHALLENGE_ECHO_BYTES = 256;

/**
 * Run one ceremony attempt. True only when the pinned POST got a 2xx whose
 * body is exactly the challenge token. Any denial, redirect, timeout or
 * mismatch is a failure (reason class only).
 */
export async function runVerificationCeremony(input: {
  url: string;
  subscriptionId: string;
  challengeToken: string;
  secret: string;
  resolver: WebhookResolver;
  post: PinnedPost;
  now: Date;
}): Promise<{ verified: boolean; reasonClass: string }> {
  const deadlineAt = Date.now() + WEBHOOK_ATTEMPT_TIMEOUT_MS;
  const decision = await resolveAndVet(
    input.url,
    input.resolver,
    false,
    deadlineAt,
  );
  if (!decision.allow) return { verified: false, reasonClass: decision.reason };
  const eventId = `verify_${input.subscriptionId}`;
  const timestamp = Math.floor(input.now.getTime() / 1000);
  const body = buildEventBody({
    eventId,
    eventType: 'webhook.verification',
    schemaVersion: '1',
    occurredAt: input.now.toISOString(),
    data: { challenge: input.challengeToken },
  });
  const result = await input.post({
    url: new URL(input.url),
    vettedAddress: decision.vettedAddress,
    family: decision.family,
    headers: buildSignedHeaders(eventId, timestamp, body, [input.secret]),
    body,
    timeoutMs: WEBHOOK_ATTEMPT_TIMEOUT_MS,
    deadlineAt,
    captureBodyBytes: CHALLENGE_ECHO_BYTES,
  });
  if (result.kind !== 'response')
    return { verified: false, reasonClass: result.kind };
  if (result.status < 200 || result.status >= 300) {
    return {
      verified: false,
      reasonClass: `${Math.floor(result.status / 100)}xx`,
    };
  }
  const echoed = (result.body ?? '').trim() === input.challengeToken;
  return {
    verified: echoed,
    reasonClass: echoed ? 'verified' : 'challenge_mismatch',
  };
}

export function verificationFailed(): DomainException {
  return new DomainException(
    ErrorCode.WEBHOOK_VERIFICATION_FAILED,
    NOT_PUBLIC_MESSAGE,
  );
}
