import { PrismaService } from '../../prisma/prisma.service';

/**
 * FR-003 / FR-010: external notification and result delivery as separate effects.
 *
 * O-64-2 / O-09-1 decide in-app only until OWNER-COMMS-001 is re-decided, so the enabled
 * external channel list is empty and no provider is bound. The adapter interface exists so a
 * sandbox fake can prove the state machine; no live provider call is made from here.
 */

export type JourneyExternalChannel = 'EMAIL' | 'SMS' | 'PUSH';
export type JourneyDeliveryState =
  'PENDING' | 'PROVIDER_ACCEPTED' | 'DELIVERED' | 'FAILED' | 'INDETERMINATE';

export const LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS: readonly JourneyExternalChannel[] =
  [];

export const LMS_JOURNEY_NOTIFICATION_ADAPTER = Symbol(
  'LMS_JOURNEY_NOTIFICATION_ADAPTER',
);

export interface LmsJourneyNotificationRequest {
  idempotencyKey: string;
  channel: JourneyExternalChannel;
  recipientPrincipalId: string;
  subjectRef: string;
}

export interface LmsJourneyNotificationAdapter {
  send(
    request: LmsJourneyNotificationRequest,
  ): Promise<{
    outcome: 'ACCEPTED' | 'DELIVERED' | 'FAILED';
    providerRef?: string;
  }>;
}

/** Durable effect key per (publication version, recipient, channel). */
export function deliveryEffectKey(
  publicationId: string,
  recipientPrincipalId: string,
  channel: string,
): string {
  return `${publicationId}:${recipientPrincipalId}:${channel}`;
}

/** Provider answer to delivery state. A thrown/lost response is INDETERMINATE, never success. */
export function deliveryStateFromProvider(
  outcome: 'ACCEPTED' | 'DELIVERED' | 'FAILED' | 'LOST',
): JourneyDeliveryState {
  switch (outcome) {
    case 'ACCEPTED':
      return 'PROVIDER_ACCEPTED';
    case 'DELIVERED':
      return 'DELIVERED';
    case 'FAILED':
      return 'FAILED';
    default:
      return 'INDETERMINATE';
  }
}

export interface PublicationRef {
  tenantId: string;
  organizationId: string;
  publicationId: string;
}

/**
 * Post-commit: create PENDING external delivery rows for enabled channels only. The
 * publication is already authoritative; duplicates are absorbed by the unit/effect keys.
 */
export async function enqueueExternalDeliveries(
  prisma: PrismaService,
  ref: PublicationRef,
  recipientPrincipalIds: readonly string[],
  channels: readonly JourneyExternalChannel[] = LMS_JOURNEY_ENABLED_EXTERNAL_CHANNELS,
): Promise<number> {
  if (!channels.length || !recipientPrincipalIds.length) return 0;
  const data = recipientPrincipalIds.flatMap((recipient) =>
    channels.map((channel) => ({
      tenant_id: ref.tenantId,
      organization_id: ref.organizationId,
      publication_id: ref.publicationId,
      recipient_principal_id: recipient,
      channel,
      state: 'PENDING',
      idempotency_key: deliveryEffectKey(ref.publicationId, recipient, channel),
    })),
  );
  const result = await prisma.assignment_deliveries.createMany({
    data,
    skipDuplicates: true,
  });
  return result.count;
}

/**
 * Dispatch one PENDING/INDETERMINATE external delivery. A retry re-sends with the same
 * effect key (the provider dedupes on it) and never touches the publication.
 */
export async function dispatchExternalDelivery(
  prisma: PrismaService,
  adapter: LmsJourneyNotificationAdapter,
  ref: PublicationRef,
  row: {
    id: string;
    recipient_principal_id: string;
    channel: JourneyExternalChannel;
    idempotency_key: string;
  },
): Promise<JourneyDeliveryState> {
  let state: JourneyDeliveryState;
  let providerRef: string | null = null;
  try {
    const answer = await adapter.send({
      idempotencyKey: row.idempotency_key,
      channel: row.channel,
      recipientPrincipalId: row.recipient_principal_id,
      subjectRef: ref.publicationId,
    });
    state = deliveryStateFromProvider(answer.outcome);
    providerRef = answer.providerRef ?? null;
  } catch {
    state = 'INDETERMINATE';
  }
  await prisma.assignment_deliveries.updateMany({
    where: {
      id: row.id,
      tenant_id: ref.tenantId,
      organization_id: ref.organizationId,
      publication_id: ref.publicationId,
      state: { in: ['PENDING', 'INDETERMINATE'] },
    },
    data: {
      state,
      ...(providerRef ? { provider_ref: providerRef } : {}),
      updated_at: new Date(),
    },
  });
  return state;
}
