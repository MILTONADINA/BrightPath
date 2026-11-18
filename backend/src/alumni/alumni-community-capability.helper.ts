/**
 * BP-COMMUNITY-CAPABILITY-001 at the alumni boundary (feature 41 FR-012,
 * US-41.7; BLUEPRINT.md 12.9).
 *
 * Applies the pure community-capability policy
 * (`common/ux-journeys/community-capability.policy.ts`) to the existing alumni
 * create / update / convert / list / detail / contribution paths:
 *
 * - Graduation (student -> alumni conversion) and guardian status never
 *   auto-create a directory, subscription or group membership: a new alumni row
 *   is written with `is_contactable = false`, and a caller asserting
 *   `is_contactable = true` is refused because a staff flag is not the
 *   person's consent.
 * - A contribution is never publicly recognised by default: the DB default
 *   `public_acknowledgment = true` is overridden to `false`, and an explicit
 *   `true` is refused (recognition needs its own consent).
 * - No phone-like field is projected from an alumni search/list/detail read.
 * - Any string audience ("all_parents", "whole_school", ...) is refused;
 *   audiences are explicit person lists filtered by current consent.
 * - Directory, fundraising, mentoring, recognition and publication each need a
 *   separate current consent + lawful basis + resource authority. The consents
 *   are re-read on every request, so a withdrawal denies at the next request.
 *
 * No community consent store exists yet (neither feature 41 nor BLUEPRINT.md
 * 12.9 names one; `parental_consents` is a different, guardian-for-minor
 * record). Until one is specified, `NO_COMMUNITY_CONSENT_SOURCE` answers "no
 * consent" for everyone, so every consent-gated purpose is DENIED BY DEFAULT.
 *
 * This file performs no Prisma query of its own; every caller keeps its
 * existing tenant + leaf-school predicates.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CommunityConsent,
  CommunityPersonFacts,
  CommunityPurpose,
  CommunityRefusal,
  evaluateParticipation,
  redactContactRow,
  resolveAudience,
} from '../common/ux-journeys/community-capability.policy';

/** Registered error code for each community refusal (FR-012). */
export const COMMUNITY_REFUSAL_ERROR_CODES: Readonly<
  Record<CommunityRefusal, ErrorCode>
> = {
  no_current_consent: ErrorCode.COMMUNITY_CONSENT_REQUIRED,
  no_lawful_basis: ErrorCode.COMMUNITY_LAWFUL_BASIS_REQUIRED,
  no_resource_authority: ErrorCode.COMMUNITY_RESOURCE_AUTHORITY_REQUIRED,
  implicit_audience: ErrorCode.COMMUNITY_IMPLICIT_AUDIENCE,
};

/** Read-side port for the (not yet specified) community consent store. */
export interface CommunityConsentSource {
  /**
   * Current and historical consents for these persons, scoped by the caller's
   * tenant and leaf school. Must be re-read per request (no caching) so a
   * withdrawal takes effect at the next boundary.
   */
  consentsFor(
    tenantId: string,
    organizationId: string | null,
    personIds: readonly string[],
  ): Promise<CommunityConsent[]>;
}

/** Deny-by-default source: there is no community consent store yet. */
export const NO_COMMUNITY_CONSENT_SOURCE: CommunityConsentSource = {
  consentsFor: async () => [],
};

export function communityRefusal(
  refusal: CommunityRefusal,
  purpose: CommunityPurpose | 'audience',
): DomainException {
  return new DomainException(
    COMMUNITY_REFUSAL_ERROR_CODES[refusal],
    refusal === 'implicit_audience'
      ? 'An implicit community audience cannot be addressed'
      : 'No current consent, lawful basis and resource authority for this community purpose',
    { refusal, purpose },
  );
}

/**
 * FR-012: one person, one purpose. Status facts (graduated, guardianOf,
 * community family membership) are accepted only to prove they are ignored.
 */
