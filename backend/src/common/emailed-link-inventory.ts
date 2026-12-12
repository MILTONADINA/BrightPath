/**
 * INV-SEC-185 (security start-now item 30): every place backend/src builds a
 * URL that goes into an email, SMS, push or in-app message, with its class.
 *
 * - CEREMONY_LINK: the token is issued by the ceremony-link store
 *   (auth/web-ceremonies/ceremony-link.store.ts): single use (consumed_at),
 *   expires_at, digest-only at rest, bound to one user.
 * - INVITATION: the token is issued by an invitation token helper (keyed HMAC
 *   digest at rest, fixed expiry, claimed once, bound to the invited contact).
 * - NO_SECRET: a plain page link with no token or identifier that grants access.
 * - FINDING: a link that carries, or is a slot for, a long-lived or reusable
 *   secret. Reported, never silently fixed; the set is frozen by the spec.
 *
 * Shrink-only: `scripts/check-emailed-link-inventory.mjs` fails on an unlisted
 * or stale site and on a new FINDING. `emailed-link-inventory.spec.ts` executes
 * the classified builders and inspects their delivered URLs and messages.
 */
export type EmailedLinkClass =
  'CEREMONY_LINK' | 'INVITATION' | 'NO_SECRET' | 'FINDING';

export interface EmailedLinkEntry {
  /** Path relative to backend/src. */
  readonly file: string;
  /** The URL expression exactly as the scanner reads it. */
  readonly site: string;
  readonly class: EmailedLinkClass;
  readonly reason: string;
}

export const EMAILED_LINK_INVENTORY: readonly EmailedLinkEntry[] = [
  {
    file: 'auth/web-ceremonies/recovery-ceremony.helper.ts',
    site: '${this.deps.origin}${LINK_PATHS[purpose]}#token=${token}',
    class: 'CEREMONY_LINK',
    reason:
      'Recovery and setup link: token from CeremonyLinkStore.issue or issueStaff (digest stored, consumed_at single use, expires_at, user-bound), carried in the fragment and mailed to the provider address of that user, or, for a staff-issued reset (INV-SEC-220, email off), returned once to the authenticated administrator and never mailed.',
  },
  {
    file: 'auth/web-ceremonies/gotrue-ceremony-provider.helper.ts',
    site: '${this.#origin}/auth/v1${path}',
    class: 'NO_SECRET',
    reason:
      'GoTrue admin API request URL, never placed in a message. The file is in scope only because deliverLink relays the ceremony link (listed above) to the mailer.',
  },
  {
    file: 'identity/invitation-setup-link-delivery.adapter.ts',
    site: '${origin}${INVITATION_SETUP_PATH}#t=${token}&purpose=setup',
    class: 'INVITATION',
    reason:
      'Identity invitation link: token from identity-invitation-token.helper (keyed HMAC digest at rest, expires_at, pending-state single claim, constant-time contact digest check), carried in the fragment.',
  },
  {
    file: 'onboarding/onboarding.service.ts',
    site: '${acceptBase}#t=${token}',
    class: 'INVITATION',
    reason:
      'Custom-role invitation link: token from onboarding/invitation-token.helper (INVITATION_TOKEN purpose-key HMAC at rest, 72 h expiry, claimed once from pending, different-email accept refused), fragment only, base admitted by the redirect allowlist.',
  },
  {
    file: 'onboarding/invitation-reissue-delivery.helper.ts',
    site: '${frontendUrl}/accept#t=${token}',
    class: 'INVITATION',
    reason:
      'Re-issued invitation link: a fresh token from onboarding/invitation-token.helper (same digest, 72 h expiry and single claim as the original); the old link is dead; fragment only.',
  },
  {
    file: 'onboarding/invitation-email.template.ts',
    site: 'href=${safeInvitationUrl}',
    class: 'INVITATION',
    reason:
      'Renders the invitation URL built by onboarding.service.ts or invitation-reissue-delivery.helper.ts (both listed as INVITATION); builds no URL of its own.',
  },
  {
    file: 'principal/principal-hod-assignment.helper.ts',
    site: "link_url='/hod'",
    class: 'NO_SECRET',
    reason:
      'In-app notification deep link to the fixed portal route /hod; carries no token or identifier and grants nothing without an authenticated session.',
  },
  {
    file: 'communication/email/email-templates.service.ts',
    site: 'href={{loginUrl}}',
    class: 'NO_SECRET',
    reason:
      'Welcome template slot for the login page URL; https-only by renderValue. No backend caller supplies it today, and a login page carries no credential.',
  },
  {
    file: 'communication/email/email-templates.service.ts',
    site: 'href={{resetUrl}}',
    class: 'FINDING',
    reason:
      'Dormant password_reset template slot: no backend caller supplies resetUrl today, but any caller could mail a reset URL that bypasses the ceremony-link store, under an unbacked "expires in 24 hours" claim. Recovery links must come from recovery-ceremony.helper.ts.',
  },
  {
    file: 'communication/email/system-email/resolvers/signup-resume-link.template.ts',
    site: '${admittedBase}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}',
    class: 'FINDING',
    reason:
      'Signup resume link: signup_intents.token is stored in plain text, is re-mailed unchanged on every resend, is not consumed by GET /signup-intents/:token (reusable until the intent leaves pending), has a nullable expires_at (unbounded lifetime when null) and rides in the query string with the mailbox. Pre-tenant and user-less, so the user-bound ceremony-link store cannot issue it.',
  },
  {
    file: 'communication/email/system-email/resolvers/signup-resume-link.template.ts',
    site: 'href=${safeResumeUrl}',
    class: 'FINDING',
    reason:
      'Renders the signup resume URL classed FINDING above (plain-text, reusable, possibly unexpiring query-string token).',
  },
];
