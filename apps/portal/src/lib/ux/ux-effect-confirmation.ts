/**
 * Feature 40 FR-008 / FR-010: high-impact confirmation and unknown-outcome
 * contracts on the portal side (pure; no React, no aliases).
 *
 * The backend owns the binding: a read-only preview projection returns
 * `effect_digest` (SHA-256 over the canonical subject, minor-unit amount with
 * ISO 4217 currency, effect kind and resource version). The portal shows the
 * fields of THAT projection and sends the digest back verbatim as
 * `confirmed_effect_digest`; the service recomputes it after a fresh
 * authorization check and answers 409 UX.CONFIRMATION.STALE on mismatch. The
 * portal never computes, edits or caches authority, and a local biometric or
 * a modal label is never a substitute.
 */
import type { UxErrorEnvelope } from './ux-contracts';

export const UX_CONFIRMATION_STALE = 'UX.CONFIRMATION.STALE';
export const UX_RECONCILE_REQUIRED = 'UX.OUTCOME.RECONCILE_REQUIRED';

export interface UxEffectPreview {
  subject_id: string;
  /** Display name of the subject, from the server projection. */
  subject_label: string;
  /** Integer minor units as a string (Decimal-safe); null when no money moves. */
  amount_minor: string | null;
  /** ISO 4217 code; required whenever amount_minor is set. */
  currency: string | null;
  effect_kind: string;
  /** Plain-language consequence from the server, e.g. "Record payment". */
  effect_label: string;
  resource_version: string;
  effect_digest: string;
  /** Exact literal the user must type for a destructive effect, if any. */
  destructive_literal?: string | null;
}

export interface UxConfirmedCommitBody {
  intent_id: string;
  confirmed_effect_digest: string;
}

/** Whether a preview is complete enough to show and confirm. */
export function isConfirmablePreview(p: UxEffectPreview | null | undefined): p is UxEffectPreview {
  if (!p) return false;
  if (!p.subject_id || !p.subject_label || !p.effect_label || !p.effect_digest || !p.resource_version) return false;
  if (p.amount_minor !== null) {
    if (!/^-?\d+$/.test(p.amount_minor)) return false;
    if (!p.currency || !/^[A-Z]{3}$/.test(p.currency)) return false;
  }
  return true;
}

/**
 * Format integer minor units without floating point. Fraction digits come
 * from Intl for the currency; the amount and currency always come from the
 * record, never from a literal in copy.
 */
export function formatMinorAmount(amountMinor: string, currency: string, locale = 'en'): string {
  const nf = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const digits = nf.resolvedOptions().maximumFractionDigits ?? 2;
  const negative = amountMinor.startsWith('-');
  const raw = (negative ? amountMinor.slice(1) : amountMinor).replace(/^0+(?=\d)/, '');
  const padded = raw.padStart(digits + 1, '0');
  const whole = digits > 0 ? padded.slice(0, -digits) : padded;
  const fraction = digits > 0 ? padded.slice(-digits) : '';
  const parts = nf.formatToParts(0);
  const groupSep = new Intl.NumberFormat(locale).formatToParts(1000).find((x) => x.type === 'group')?.value ?? ',';
  const decimalSep = parts.find((x) => x.type === 'decimal')?.value ?? '.';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, groupSep);
  const number = fraction ? `${grouped}${decimalSep}${fraction}` : grouped;
  const symbol = parts.find((x) => x.type === 'currency')?.value ?? currency;
  return `${negative ? '-' : ''}${symbol} ${number}`;
}

/** The consequence sentence shown in the dialog and bound by the digest. */
export function effectSummary(p: UxEffectPreview, locale = 'en'): string {
  const amount = p.amount_minor !== null && p.currency ? ` of ${formatMinorAmount(p.amount_minor, p.currency, locale)}` : '';
  return `${p.effect_label}${amount} for ${p.subject_label}`;
}

/** Exact-literal destructive check: case-sensitive, no trimming. */
export function exactLiteralMatches(typed: string, literal: string | null | undefined): boolean {
  if (!literal) return true;
  return typed === literal;
}

export function buildConfirmedCommit(p: UxEffectPreview, intentId: string): UxConfirmedCommitBody {
  return { intent_id: intentId, confirmed_effect_digest: p.effect_digest };
}

/** A new intent per confirmed digest; the same intent while that digest is retried. */
export function nextIntentId(
  previous: { digest: string; intentId: string } | null,
  digest: string,
  mint: () => string,
): { digest: string; intentId: string } {
  if (previous && previous.digest === digest) return previous;
  return { digest, intentId: mint() };
}

/** Read the canonical `{ error: {...} }` envelope (or a bare one) from a transport error. */
export function toUxErrorEnvelope(error: unknown): UxErrorEnvelope | null {
  if (typeof error !== 'object' || error === null) return null;
  const response = (error as { response?: { data?: unknown } }).response;
  const data = response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const inner = (data as { error?: unknown }).error;
  const env = (typeof inner === 'object' && inner !== null ? inner : data) as Record<string, unknown>;
  if (typeof env.code !== 'string') return null;
  const fields = Array.isArray(env.fields)
    ? (env.fields as unknown[]).filter(
        (f): f is { path: string; code: string } =>
          typeof f === 'object' && f !== null && typeof (f as { path?: unknown }).path === 'string' && typeof (f as { code?: unknown }).code === 'string',
      )
    : undefined;
  return {
    code: env.code,
    message: typeof env.message === 'string' ? env.message : undefined,
    user_key: typeof env.user_key === 'string' ? env.user_key : undefined,
    next_action: typeof env.next_action === 'string' ? env.next_action : undefined,
    reference: typeof env.reference === 'string' ? env.reference : undefined,
    fields,
  };
}

/** A mutation sent but not answered: the effect may or may not have happened. */
export function isAmbiguousTransportFailure(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const e = error as { response?: unknown; request?: unknown; code?: unknown };
  if (e.response) return false;
  return Boolean(e.request) || e.code === 'ECONNABORTED' || e.code === 'ERR_NETWORK' || e.code === 'ETIMEDOUT';
}

export type UxCommitOutcome =
  | { kind: 'COMMITTED' }
  | { kind: 'STALE'; envelope: UxErrorEnvelope }
  | { kind: 'UNKNOWN_OUTCOME'; reference: string | null }
  | { kind: 'FIELD_ERRORS'; envelope: UxErrorEnvelope }
  | { kind: 'FAILED'; envelope: UxErrorEnvelope | null };

/** Classify by registered code, never by HTTP status (cross-spec convention). */
export function classifyCommitError(error: unknown, intentId: string): UxCommitOutcome {
  const env = toUxErrorEnvelope(error);
  if (env?.code === UX_CONFIRMATION_STALE) return { kind: 'STALE', envelope: env };
  if (env?.code === UX_RECONCILE_REQUIRED || env?.next_action === 'CHECK_STATUS') {
    return { kind: 'UNKNOWN_OUTCOME', reference: env.reference ?? intentId };
  }
  // No registered code (a timeout, a dropped connection, a gateway page): the
  // client cannot know whether the effect happened, so it must reconcile.
  if (!env) return { kind: 'UNKNOWN_OUTCOME', reference: intentId };
  if (env && (env.fields?.length ?? 0) > 0) return { kind: 'FIELD_ERRORS', envelope: env };
  return { kind: 'FAILED', envelope: env };
}

/** Result of a reconciliation ("check status") by the original reference. */
export type UxReconcileResult = 'CONFIRMED' | 'NOT_APPLIED' | 'STILL_UNKNOWN';
