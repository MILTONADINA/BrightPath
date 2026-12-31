/**
 * Feature 11 — country-profile capabilities (Data Ownership & Isolation,
 * "Authority"; FR-005, FR-010).
 *
 * The capability, not a role label, is the authority (CTO default 21, P5-44):
 * select and label sets are named school capabilities
 * (school-capability.catalogue.ts) given by the school's administrator; the
 * platform catalogue is a platform duty on the signed operator roster with a
 * live platform_operator grant (authority-sources.capabilities.ts).
 *
 * FR-005: authority never reads a configured label value (gender, religion,
 * disability, family relationship): labels can never become an authorization
 * or adverse-decision proxy.
 */

export const COUNTRY_PROFILE_CAPABILITIES = Object.freeze({
  /** Select the exact profile version a school uses (PUT /settings/country-profile). */
  SELECT: 'settings.country_profile.select',
  /** Configure a purpose-bound label set (PUT /settings/locale/labels). */
  LABELS_MANAGE: 'settings.labels.manage',
  /**
   * Publish/retire a platform catalogue version (PUT /platform/country-profiles/:code)
   * and see non-EVIDENCED catalogue rows. Platform operator only.
   */
  CATALOGUE_PUBLISH: 'platform.country_profile.publish',
} as const);

export type CountryProfileCapability =
  (typeof COUNTRY_PROFILE_CAPABILITIES)[keyof typeof COUNTRY_PROFILE_CAPABILITIES];

const KNOWN_CAPABILITIES: ReadonlySet<string> = new Set(
  Object.values(COUNTRY_PROFILE_CAPABILITIES),
);

export function isCountryProfileCapability(
  value: unknown,
): value is CountryProfileCapability {
  return typeof value === 'string' && KNOWN_CAPABILITIES.has(value);
}
