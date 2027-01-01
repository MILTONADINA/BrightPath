/**
 * Feature 11 (BPA-COUNTRY-PROFILES) portal wire types.
 *
 * These mirror the API Requirements table of features/feature-11-country-profiles.md.
 * They are a hand-held projection until the generated @brightpath/shared
 * contract carries the country-profile DTOs; the backend stays authoritative.
 *
 * `ENABLED` is deliberately NOT a catalogue status (Key Entities,
 * CountryProfileVersion): activation belongs to the signed release profile
 * (ADR-007), so the portal never renders a profile as enabled.
 */

export const COUNTRY_PROFILE_STATUSES = ['PROPOSAL', 'EVIDENCED', 'RETIRED'] as const;
export type CountryProfileStatus = (typeof COUNTRY_PROFILE_STATUSES)[number];

export type TextDirection = 'ltr' | 'rtl';

export interface PhoneRuleSet {
  /** Example rendered from the profile, e.g. used in hint and error copy. */
  example?: string | null;
  /** Plain-language description of what is accepted. */
  description?: string | null;
  accepts_international?: boolean | null;
  accepts_local?: boolean | null;
}

export interface AddressStructuredPart {
  key: string;
  label: string;
}

export interface AddressRuleSet {
  description?: string | null;
  max_lines?: number | null;
  /** Optional structured parts the profile offers; never required by the portal. */
  structured_parts?: AddressStructuredPart[] | null;
}

export interface NameRuleSet {
  description?: string | null;
  max_length?: number | null;
  scripts?: string[] | null;
}

export interface LabelSetDefinition {
  label_set: string;
  values: string[];
  purpose_ref: string | null;
}

export interface CountryProfileSummary {
  country_code: string;
  version: string;
  name: string;
  status: string;
}

export interface CountryProfileVersion extends CountryProfileSummary {
  locales?: string[] | null;
  scripts?: string[] | null;
  direction?: TextDirection | null;
  timezone_policy?: string | null;
  calendar_policy?: string | null;
  currencies?: string[] | null;
  phone_rules?: PhoneRuleSet | null;
  address_rules?: AddressRuleSet | null;
  name_rules?: NameRuleSet | null;
  label_sets?: LabelSetDefinition[] | null;
  /** Plain statement of what is and is not supported, from the profile. */
  supported_scope?: string | null;
}

export interface TenantCountryProfileSelection {
  /** Null when the tenant/school has not selected a profile yet. */
  profile: CountryProfileVersion | null;
  /** Concurrency token sent back as base_version; a stale one answers 409. */
  selection_version?: string | null;
  effective_at?: string | null;
  selected_by?: string | null;
  /** Current tenant localization values (PATCH /settings/tenants owns writes). */
  timezone?: string | null;
  currency?: string | null;
}

export interface CountryProfilePage {
  data: CountryProfileSummary[];
  meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
}

export type ContactKind = 'phone' | 'address';

export interface ValidateContactResult {
  valid: boolean;
  canonical?: string | null;
  display?: string | null;
  reasons: string[];
}

export interface ValidateNameResult {
  valid: boolean;
  preserved: true;
  reasons: string[];
}

/** One mutation intent: the same id is resent on retry (never regenerated). */
export interface MutationIntent {
  intentId: string;
}

export type ApiFailureKind =
  | 'offline'
  | 'unauthenticated'
  | 'denied'
  | 'not_found'
  | 'conflict'
  | 'invalid'
  | 'paused'
  | 'rate_limited'
  | 'step_up'
  | 'unknown';
