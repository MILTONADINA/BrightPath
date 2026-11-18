/**
 * BPB-API-REPLAY FR-006 / FR-007 / US-56.2 — sandbox-only email adapter bound
 * to API_REPLAY_PROVIDER_PORT (OWNER-PROVIDER-001: email is the only V1
 * external effect).
 *
 * It delegates to the email sender abstraction's sandbox transport: no live
 * key, no network and no new provider. The effect id is the provider-side
 * idempotency key, so a duplicate initiation of one effect can never create a
 * second message. status() is an authenticated read of the sandbox ledger and
 * NEVER initiates. A missing reference (lost response) is never guessed into a
 * confirmation: it stays UNKNOWN, so the effect stays INDETERMINATE.
 *
 * This adapter is reached only after the boundary's effect-time recheck. The
 * profile port stays NoSignedReleaseProfile (ADR-007 Proposed), so in every
 * deployed runtime the boundary denies a new effect before this code runs.
 */
import { Injectable } from '@nestjs/common';
import {
  EmailSandboxTransport,
  isSendableEmail,
} from '../../communication/email/email-sandbox-transport';
import {
  API_REPLAY_SANDBOX_EMAIL_PROVIDER,
  type ApiReplayProviderPort,
  type ProviderEffectStatus,
} from './api-replay-effect.ports';

/** Stable provider idempotency key for one reserved effect. */
export function apiReplayEmailIdempotencyKey(effectId: string): string {
  return `brightpath-email-effect-${effectId}`;
}

@Injectable()
export class ApiReplaySandboxEmailProvider implements ApiReplayProviderPort {
  constructor(private readonly transport: EmailSandboxTransport) {}

  initiate(
    effectId: string,
    provider: string,
    payload?: unknown,
  ): Promise<{ reference: string }> {
    if (provider !== API_REPLAY_SANDBOX_EMAIL_PROVIDER) {
      return Promise.reject(
        new Error('No external-effect provider is configured for this effect'),
      );
    }
    if (!isSendableEmail(payload)) {
      return Promise.reject(new Error('The email message is not sendable'));
    }
    return this.transport.send(payload, apiReplayEmailIdempotencyKey(effectId));
  }

  status(
    effectId: string,
    reference: string | null,
  ): Promise<ProviderEffectStatus> {
    return Promise.resolve(
      this.transport.status(apiReplayEmailIdempotencyKey(effectId), reference),
    );
  }
}
