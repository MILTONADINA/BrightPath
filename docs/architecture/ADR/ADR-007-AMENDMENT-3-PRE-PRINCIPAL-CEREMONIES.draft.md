# ADR-007 Amendment 3: pre-principal ceremonies and system mail

Status: DRAFT — NOT ACCEPTED, NOT SIGNED. CTO-MAIL-ADMISSION-001 permits
implementation behind admission and test-only practice signatures, not
activation. ADR-007 itself, TRUST-R4, the three signed PRE_PRINCIPAL ids and
production release profiles are unchanged. This document grants no authority.

Implementation note (2026-12-10): invitation source resolution and the guarded
system-mail delivery adapter are implemented dark, awaiting owner acceptance.
In-process TEST-ONLY child signatures exercise the existing transport with
mocked HTTP and preserve INDETERMINATE outcomes. Production catalogue/child
definitions, the combined setup/accept ceremony and a profile-bound practice
mailbox remain implementation prerequisites; no full admitted chain or actual
mailbox delivery is claimed. See `docs/evidence/p3-invitation-delivery-admission-20261210.md`.

## Decision proposed for the owner

Amend ADR-007 section 7's closed list by the exact operations below, then bind
reviewed catalogue metadata and complete manifests to the approved artifact. An
invocation does not acquire authority from this draft, an environment flag, mail
credential, template, parent request, or test fixture. Before acceptance and
installation, all candidate ceremonies retain the registered 404
RELEASE.OPERATION.DISABLED refusal. The existing authority gate's 503
RELEASE_AUTHORITY_UNAVAILABLE remains applicable when authority itself is
absent.

The release remains staff-only (FIRST_SCHOOL_PORTAL_V1 section 2). Guardians,
self-service signup/resume, SMS and WhatsApp remain disabled. OWNER-IDENTITY-001
chooses TOTP, not emailed MFA or emailed OTP. No verification email is necessary
for TOTP enrollment/challenge/verification. This amendment must not silently
replace TOTP with an email factor.

## Exact proposed operation identities

Catalogue ids without an existing row below are proposed identities, not claims
that a route has been admitted. Execution ids are the existing build convention
`backend:<METHOD> <route>`. Child ids name internal function identities, never
request-selected strings. Every admitted parent must list its child
dependencies; complete manifests are never unioned to fill a missing operation.

| Catalogue id                                                     | Exact execution binding                                   | Authentication and scope                                                                      | Before a principal exists                                                                                     |
| ---------------------------------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `identity.invitation.issue` (existing)                           | `backend:POST /api/v1/identity/invitations`               | USER, exact tenant and leaf school; current inviter ceiling, MFA and purpose elevation        | Never; an authenticated administrator sends the invitation                                                    |
| `auth.bff.recovery_start` (proposed)                             | `backend:POST /api/v1/auth/web-session/recovery/start`    | PRE_PRINCIPAL, deployment PUBLICATION baseline                                                | Same-origin anonymous browser may request its own recovery; mailbox selects no tenant/profile                 |
| `auth.bff.recovery_complete` (proposed)                          | `backend:POST /api/v1/auth/web-session/recovery/complete` | PRE_PRINCIPAL, deployment PUBLICATION baseline                                                | Holder of the exact origin-bound, unexpired single-use recovery token; account derives only from server state |
| `auth.bff.setup_complete` (proposed)                             | `backend:POST /api/v1/auth/web-session/setup/complete`    | PRE_PRINCIPAL, deployment PUBLICATION baseline                                                | Holder of the invitation/setup token; invitation supplies tenant, school and grant, not caller scope          |
| `auth.bff.mfa_challenge` (proposed)                              | `backend:POST /api/v1/auth/web-session/mfa/challenge`     | USER, BFF_SESSION, current session-owned factor                                               | Never; session-bound TOTP challenge after password login                                                      |
| `auth.bff.mfa_verify` (proposed)                                 | `backend:POST /api/v1/auth/web-session/mfa/verify`        | USER, BFF_SESSION, current session-owned factor                                               | Never; no mail is sent                                                                                        |
| `communication.system_email.account_setup` (candidate child)     | compiled `systemEmailSetupBoundary`                       | MACHINE, exact persisted setup provenance; retains real tenant/inviter authority when present | No public caller; only the server's admitted setup/invitation ceremony                                        |
| `communication.system_email.password_recovery` (candidate child) | compiled `systemEmailRecoveryBoundary`                    | MACHINE, exact persisted recovery issuance                                                    | No public caller; only an admitted recovery issuance                                                          |
| `communication.system_email.resend` (candidate child)            | compiled `systemEmailTransportBoundary`                   | MACHINE, deployment/provider-account namespace; SYSTEM_IDENTITY_EMAIL                         | No public caller; only the rechecked, reserved, exact purpose effect                                          |

