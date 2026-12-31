/**
 * BPA-LOCALE-POLICY D2: pure policy rules (non-activating).
 *
 * Verdict functions for feature 24: subject-code normalisation, institution
 * type and schema-variant admission (FR-009), level-structure shape and
 * supersede rules (FR-012), erasure-case completion (FR-014), rights-intake
 * logical digest (FR-015) and the safeguarding cross-domain prohibition (FR-016).
 *
 * No I/O: no Prisma, no Nest, no clock, no network. It enables no route,
 * operation or job and grants no authority. It carries no legal value: no
 * deadline, retention period or breach clock is defined here (FR-010); those
 * come only from the counsel-approved jurisdiction matrix.
 *
 * Spec: features/feature-24-locale-policy.md. Refusal codes are working labels;
 * the registered names live in backend/src/common/errors/error-codes.ts.
 */
import { createHash } from 'node:crypto';

export type LocalePolicyRefusal =
  | 'INSTITUTION_TYPE_MISMATCH'
  | 'VARIANT_UNAVAILABLE'
  | 'LEVELS_EMPTY'
  | 'LEVEL_CODE_DUPLICATE'
  | 'LEVEL_ORDINAL_DUPLICATE'
  | 'EFFECTIVE_DATE_INVALID'
  | 'EFFECTIVE_DATE_NOT_AFTER_CURRENT'
  | 'STALE_BASE_VERSION'
  | 'STRUCTURE_EXISTS'
  | 'VERSION_NOT_CURRENT'
  | 'SUBJECT_DUPLICATE'
  | 'SUBJECT_ARCHIVED'
  | 'SUBJECT_CODE_TAKEN'
  | 'FUTURE_EFFECTIVE_DATE'
  | 'CODE_INVALID'
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'INTENT_IN_FLIGHT'
  | 'JURISDICTION_NOT_CONFIGURED'
  | 'ERASURE_ITEM_NOT_RETRYABLE'
  | 'ERASURE_EXCEPTION_GROUND_REQUIRED'
  | 'ERASURE_SAME_ACTOR'
  | 'ERASURE_PLAN_NOT_APPROVED'
  | 'CASE_NOT_READY'
  | 'SAFEGUARDING_CROSS_DOMAIN';

export type Verdict<T> =
  { ok: true; value: T } | { ok: false; refusal: LocalePolicyRefusal };

export const ok = <T>(value: T): Verdict<T> => ({ ok: true, value });
export const refuse = <T = never>(
  refusal: LocalePolicyRefusal,
): Verdict<T> => ({
  ok: false,
  refusal,
});

// ------------------------------------------------------------ normalisation

/**
 * Code and name normalisation for duplicate detection (Edge Cases: case and
 * surrounding whitespace). NFC first so composed and decomposed forms of the
 * same non-Latin text compare equal; internal whitespace runs collapse to one.
 */
export function normaliseLabel(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

const CODE_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,49}$/u;

export function normaliseSubjectCode(raw: string): Verdict<string> {
  const trimmed = raw.normalize('NFC').trim();
  if (!CODE_PATTERN.test(trimmed)) return refuse('CODE_INVALID');
  return ok(normaliseLabel(trimmed));
}

// -------------------------------------------------- variants and institution

export type VariantKind = 'curriculum' | 'calendar' | 'accreditor';

export interface SchemaVariant {
  id: string;
  kind: VariantKind;
  institution_types: string[];
  /** Null until an owner/counsel decision admits the variant. */
  admitted_by_decision: string | null;
  status: 'admitted' | 'unavailable';
}

/**
 * FR-009: a variant applies only when it was explicitly admitted and lists the
 * school's own institution type. A named fixture (CBC, KCSE, WAEC, a term
 * calendar) is never a default and never configures another institution type.
 */
export function admitVariantForInstitution(
  variant: SchemaVariant | null,
  institutionType: string,
): Verdict<SchemaVariant> {
  if (
    !variant ||
    variant.status !== 'admitted' ||
    !variant.admitted_by_decision
  ) {
    return refuse('VARIANT_UNAVAILABLE');
  }
  if (!variant.institution_types.includes(institutionType)) {
    return refuse('INSTITUTION_TYPE_MISMATCH');
  }
  return ok(variant);
}

// ------------------------------------------------------------ level structures

export interface LevelInput {
  code: string;
  name: string;
  ordinal: number;
}

