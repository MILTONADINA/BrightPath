/**
 * GDPR consent purposes + current document versions.
 *
 * `version` is the authoritative version a user must accept. Bump it whenever
 * the corresponding legal document materially changes — the privacy settings
 * page compares a user's last-accepted version against this value to show an
 * "update required" prompt, and signup always records the current version.
 *
 * The backend is the source of truth for the policy text itself; these
 * constants only track the version string the client records consent against.
 */

export type ConsentPurpose = "privacy_policy" | "terms_of_service";

export interface ConsentDefinition {
  /** Machine key persisted to user_consents.purpose */
  purpose: ConsentPurpose;
  /** Human-readable label shown in the UI */
  label: string;
  /** Short description of what the user is agreeing to */
  description: string;
  /** Current document version persisted to user_consents.version */
  version: string;
  /** In-app route to the full document */
  href: string;
  /** Whether acceptance is mandatory to create / keep an account */
  required: boolean;
}

/**
 * Use an ISO date as the version so it is human-meaningful and monotonic.
 * Update both the value AND the underlying document together.
 */
export const CONSENT_DEFINITIONS: readonly ConsentDefinition[] = [
  {
    purpose: "privacy_policy",
    label: "Privacy Policy",
    description:
      "How we collect, use, store, and protect your personal data across the BrightPath platform.",
    version: "2026-05-29",
    href: "/privacy",
    required: true,
  },
  {
    purpose: "terms_of_service",
    label: "Terms of Service",
    description:
      "The agreement governing your use of BrightPath, including your rights and responsibilities.",
    version: "2026-05-29",
    href: "/terms",
    required: true,
  },
] as const;

/** Purposes that must be accepted to complete signup. */
export const REQUIRED_CONSENT_PURPOSES: readonly ConsentPurpose[] =
  CONSENT_DEFINITIONS.filter((c) => c.required).map((c) => c.purpose);

export function getConsentDefinition(
  purpose: ConsentPurpose
): ConsentDefinition | undefined {
  return CONSENT_DEFINITIONS.find((c) => c.purpose === purpose);
}