Invitation acceptance is the BFF setup-complete ceremony, not a second
pre-principal acceptance API. `POST /identity/invitations/accept` does not gain
an exemption. A separate invitation preview endpoint is not proposed here.
`communication.system_email.verification` is an implemented dark candidate for a
reviewed onboarding-verification purpose only, NOT proposed for first-release
activation. Existing signup verification/resume stay off. If the owner later
requires an email verification ceremony, its exact parent, factor policy,
provenance, budget and acceptance tests need their own reviewed amendment.

## Abuse budgets, uniform answers, audit and falsifiers

No number is invented as production policy. The owner approves the existing
configuration names and values in the signed profile's reviewed limits; missing
configuration refuses initiation. The practice fixture's values are test-only.

| Operations                         | Abuse budget                                                                                                                                                                                                             | Uniform-answer rule                                                                                                             | Durable audit                                                                                            | Required behavioral proof                                                                                                                                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invitation issue and setup mail    | Existing inviter/tenant limits, exact delegation ceiling and purpose-specific `SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK` within `SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS`; provider-account funding/headroom separately approved | Authenticated issuer gets a truthful typed refusal, never a fabricated sent result; public input cannot probe invitations       | Invitation transition, real inviter/tenant/school, reservation and effect outcome; no token/mailbox/body | Existing invitation boundary suites plus admitted tenant invitation → single message → setup-complete → grant; this full admitted chain is STILL REQUIRED                                                                       |
| Recovery request and recovery mail | Existing durable per-normalized-identifier, coarse per-address and global issuance limits; `SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK` and window at reservation                                                           | Same accepted status/body for existing, missing, disabled and withheld-mail accounts; no delivery detail or account existence   | Issuance, reserved effect, initiation, redacted denial/reason; no address/token/body                     | `production-mail-admission.spec.ts` proves the signed child boundary/transport and duplicate refusal; existing recovery suites prove link consumption and session fencing; full combined admitted route proof is STILL REQUIRED |
| Recovery/setup complete            | Existing purpose-bound token guess, lifetime and claim ceilings; no reset on retry                                                                                                                                       | Same invalid-link answer for expired/consumed/foreign token; no session issued, fresh sign-in required                          | Exact token-bound claim/completion and credential/session fences                                         | Existing recovery/setup completion suites, including same-intent replay and different-intent refusal; production amended catalogue fixture is STILL REQUIRED                                                                    |
| MFA challenge/verify               | Existing per-session/per-factor verification budget and provider challenge lifetime                                                                                                                                      | Uniform credential failure, no factor or account lookup; TOTP secret stays with provider                                        | Session-bound factor transition and assurance write, no code/seed                                        | Existing GoTrue/BFF MFA suites; these operations do not request an email                                                                                                                                                        |
| System transport                   | Durable per-purpose recipient charge, bounded catalogued pre-send retries; exact effect idempotency key; owner-approved provider-account spend ceiling                                                                   | Internal acceptance is not confirmed delivery; unknown remains INDETERMINATE; definitive non-delivery is FAILED, never reopened | SYSTEM_IDENTITY_EMAIL issuance/effect/audit with no payload; operator sees ids/states/reasons/ages       | `production-mail-admission.spec.ts`: unsigned, wrong operation, signature tamper, revocation, one effect/key, retry exhaustion, HTTP 408/409 unknown and boot selection; real-provider proof remains DEPLOYMENT                 |

## Signature, installation and activation are different acts

The owner signs the reviewed amendment bytes and an explicit receipt superseding
TRUST-R4 only for the newly admitted ids. The accepted ADR-007 text would change
in a later owner-controlled signing commit, NOT this draft. Also required:

1. Reviewed operation-catalogue rows and artifact observation for every parent
   and child, with authentication class, scope, dependency, budget, audit and
   recovery metadata. The candidate child registry in this change exists only in
   a TEST-ONLY fixture; no production registry is installed by the draft.
2. Updated signed release-profile rows for BP-INVITATION-ISSUE-001,
   BP-INVITATION-ACCEPT-001, BP-IDENTITY-RECOVERY-001, BP-IDENTITY-MFA-001 and
   the exact Resend transport dependency. No guardian or generic messaging row.
3. Reviewed system-mail funding/headroom and encrypted-payload/retention
   contract if durable asynchronous retries are required. Current link custody
   is process-local and deliberately fails closed after secret loss; it is not a
   crash-recoverable delivery outbox.
4. New artifact/profile signatures bound to the built catalogue, target and
   evidence, AC-012 boot installation, and a separate signed ENABLED transition.
   Merely signing this amendment activates nothing.

The evidence report lists what is implemented, what is still an implementation
prerequisite, and what needs live deployment. It must not present the practice
fixture as production admission or call this draft signing-ready prematurely.
