/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 - the provider-neutral video room adapter.
 *
 * Provider names appear only in adapter implementations; the lesson service
 * sees this interface and the opaque identities it returns. No adapter may
 * return, and no caller may persist, a join URL, a meeting password or a raw
 * recording/storage URL (FR-005): `providerSessionRef` and `handoffToken` are
 * opaque values only.
 *
 * Release 1 selects no video provider (OWNER-PROVIDER-001 option A), so the
 * only implementation is the sandbox test double. A live adapter needs the
 * FR-001 approval inputs, custodied credentials (BPB-PROVIDER-CUSTODY) and a
 * catalogue rebind; it is never enabled by being installed.
 */
import type { ProviderCallOutcome } from '../../common/graph-lms-video-provider-policy-helper';

/** Injection token for the active video provider adapter. */
export const VIDEO_PROVIDER_ADAPTER = Symbol('VIDEO_PROVIDER_ADAPTER');

export interface VideoRoomRequest {
  /** Opaque custodied account reference from the approved profile row. */
  readonly accountRef: string;
  /**
   * Deterministic correlation key (`providerCorrelationKey`). The adapter MUST
   * pass it to the provider as the provider-side idempotency key so a retried
   * create can never produce a second room.
   */
  readonly correlationKey: string;
  readonly startsAt: Date;
  readonly endsAt: Date;
}

export interface VideoHandoffRequest {
  readonly accountRef: string;
  readonly providerSessionRef: string;
  /** Opaque, non-identifying participant key (never a name or email). */
  readonly participantKey: string;
  readonly expiresAt: Date;
}

export type VideoHandoffOutcome =
  | { readonly kind: 'issued'; readonly handoffToken: string }
  | { readonly kind: 'timeout' }
  | { readonly kind: 'error' };

export interface VideoProviderAdapter {
  /** Create the one room for a correlation key (idempotent on the key). */
  createRoom(request: VideoRoomRequest): Promise<ProviderCallOutcome>;
  /** Look up the room for a correlation key; never creates. */
  findRoom(
    accountRef: string,
    correlationKey: string,
  ): Promise<ProviderCallOutcome>;
  /** A participant-specific, short-lived provider handoff; never a URL. */
  issueParticipantHandoff(
    request: VideoHandoffRequest,
  ): Promise<VideoHandoffOutcome>;
}