export function validateLevels(levels: LevelInput[]): Verdict<LevelInput[]> {
  if (levels.length === 0) return refuse('LEVELS_EMPTY');
  const codes = new Set<string>();
  const ordinals = new Set<number>();
  for (const level of levels) {
    const code = normaliseLabel(level.code);
    if (codes.has(code)) return refuse('LEVEL_CODE_DUPLICATE');
    if (ordinals.has(level.ordinal)) return refuse('LEVEL_ORDINAL_DUPLICATE');
    codes.add(code);
    ordinals.add(level.ordinal);
  }
  return ok(
    levels.map((l) => ({ ...l, code: l.code.normalize('NFC').trim() })),
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Calendar date in the school's own calendar, as an ISO date string. */
export function parseEffectiveDate(value: string): Verdict<string> {
  if (!ISO_DATE.test(value)) return refuse('EFFECTIVE_DATE_INVALID');
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    return refuse('EFFECTIVE_DATE_INVALID');
  }
  return ok(value);
}

export interface CurrentVersion {
  id: string;
  version_no: number;
  status: string;
  effective_from: string;
}

/**
 * Supersede is a compare-and-set on the current version: the caller names the
 * version it reviewed, it must still be current, and the new version must start
 * strictly after the current one so history keeps the label in force then.
 */
export function checkSupersede(
  current: CurrentVersion,
  baseVersionNo: number,
  effectiveFrom: string,
): Verdict<{ nextVersionNo: number }> {
  if (current.status !== 'current') return refuse('VERSION_NOT_CURRENT');
  if (current.version_no !== baseVersionNo) return refuse('STALE_BASE_VERSION');
  if (effectiveFrom <= current.effective_from) {
    return refuse('EFFECTIVE_DATE_NOT_AFTER_CURRENT');
  }
  return ok({ nextVersionNo: current.version_no + 1 });
}

/** The version in force on a date: latest effective_from on or before it. */
export function versionInForce<T extends { effective_from: string }>(
  versions: T[],
  onDate: string,
): T | null {
  let best: T | null = null;
  for (const v of versions) {
    if (
      v.effective_from <= onDate &&
      (!best || v.effective_from > best.effective_from)
    ) {
      best = v;
    }
  }
  return best;
}

// ------------------------------------------------------------------ erasure

export const ERASURE_COPY_KINDS = [
  'primary',
  'search',
  'cache',
  'device',
  'provider',
  'backup',
  'tombstone',
] as const;
export type ErasureCopyKind = (typeof ERASURE_COPY_KINDS)[number];

export const ERASURE_ITEM_STATES = [
  'pending',
  'completed',
  'failed',
  'lawfully_excepted',
] as const;
export type ErasureItemState = (typeof ERASURE_ITEM_STATES)[number];

const TERMINAL: ReadonlySet<ErasureItemState> = new Set([
  'completed',
  'lawfully_excepted',
]);

/**
 * SC-004: a case completes only when every inventory item is terminal; a
 * lawful exception must cite its ground. An empty inventory is not complete.
 */
export function caseMayComplete(
  items: Array<{ state: ErasureItemState; exception_ground: string | null }>,
): boolean {
  if (items.length === 0) return false;
  return items.every(
    (i) =>
      TERMINAL.has(i.state) &&
      (i.state !== 'lawfully_excepted' ||
        (i.exception_ground ?? '').trim().length > 0),
  );
}

/** Completed or excepted items are never repeated on a retry. */
export function itemNeedsExecution(state: ErasureItemState): boolean {
  return state === 'pending' || state === 'failed';
}

/** BP-RIGHTS-ERASE: approve and execute are distinct actors. */
export function checkDistinctActors(
  approvedBy: string,
  executorId: string,
): Verdict<true> {
  return approvedBy === executorId ? refuse('ERASURE_SAME_ACTOR') : ok(true);
}

// ------------------------------------------------------------- rights intake

/**
 * FR-015: one logical identity per request, independent of who submitted it,
 * so a duplicate, an impostor and the real subject reconcile into one case.
 */
export function logicalRequestDigest(input: {
  tenantId: string;
  organizationId: string;
  rightKind: string;
  subjectIdentifier: string;
}): string {
  const payload = JSON.stringify([
    input.tenantId,
    input.organizationId,
    input.rightKind,
    normaliseLabel(input.subjectIdentifier),
  ]);
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

// --------------------------------------------------------------- safeguarding

export const SAFEGUARDING_DOMAINS = [
  'transport_location',
  'counselling',
  'conduct',
  'health',
  'boarding',
] as const;
export type SafeguardingDomain = (typeof SAFEGUARDING_DOMAINS)[number];

/**
 * FR-016: a read or derivation may touch exactly one safeguarding domain. Any
 * request naming two or more domains is a cross-domain combination and is
 * refused; there is no combined label, inference or automatic external report.
 */
export function checkSingleDomain(
  domains: readonly string[],
): Verdict<SafeguardingDomain> {
  const unique = Array.from(new Set(domains));
  if (unique.length !== 1) return refuse('SAFEGUARDING_CROSS_DOMAIN');
  const [only] = unique;
  if (!(SAFEGUARDING_DOMAINS as readonly string[]).includes(only)) {
    return refuse('SAFEGUARDING_CROSS_DOMAIN');
  }
  return ok(only as SafeguardingDomain);
}