export async function assertCommunityPurposeAllowed(
  source: CommunityConsentSource,
  input: {
    tenantId: string;
    organizationId: string | null;
    person: CommunityPersonFacts;
    purpose: CommunityPurpose;
    hasResourceAuthority: boolean;
    nowMs: number;
  },
): Promise<void> {
  const consents = await source.consentsFor(
    input.tenantId,
    input.organizationId,
    [input.person.personId],
  );
  const verdict = evaluateParticipation(
    input.person,
    input.purpose,
    consents,
    input.hasResourceAuthority,
    input.nowMs,
  );
  if (!verdict.allowed) throw communityRefusal(verdict.refusal, input.purpose);
}

/**
 * FR-012: build an audience. A string audience is always refused; an explicit
 * list keeps only persons with current consent for the purpose.
 */
export async function resolveCommunityAudience(
  source: CommunityConsentSource,
  input: {
    tenantId: string;
    organizationId: string | null;
    requested: string | readonly CommunityPersonFacts[];
    purpose: CommunityPurpose;
    hasResourceAuthority: boolean;
    nowMs: number;
  },
): Promise<string[]> {
  if (typeof input.requested === 'string') {
    throw communityRefusal('implicit_audience', 'audience');
  }
  const consents = await source.consentsFor(
    input.tenantId,
    input.organizationId,
    input.requested.map((p) => p.personId),
  );
  const result = resolveAudience(
    input.requested,
    input.purpose,
    consents,
    input.hasResourceAuthority,
    input.nowMs,
  );
  if (result.refusal) throw communityRefusal(result.refusal, 'audience');
  return result.personIds;
}

type ContactableData = { is_contactable?: unknown };

/**
 * Create path (manual create and graduation conversion): never enrol by
 * default. An explicit `is_contactable: true` is refused because no consent
 * store exists; anything else is written as `false`.
 */
export function withoutImplicitAlumniEnrolment<T extends ContactableData>(
  data: T,
): T & { is_contactable: false } {
  if (data.is_contactable === true) {
    throw communityRefusal('no_current_consent', 'directory');
  }
  return { ...data, is_contactable: false };
}

/**
 * Update path: refuse turning contactability on without consent; leave an
 * absent field untouched, and allow withdrawing (`false`) at any time.
 */
export function assertNoImplicitAlumniEnrolmentUpdate(
  data: ContactableData,
): void {
  const value = data.is_contactable;
  const turnsOn =
    value === true ||
    (typeof value === 'object' &&
      value !== null &&
      (value as { set?: unknown }).set === true);
  if (turnsOn) throw communityRefusal('no_current_consent', 'directory');
}

type RecognitionData = { public_acknowledgment?: unknown };

/**
 * Contribution path: recognition/publication needs its own consent. Feature 44
 * retired the legacy `public_acknowledgment` column (it defaulted to `true`),
 * so no recognition is ever written here: an explicit `true` is refused and
 * any supplied flag is stripped before the row is created.
 */
export function withoutImplicitRecognition<T extends object>(
  data: T,
): Omit<T, 'public_acknowledgment'> {
  const { public_acknowledgment, ...rest } = data as T & RecognitionData;
  if (public_acknowledgment === true) {
    throw communityRefusal('no_current_consent', 'recognition');
  }
  return rest as Omit<T, 'public_acknowledgment'>;
}

/** Read path: strip every phone-like field from one alumni row. */
export function redactAlumniContact<T extends object>(row: T): Partial<T> {
  return redactContactRow(row as Record<string, unknown>) as Partial<T>;
}

/**
 * Read path: strip phone-like fields from every row of a page. The row `id`
 * is never phone-like, so it survives and the disclosure step can key on it.
 */
export function redactAlumniContactPage<T extends { id: string }>(
  rows: readonly T[],
): Array<Partial<T> & Pick<T, 'id'>> {
  return rows.map((row) => ({ ...redactAlumniContact(row), id: row.id }));
}
