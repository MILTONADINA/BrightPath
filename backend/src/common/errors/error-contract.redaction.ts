/**
 * BP-ERROR-CONTRACT-001 FR-003 / BP-BLUEPRINT-0388 - redaction before
 * serialization. A failure body never carries a stack trace, provider token,
 * private record identifier or internal exception text; typed details keep
 * only the keys the registry entry allowlists, as redacted primitives.
 */
import { randomUUID } from 'node:crypto';
import type { ErrorRegistryEntry } from './error-contract.registry';
import {
  redactClientSupportDetails,
  redactValidationIssues,
} from './error-contract-structured-details';
import {
  RunAnchoredPattern,
  charClass,
  wordBoundary,
} from '../run-anchored-pattern.helper';

export const REDACTED = '[redacted]';

const SECRET_PATTERNS: readonly RegExp[] = [
  // JWT / JWS (three base64url segments, header starts with eyJ)
  /eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]*/g,
  // Bearer credentials
  /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
  // Provider-style prefixed API keys (secret, publishable, restricted, webhook)
  /\b(?:sk|pk|rk|whsec)_[A-Za-z0-9_]{8,}\b/g,
  // UUIDs (private record identifiers)
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  // Long hex runs (hashes, HMACs, signed tokens)
  /\b[a-f0-9]{32,}\b/gi,
  // Long opaque base64-like runs mixing upper, lower and digits (secrets).
  // Paths ('/') and SCREAMING_SNAKE names never match.
  // These two run in linear time: as plain global patterns they rescan a
  // long run from every word boundary in it (SEC-F18 sibling, CWE-1333).
  new RunAnchoredPattern(
    /\b(?=[A-Za-z0-9+_-]*\d)(?=[A-Za-z0-9+_-]*[a-z])(?=[A-Za-z0-9+_-]*[A-Z])[A-Za-z0-9+_-]{32,}={0,2}/g,
    charClass(/[A-Za-z0-9+_-]/),
    wordBoundary,
  ),
  // E-mail addresses (existence signals)
  new RunAnchoredPattern(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    charClass(/[A-Za-z0-9._%+-]/),
    wordBoundary,
  ),
];

const STACK_LINE = /\n\s*at\s.+/g;
const MAX_MESSAGE_LENGTH = 300;

/** Redact a client-facing message. Never returns internal identifiers. */
export function redactSafeMessage(message: unknown): string {
  if (typeof message !== 'string') return '';
  let safe = message.replace(STACK_LINE, '');
  for (const pattern of SECRET_PATTERNS) safe = safe.replace(pattern, REDACTED);
  return safe.length > MAX_MESSAGE_LENGTH
    ? `${safe.slice(0, MAX_MESSAGE_LENGTH)}...`
    : safe;
}

function redactValue(value: unknown): unknown {
  if (typeof value === 'string') return redactSafeMessage(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value === null) return null;
  if (Array.isArray(value)) {
    return value
      .slice(0, 50)
      .filter((v) => typeof v === 'string' || typeof v === 'number')
      .map(redactValue);
  }
  return undefined;
}

/**
 * Caller-scoped values the server built for this caller from rows it already
 * authorized (the conflict evidence a client compares or echoes). They pass
 * verbatim, but only when the registry entry allowlists the key.
 */
const CALLER_SCOPED_DETAIL_KEYS: ReadonlySet<string> = new Set([
  'server_id',
  'server_updated_at',
  'server_record',
  // FR-021: the same record as the versioned conflict result names it, and the
  // retained conflict's own id, which the resolution route takes.
  'server_version',
  // Feature 57 FR-032: the stored conflict the caller may read and resolve.
  'conflict_id',
  // FR-009: the caller's own intent identity (catalogue operation, intent and
  // effect ids) an indeterminate outcome is reconciled by (apiReplayIndeterminate).
  'reconciliation_identity',
  // The caller's own roster learner a grade refusal names (GRADE.VERSION.
  // STALE_BASE, GRADE.SUBMISSION.INCOMPLETE): the portal labels it from the
  // cohort it already loaded (use-grade-submission.ts).
  'learner_id',
]);

/**
 * The only refusals that keep a school id (feature 30 FR-027): the caller's own
 * acting school, server-resolved, which the "invite and name an approver" prompt
 * is raised for, under the one key that screen reads (features 47, 48, 49). The
 * id passes only when it is exactly a uuid; no other code, and no other key, ever
 * carries one.
 */
const INVITE_PROMPT_SCHOOL_KEY: ReadonlyMap<string, string> = new Map([
  ['ALUMNI.POLICY.NAMED_APPROVER_REQUIRED', 'organizationId'],
  ['ALUMNI.POLICY.SELF_APPROVAL', 'organizationId'],
  ['ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED', 'school_id'],
  ['ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED', 'school_id'],
]);
const SCHOOL_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Keep only the allowlisted detail keys of [entry]. Unregistered codes keep
 * nothing (fail closed). A server-issued tombstone_token (64 hex) the client
 * must echo passes only when allowlisted and exactly shaped.
 */
export function redactDetails(
  details: Record<string, unknown> | null | undefined,
  entry: ErrorRegistryEntry | null,
): Record<string, unknown> | null {
  if (!details || !entry || entry.details.length === 0) return null;
  const out: Record<string, unknown> = {};
  for (const key of entry.details) {
    if (!(key in details)) continue;
    const raw = details[key];
    if (key === 'fields' && entry.code.startsWith('VALIDATION.')) {
      const safe = redactValidationIssues(raw, redactSafeMessage);
      if (safe !== undefined) out[key] = safe;
      continue;
    }
    if (key === 'safe_details') {
      const safe = redactClientSupportDetails(
        entry.code,
        raw,
        redactSafeMessage,
      );
      if (safe !== undefined) out[key] = safe;
      continue;
    }
    if (
      CALLER_SCOPED_DETAIL_KEYS.has(key) ||
      (INVITE_PROMPT_SCHOOL_KEY.get(entry.code) === key &&
        typeof raw === 'string' &&
        SCHOOL_ID.test(raw))
    ) {
      out[key] = raw;
      continue;
    }
    if (key === 'tombstone_token') {
      if (typeof raw === 'string' && /^[a-f0-9]{64}$/i.test(raw)) {
        out[key] = raw;
      }
      continue;
    }
    const safe = redactValue(raw);
    if (safe !== undefined) out[key] = safe;
  }
  return Object.keys(out).length > 0 ? out : null;
}

const CORRELATION_ID = /^[A-Za-z0-9-]{8,64}$/;

/**
 * The correlation id support can look up: the request id set by the logging
 * interceptor, a well-formed inbound X-Request-Id, or a fresh one (guards run
 * before interceptors, so a 401 may not have one yet).
 */
export function correlationIdFor(
  requestId: unknown,
  headerValue: unknown,
): string {
  if (typeof requestId === 'string' && CORRELATION_ID.test(requestId)) {
    return requestId;
  }
  if (typeof headerValue === 'string' && CORRELATION_ID.test(headerValue)) {
    return headerValue;
  }
  return randomUUID();
}
