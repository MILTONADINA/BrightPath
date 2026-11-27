/**
 * BPB-API-REPLAY FR-006 / FR-007 — ports of the external-effect boundary.
 *
 * Providers are reached only through these adapter interfaces; no live provider
 * key or call exists in this feature (OWNER-PROVIDER-001: email only, sandbox
 * adapters only). Every default binding FAILS CLOSED: no headroom is reserved,
 * no profile admits an operation (ADR-007 is Proposed and no signed release
 * profile exists) and no provider is reachable.
 */
import { Injectable } from '@nestjs/common';

export const API_REPLAY_PROVIDER_PORT = Symbol('API_REPLAY_PROVIDER_PORT');
export const API_REPLAY_HEADROOM_PORT = Symbol('API_REPLAY_HEADROOM_PORT');
export const API_REPLAY_PROFILE_PORT = Symbol('API_REPLAY_PROFILE_PORT');

export type ProviderEffectStatus = 'CONFIRMED' | 'FAILED' | 'UNKNOWN';

/** V1 external effect (OWNER-PROVIDER-001): transactional email only. */
export const API_REPLAY_EMAIL_OPERATION = 'EMAIL.TRANSACTIONAL.SEND';
/** The only provider name bound in V1: the sandbox email adapter. */
export const API_REPLAY_SANDBOX_EMAIL_PROVIDER = 'sandbox-email';

export interface ApiReplayProviderPort {
  /**
   * The effect id is the provider-side idempotency key. The payload is handed
   * over in-process only and is never persisted: reconciliation reads status
   * and never needs it, because it never initiates a replacement.
   */
  initiate(
    effectId: string,
    provider: string,
    payload?: unknown,
  ): Promise<{ reference: string }>;
  /** Authenticated status read; never initiates. */
  status(
    effectId: string,
    reference: string | null,
  ): Promise<ProviderEffectStatus>;
}

export interface ApiReplayHeadroomPort {
  /** Returns an opaque reservation handle, or null when no headroom exists. */
  reserve(
    tenantId: string,
    provider: string,
    intentId: string,
  ): Promise<string | null>;
}

export interface ApiReplayProfilePort {
  /** Is the exact operation admitted by the active signed release profile now? */
  isOperationEnabled(catalogueOperationId: string): Promise<boolean>;
}

@Injectable()
export class UnconfiguredApiReplayProvider implements ApiReplayProviderPort {
  initiate(): Promise<{ reference: string }> {
    return Promise.reject(
      new Error('No external-effect provider is configured'),
    );
  }
  status(): Promise<ProviderEffectStatus> {
    return Promise.resolve('UNKNOWN');
  }
}

@Injectable()
export class NoApiReplayHeadroom implements ApiReplayHeadroomPort {
  reserve(): Promise<string | null> {
    return Promise.resolve(null);
  }
}

@Injectable()
export class NoSignedReleaseProfile implements ApiReplayProfilePort {
  isOperationEnabled(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
