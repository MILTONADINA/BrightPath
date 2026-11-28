import { Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { createHmac } from 'node:crypto';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  type CallbackSecrets,
  sha256Hex,
} from '../common/graph-lms-video-provider-policy-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_VIDEO_ACCOUNT_REF_PATTERN,
  LmsVideoWebhookEventDto,
} from './dto/lms-video-webhook.dto';

/**
 * Feature 72 FR-003 / US-72.3 - webhook primitives that need no Nest service:
 * the sandbox adapter signing scheme, the custody port (deny-by-default), the
 * per-account throttler and payload minimization. The evidence/hold writers
 * live in lms/video-participation/lms-video-callback-store.helper.ts.
 */

/** Exact raw-body cap for one callback (bytes). Also staged as the route parser limit. */
export const LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES = 16 * 1024;

/** Sandbox adapter headers (no real provider is selected; OWNER-PROVIDER-001 A). */
export const SANDBOX_SIGNATURE_HEADER = 'x-video-sandbox-signature';
export const SANDBOX_TIMESTAMP_HEADER = 'x-video-sandbox-timestamp';

/**
 * Sandbox adapter MAC: `v1=` + hex(HMAC-SHA256(secret, "<ts>." + rawBody)).
 * The signed payload includes the timestamp so a replayed body cannot be
 * re-dated. Comparison is owned by `authenticateCallback` (constant time).
 */
export function sandboxCallbackMac(
  secret: string,
  payload: Buffer,
  timestampSeconds: number,
): string {
  const mac = createHmac('sha256', secret);
  mac.update(`${timestampSeconds}.`, 'utf8');
  mac.update(payload);
  return `v1=${mac.digest('hex')}`;
}

/** Used only to spend the same MAC work when no account/secret resolves. */
const TIMING_PAD_SECRET = 'lms-video-webhook-timing-pad';
export function spendTimingPad(rawBody: Buffer | null, ts: number): void {
  sandboxCallbackMac(TIMING_PAD_SECRET, rawBody ?? Buffer.alloc(0), ts);
}

export function headerValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | null {
  const value = headers[name];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' && first.length > 0 && first.length <= 256
    ? first
    : null;
}

export function parseTimestampSeconds(raw: string | null): number | null {
  if (!raw || !/^\d{1,12}$/.test(raw)) return null;
  return Number(raw);
}

export function isWellFormedAccountRef(value: unknown): value is string {
  return typeof value === 'string' && LMS_VIDEO_ACCOUNT_REF_PATTERN.test(value);
}

/** The exact bytes received: the route parser stages `express.raw` (Buffer body). */
export function exactRawBody(req: {
  body?: unknown;
  rawBody?: unknown;
}): Buffer | null {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body;
  return null;
}

/** The single 401 body for every rejection (unknown account, bad signature, ...). */
export function callbackRejected(): DomainException {
  return new DomainException(
    ErrorCode.LMS_VIDEO_CALLBACK_REJECTED,
    'Callback rejected',
  );
}

// ------------------------------------------------ custody port (deny default)

/** One provider account as custody resolves it. Secrets never leave this object. */
export interface LmsVideoCallbackAccount {
  readonly tenantId: string;
  /** ADR-006 leaf school of the profile row that names this account. */
  readonly organizationId: string;
  readonly accountRef: string;
  /** False when the account or its webhook evidence is disabled or kill-switched. */
  readonly enabled: boolean;
  /** `previous` is non-null only during an approved rotation overlap. */
  readonly secrets: CallbackSecrets | null;
  /** Profile tolerance; absent means the 5-minute recommended default. */
  readonly toleranceMs?: number;
}

export interface LmsVideoCallbackAccountSource {
  resolve(accountRef: string): Promise<LmsVideoCallbackAccount | null>;
}

export const LMS_VIDEO_CALLBACK_ACCOUNTS = Symbol(
  'LMS_VIDEO_CALLBACK_ACCOUNTS',
);

/**
 * BPB-PROVIDER-CUSTODY (feature 73) is not built: there is no custodied
 * per-account webhook secret, so no account resolves and every callback is
 * rejected. Replace this binding only with the reviewed custody adapter.
 */
export class NoCustodyLmsVideoCallbackAccounts implements LmsVideoCallbackAccountSource {
  resolve(): Promise<LmsVideoCallbackAccount | null> {
    return Promise.resolve(null);
  }
}

// ------------------------------------------------------ roster port

/**
 * Whether a participant is a current member of the lesson audience.
 * Membership only labels the evidence (`correlation_state`); it never marks or
 * changes attendance (attendanceEffectOfParticipation() is always 'none').
 * Bound to the class-audience adapter in lms/video-participation.
 */
export interface LmsVideoLessonRosterSource {
  isCurrentParticipant(
    tenantId: string,
    organizationId: string,
    lessonId: string,
    participantUserId: string,
  ): Promise<boolean>;
}

export const LMS_VIDEO_LESSON_ROSTER = Symbol('LMS_VIDEO_LESSON_ROSTER');

export type EvidenceCorrelationState = 'accepted' | 'participant_not_in_roster';

// ------------------------------------------------- per-account rate limiting

/**
 * Per-account bucket on the shared throttler storage. The global
 * AppThrottlerGuard already meters this unauthenticated route per IP; this
 * guard adds a second key derived from the path account ref (hashed, so the
 * storage never holds the raw reference). Unknown refs share their own bucket
 * per value, so probing many refs is still bounded by the per-IP bucket.
 */
@Injectable()
export class LmsVideoCallbackAccountThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const params = (req.params ?? {}) as Record<string, unknown>;
    const ref = typeof params.accountRef === 'string' ? params.accountRef : '';
    return Promise.resolve(
      `lms-video-callback-account:${sha256Hex(ref).slice(0, 32)}`,
    );
  }
}

// ---------------------------------------------------- payload minimization

export interface MinimizedParticipationEvent {
  readonly providerEventId: string;
  readonly eventKind: 'join' | 'leave';
  readonly providerSessionRef: string;
  readonly lessonRef: string;
  readonly participantRef: string;
  readonly occurredAt: Date;
}

/** Parse and validate AFTER authentication; unknown fields are discarded. */
export function parseMinimizedEvent(
  rawBody: Buffer,
): MinimizedParticipationEvent | null {
  let json: unknown;
  try {
    json = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return null;
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const dto = plainToInstance(LmsVideoWebhookEventDto, json, {
    excludeExtraneousValues: false,
  });
  const errors = validateSync(dto, {
    whitelist: true,
    forbidUnknownValues: true,
  });
  if (errors.length > 0) return null;
  const occurredAt = new Date(dto.occurred_at);
  if (Number.isNaN(occurredAt.getTime())) return null;
  return {
    providerEventId: dto.event_id,
    eventKind: dto.event_type === 'participant.joined' ? 'join' : 'leave',
    providerSessionRef: dto.provider_session_ref,
    lessonRef: dto.lesson_ref,
    participantRef: dto.participant_ref,
    occurredAt,
  };
}
