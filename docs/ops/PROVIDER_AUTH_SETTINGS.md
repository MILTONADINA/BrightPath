# Provider authentication edge: deployment contract

Scope: SEC-058..065 / PE-R1b-01,02,03,08,09,10,11,12. This is a configuration
and retest runbook, not evidence that hosted or self-host production has been
changed. Flutter password/refresh Auth remains direct; portal/PWA uses ADR-005.
FIRST_SCHOOL_PORTAL_V1 still does not enable native Bearer operations.
PE-04/06/07 do not establish a public bucket or a provider permission grant.
PE-05 (asymmetric signing, nonempty JWKS, enforce-mode release-restricted
staging) is owned by the separate staging-stack job; do not run another shared
stack here.

## Decisions and normative basis

- Feature 42 FR-003/015 and INV-SEC-012 require current session revocation.
  Production Bearer requests read `auth.sessions` with BOTH verified subject and
  session UUIDs before business scope, in addition to uncached BrightPath
  revocation. There is no positive cross-request cache: FR-015 explicitly
  forbids it. Storage error/timeout fails closed; the added application wait is
  bounded at 1000 ms (this does not cancel an already running database query).
- ADR-012 sections 4.5/7.1 and F10 already implement native bind and backend
  logout. `POST /api/v1/auth/native/session/logout` commits the local session
  cutoff before provider I/O; the existing Flutter `NativeLogout` uses its
  generated port. Provider-only logout is now a separate backstop, not a reason
  to bypass that backend ceremony. Backend cutoffs are checked every request.
- ADR-012 O2 records a 1-hour access token. Pin 3600 seconds rather than invent
  a new lifetime policy here. Expiry is NOT logout: backend revocation and the
  live provider read apply before that hour expires. Shorter lifetimes require
  profile evidence for native offline recovery under O2.
- SECURITY_SPEC 1.6: provider `aal2`, `amr`, or metadata alone never satisfies
  NestJS step-up; a current backend-recorded provider ceremony elevation is
  necessary. Public self-host provider factor routes are closed.

## Self-host settings (GoTrue v2.197.0)

These are non-overridable literals in `deploy/selfhost/docker-compose.yml`.
Never infer their deployment from this file; recreate services only through the
owner-controlled release process and verify the running configuration there.

| Setting                                                    | Required value / maximum                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| `GOTRUE_RATE_LIMIT_HEADER`                                 | `X-BP-Client-IP`, overwritten by trusted Caddy                            |
| `GOTRUE_RATE_LIMIT_TOKEN_REFRESH`                          | 10 per client address per 5 minutes                                       |
| `GOTRUE_RATE_LIMIT_VERIFY`                                 | 10 per client address per 5 minutes                                       |
| `GOTRUE_RATE_LIMIT_OTP`                                    | 5 per client address per 5 minutes; also governs recover/resend/magiclink |
| `GOTRUE_RATE_LIMIT_EMAIL_SENT`                             | 10 emails per hour, global provider mail budget                           |
| `GOTRUE_MFA_RATE_LIMIT_CHALLENGE_AND_VERIFY`               | 5 per client address per minute                                           |
| `GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED`           | true                                                                      |
| `GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL`             | 0 seconds (shortest representable interval)                               |
| `GOTRUE_SECURITY_REFRESH_TOKEN_ALLOW_REUSE`                | false                                                                     |
| `GOTRUE_PASSWORD_MIN_LENGTH`                               | at least 12 (product recovery/password DTO policy)                        |
| `GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_REAUTHENTICATION` | true                                                                      |
| `GOTRUE_DISABLE_SIGNUP`                                    | true                                                                      |
| `GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED`                  | false                                                                     |
| `GOTRUE_MAILER_AUTOCONFIRM`, `GOTRUE_SMS_AUTOCONFIRM`      | false                                                                     |
| `GOTRUE_JWT_EXP`                                           | 3600 seconds, ADR-012 O2                                                  |

Upstream source:
[configuration](https://github.com/supabase/auth/blob/v2.197.0/internal/conf/configuration.go),
[limiter construction](https://github.com/supabase/auth/blob/v2.197.0/internal/api/apilimiter/apilimiter.go),
[refresh implementation](https://github.com/supabase/auth/blob/v2.197.0/internal/tokens/service.go).
Token and verify/OTP limiters have a hard-coded burst of 30; these values are
refill rates, NOT a five-attempt account lockout. The outside-in probe therefore
retains its provider-only ceiling of 32 attempts. The public stand-in additionally
requires refusal on attempt six under INV-SEC-241, independently of that probe's
looser hosted-provider ceiling. Lowering refill rates does not
remove the initial burst and can inconvenience shared school NATs. Cohort/NAT
load measurement remains a release prerequisite, not proof from config tests.

### Public-route inventory and origins

Caddy permits only GET `/auth/v1/.well-known/jwks.json`, and
POST `/auth/v1/token`, `/auth/v1/logout`, `/auth/v1/recover`.
Password and refresh grants share token and return the user in their responses;
backend verification uses JWKS. Neither GET user nor settings is used by the
current Flutter credential paths, so both are refused. All other Auth
routes/methods return generic 404 `Not found`, including
OTP, magiclink, resend, signup, invite, password update, callback, OAuth/SAML
and factors. Unsupported provider prefix case variants receive 404, never
Studio; Envoy's own catch-all is a 404 without a Basic challenge.

All credential work crosses the internal-only `provider-edge` sidecar before
`api-gw`. It uses the pinned Node 24 runtime, no npm packages and a named SQLite
budget volume. Password admission is five normalized-identifier attempts per
900 seconds, plus independent source/global limits; attempts reserve before
provider work, including successful attempts. State survives restart and stores
only HMAC identifiers/counters plus its locally generated salt. Do not scale this
singleton into independent budget stores, discard the volume during normal
service recreation, publish its port or place it on the database/edge networks.
An unavailable budget store fails closed. Recovery budgets are 2/identifier,
10/source and 60/global per 900 seconds. Refresh is 10/source per 300 seconds;
logout/password share 60/source/minute and 300/global/minute. At most 32
upstream calls run concurrently; provider I/O has a five-second deadline.

Storage exposes only signed byte consumption: GET/HEAD
`/storage/v1/object/sign/{bucket}/{object}?token=...` (optional `download`) and
PUT `/storage/v1/object/upload/sign/{bucket}/{object}?token=...`. Token presence
is not authorization: Storage must validate the backend-issued signature. No
public bucket/object administration, unsigned read/write, signing, list, TUS,
S3 or image-transformation API is forwarded. The backend's private Storage
transport and reservation/confirmation ownership are unchanged.

Backend recovery/setup/factor ceremonies use the fixed server-configured
`SUPABASE_INTERNAL_URL` transport, retaining the public issuer. Cleartext is
allowed only for `http://api-gw:8000` on the private compose network. No browser
header can choose this target. Backend SDK clients already use the internal URL.
No public client receives an administrative provider capability.

Both Auth and Storage reject any supplied Origin other than exact HTTPS
`BP_PORTAL_ORIGIN` (derived from `SITE_URL`); absent Origin admits native HTTP.
The staging overlay supplies its own exact HTTPS origin. Wildcard, `null` and
empty configuration cannot turn into an Origin glob or grant.
Provider allow-origin/allow-credentials headers are stripped at the public
proxy; the portal's authorized one-purpose byte transfers are same-origin.
`null`, foreign origins and hostile preflights receive no CORS grant. This is
not non-browser authentication: apikey, byte capability and backend
authorization remain independently necessary.

Flutter's `apps/flutter/lib/core/auth/auth_actions.dart:100` calls recovery
directly, so POST recovery is preserved under INV-SEC-242's narrow supersession
of INV-SEC-146's earlier blanket refusal. It receives a fixed 200 JSON
acknowledgement after a 250-ms timer, independent of provider existence,
status/body/headers/timing or budget refusal. Eligible requests asynchronously
send only the normalized email and an optional validated S256 PKCE challenge;
no client-selected redirect is forwarded. This
is not a delivery guarantee. Mail failure must not disclose existence. The
native release profile and its unimplemented set-new-password destination remain
disabled; no native activation is granted here. Portal recovery stays in NestJS.

## DEPLOYMENT-PHASE — managed-host equivalents and explicit non-equivalents

No hosted setting is changed by this repository work. The owner must retain
sanitized effective-setting readbacks and outside-in receipts for the exact
hosted project before claiming parity. A proxy in front of an otherwise reachable
`*.supabase.co` origin does not close the direct-origin bypass.

| Finding | Managed-host control / required owner action | Parity limit / acceptance proof |
| --- | --- | --- |
| SEC-088 | Keep every application bucket private (`public: false`) and retain closed `storage.objects` RLS. Use backend-only signing and exact short-lived signed upload/download URLs. A controlled gateway must expose only the GET/HEAD signed-download and PUT signed-upload routes above. | Bucket privacy/RLS do not hide the hosted bucket/TUS/S3/management routes. No equivalent hosted route-disable setting is established here. Direct-origin closure requires provider-supported ingress restriction or an explicitly accepted residual; prove forbidden routes never reach Storage, not merely that RLS refuses writes. |
| SEC-058 | Auth rate-limit keys remain `rate_limit_token_refresh: 10`, `rate_limit_verify: 10`, `rate_limit_otp: 5`, `rate_limit_email_sent: 10`, in the units documented above. Retain closed signup and anonymous Auth. | These refill settings retain the provider's initial burst and do not implement the five-attempt normalized-identity budget. A provider-supported pre-password budget/private ingress equivalent is required before parity; prove attempt six is 429 under IP rotation and after guard restart. Do not claim that a refill reduction alone fixes 30 answers. CAPTCHA is a separate owner/native-compatibility decision, not silently enabled here. |
| SEC-060 | Keep unapproved phone/OAuth/anonymous providers off, `disable_signup: true`, `mailer_autoconfirm: false`, `sms_autoconfirm: false`, plus the OTP/email ceilings above. Put required recovery through a uniformly acknowledging bounded gateway and refuse unused OTP/magiclink ceremonies. | No hosted Auth setting is established that normalizes status/body/size/timing for recovery or closes the direct origin. Redirect allowlists only govern destinations, not enumeration. Hosted direct-origin known/absent comparison and a supported restriction/owner residual decision are still required. |
| SEC-063 | Configure the gateway's exact HTTPS portal Origin and strip provider CORS grants, preserving no-Origin native access. Keep Auth URL Configuration's Site URL and redirect allowlist exact as a separate redirect control. | Site URL/redirect allowlists and Storage bucket privacy are not a hosted provider CORS allowlist. No hosted Auth/Storage CORS-origin setting is established here. Obtain a supported provider-side control or record the direct-origin residual; retest hostile, `null`, wildcard and preflight Origins at the hosted origin itself. |

Authoritative provider references for deployment review:
https://supabase.com/docs/guides/auth/rate-limits,
https://supabase.com/docs/guides/auth/redirect-urls and
https://supabase.com/docs/guides/storage/buckets/fundamentals.
These notes name configuration targets and missing equivalence, not a hosted
configuration receipt or permission to change a hosted project.

## SEC-087 backend attribution and hosted capacity prerequisite

INV-SEC-196 / SECURITY_SPEC 1.2.2 extend the private transport to BFF password,
refresh and online native logout, as well as recovery/setup/invitation/step-up.
X-BP-Client-IP is overwritten internally with a per-account, domain-separated
HMAC-SHA-256 under AUTH_CEREMONY_HASH_KEY, never 127.0.0.1 or the backend peer.
Password and synthetic unknown-account probe keys use the submitted identifier
with SEC-008 normalization; refresh/authenticated ceremonies use provider id;
subject creation uses the identifier before an id exists. The public proxy
continues overwriting the header with its trusted external address. Provider
refill/burst settings above are unchanged; for backend exchanges they now apply
per account key, while direct native clients remain address-keyed.

Managed deployments have no internal URL and no documented arbitrary account
limiter key. Current docs at https://supabase.com/docs/guides/auth/rate-limits
and https://supabase.com/docs/guides/auth/rate-limits/change document
Sb-Forwarded-For only for IP attribution with a secret API key and explicit
enablement for new projects, not legacy anon/service_role keys. BrightPath does
not substitute a fabricated account string into that IP header. The documented
Dashboard/Management API settings include rate_limit_token_refresh,
rate_limit_verify, rate_limit_otp and rate_limit_email_sent. A deployment owner
must read back effective settings and measure shared-egress normal/burst demand
under this runbook's approved ceilings, or separately approve a reviewed
provider-capacity change; this patch does not raise a ceiling. A refill increase
alone does not remove the documented usual 30-request burst capacity or
non-customizable MFA limits. Hosted shared-egress denial is still a release
residual, not closed by the isolated self-host proof. See DEPLOYMENT_GUIDE
4.2.3.

## SEC-091 mailbox aliases and independent provider limits

NestJS email-derived abuse budgets fold case and local-part `+tag` variants
through `normalizeBudgetIdentifier` (INV-SEC-198). This changes only limiter
identifiers: account lookup, challenge ownership, successful-login familiarity
and message destinations retain tags. The private provider transport's
identifier-derived limiter header inherits the same budget folding; its
provider request body is not rewritten.

GoTrue/Supabase Auth separately enforces provider-side address-keyed limits:
the self-host OTP limiter also governs recovery/resend/magiclink, and direct
native calls remain client-address-keyed as described above. These are NOT the
BFF's three-per-hour mailbox allowance. Flutter's direct recovery call at
`apps/flutter/lib/core/auth/auth_actions.dart:100` does not pass through NestJS;
the self-host public allowlist refuses that route and native recovery remains
disabled pending its migration. Hosted provider address limits and global mail
limits require their own owner configuration receipt and bounded retest.
No hosted settings were changed or provider behavior probed for SEC-091; no
provider-level `+tag` equivalence is claimed.

## Hosted provider: owner settings and verification

### DEPLOYMENT-PHASE: SEC-059/061/064/065 continuation (2026-12-13)

No managed-host setting is changed by this work. The deployment owner must
retain the effective settings receipt below and the full-stack retests; this
isolated provider proof is not deployment approval.

- SEC-059 was NOT REPRODUCED on base `da1a4e4af1`: the production default
  already reads provider-owned `auth.sessions` before both Passport scope and
  global-guard snapshot scope. Keep `NODE_ENV=production`, provider database
  read access, both verified subject/session predicates, no positive cache,
  and fail-closed handling. No hosted JWT-lifetime setting substitutes for this
  backend control. The bound is the next request whose provider read starts
  after logout completes; each liveness read has a 1000 ms application timeout.
  This is not a total API latency guarantee or cancellation of in-flight work.
  The isolated NestJS probe separately asserts next-request refusal within 5 s.
- SEC-061 (superseding CTO rulings 2026-12-13 01:13/01:40/01:55 CST): the
  earlier blanket ACCEPTED RESIDUAL disposition is superseded for the
  NestJS-controlled refresh path. Before activating this artifact, apply
  `20261213080000_sec061_refresh_family.sql` through the owner migration
  workflow. The existing durable BFF family row retains domain-separated HMAC
  receipts under `BFF_HANDLE_KEY_*` and a consumption counter. Consumption
  commits before provider I/O. Reuse refuses, revokes that BFF family and its
  exact provider session/refresh descendants, and commits the existing
  token-free REVOKED security event. JWT-bound local provider sign-out is also
  attempted over the configured internal transport; durable exact-session
  deletion remains authoritative when the old JWT has expired. Other sessions
  of the same principal survive. Receipt retention follows the existing
  family's absolute expiry and row deletion; retain old HMAC key versions for
  every unexpired family, not merely the current handle generation. A missing
  migration/storage ambiguity fails closed, never retries a provider refresh.
  No new table, audit-chain writer, route, DTO or client contract is added.
  Keep hosted rotation enabled and reuse interval zero, but do not call those
  settings an immediate-parent refusal guarantee. Native's SDK and raw refresh
  still go directly to GoTrue, outside the backend receipt fence; that
  provider behavior remains a native activation/retest concern. Preserve
  `docs/evidence/sec061-parent-reuse-20261213.md` as historical provider-only
  evidence, not the current backend disposition. Provider/JWKS/public-edge live
  proof belongs to counted rounds on the rebuilt production-mode stack, outside
  this worker's scope. See `docs/evidence/provider-session-r7-20261213.md`.
- SEC-064: provider `aal2`/TOTP AMR alone grants no backend MFA or operation
  authority. BFF purpose-bound operations independently require the current
  server elevation for the exact purpose, principal, session generation and
  active factor version. No supported provider TOTP anti-replay setting is
  established here; do not invent a hosted setting or claim provider same-code refusal. The
  provider-level same-code retest remains OWED-LIVE, separate from backend proof.
- SEC-065 was NOT REPRODUCED on the base stand-in: an authenticated provider
  password update refuses eleven characters and accepts exactly twelve. Keep
  managed `password_min_length: 12` aligned with the backend policy and retain
  its effective receipt plus provider refusal proof. No password-policy source
  or generated `supabase/config.toml` change is needed for this result.

The executable isolated proof is
`node --test --test-concurrency=1 deploy/selfhost/tests/provider-session-logout.test.mjs`
from the repository root. It starts only its own `bp-job-fb-psess-<pid>` db/auth
projection, sends provider-only logout, verifies the same unexpired bearer,
and calls the unmodified production pre-scope helper through a test-only NestJS
guard. It is not the complete application bootstrap: local revocation rows are
empty and the test endpoint is not a product route. Both containers and volumes
are checked absent after cleanup. Backend unit/mutation proof and limitations
are recorded in `docs/evidence/provider-session-backend-20261213.md`.

In Supabase Dashboard > Authentication, record a sanitized configuration receipt
for the exact project and provider version. Dashboard wording can change; the
Management API configuration keys below disambiguate the controls. Do not put a
management credential in this repository, terminal history or probe input.

| Dashboard control (Auth settings) | Config key / required value                                          | Outside verification                                                                                           |
| --------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| User signups                      | `disable_signup: true`                                               | settings probe                                                                                                 |
| Anonymous sign-ins                | `external_anonymous_users_enabled: false`                            | settings probe                                                                                                 |
| Email confirmation                | `mailer_autoconfirm: false`                                          | settings probe                                                                                                 |
| Phone confirmation                | `sms_autoconfirm: false`; phone provider off                         | settings projection plus owner config receipt                                                                  |
| Sign-in providers                 | email/password only; all unapproved OAuth, phone, SAML, passkeys off | settings projection; owner receipt for non-projected fields                                                    |
| Rate limits: token refresh        | `rate_limit_token_refresh: 10` (provider config units per 5 min)     | bounded password-grant probe, shared token limiter                                                             |
| Rate limits: verification         | `rate_limit_verify: 10` (per 5 min)                                  | synthetic wrong-code test on isolated profile, at most 32 requests                                             |
| Rate limits: OTP / recovery       | `rate_limit_otp: 5` (per 5 min)                                      | synthetic recover/otp test on isolated profile, at most 32 requests, no real account                           |
| Rate limits: email                | `rate_limit_email_sent: 10` per hour                                 | owner config receipt; test deliveries only to owned synthetic mailboxes                                        |
| Refresh rotation                  | `security_refresh_token_rotation_enabled: true`                      | refresh-family probe below                                                                                     |
| Refresh reuse interval            | `security_refresh_token_reuse_interval: 0` seconds, lowest supported | owner receipt plus refresh-family probe; inability to set 0 is an explicit residual requiring owner acceptance |
| Password minimum                  | `password_min_length: 12` or stronger                                | synthetic account 11-character password update must fail without modifying credentials                         |
| Secure password change            | `security_update_password_require_reauthentication: true`            | synthetic account without fresh nonce refuses a password change                                                |
| JWT expiry                        | `jwt_exp: 3600`                                                      | inspect only decoded `exp-iat`, never retain/print token                                                       |

Where the hosted control plane uses hourly UI units, configure the equivalent
refill rate (not 10/hour by mistake) and retain its effective config receipt.
The public `/settings` response does NOT reveal rate limits, password minimum,
rotation/reuse, JWT expiry or secure-password-change configuration. It cannot
certify those controls; controlled behavioral probes and owner configuration
receipts are both required. Unsupported/absent settings block that claim.

Run the outside-in script only against an explicitly authorized staging origin:
`node scripts/probe-provider-auth.mjs ORIGIN --confirm-origin=ORIGIN`. Supply
ONLY the publishable/anon gateway key on stdin using the deployment runner's
approved public-input channel (not a secret file). It checks settings, then
sends at most 32 wrong passwords to one random `example.invalid` synthetic
identifier, at no more than four requests/second, stopping at the first
`429 over_request_rate_limit`. Each request has a 5 s bound, no redirects, no
cookies and at most 64 KiB of JSON. It emits no address, password, key, token or
response body. Other 429s, gateway 401s and successes do not count as proof. No
hosted/provider probe was authorized to run in this worker.

### Hosted residual enumeration / CORS / TOTP risk

No supported GoTrue setting is known here that makes recover/otp/magiclink
status, size AND timing uniform. Disabling signup and autoconfirm is
insufficient. A hosted provider origin cannot be made private by changing
BrightPath's proxy, and its provider CORS behavior is not controlled by NestJS.
Enforce the rate limits above; keep all product recovery/OTP ceremonies in
NestJS; treat direct hosted enumeration and foreign-origin provider requests as
residual risks.

Captcha decision: do not enable a CAPTCHA requirement behind native's back. If
hosted native sign-in is to ship, the owner must approve a supported native
CAPTCHA flow and enable the provider's CAPTCHA/bot-protection control with an
owned provider/sitekey, then prove it on low-end devices and adverse networks.
Until that evidence exists, CAPTCHA is not a compensating control; hosted native
activation remains owner-gated. MFA TOTP replay at the provider is likewise not
claimed fixed by settings. Backend step-up must continue rejecting provider-only
MFA-level claims; do not expose a provider factor ceremony as backend elevation.

### Direct-path failed-sign-in signal (SEC-058 residual)

The BFF's per-identifier five-per-900 s budget and its login events do not see
provider-direct attempts. Before enabling native, the security-operations owner
must ingest provider Auth failure logs independently, correlate the submitted
identifier in a protected sink, and alert on at least five failed password
attempts for one normalized identifier in 900 s across addresses, or a provider
throttle. Alert payloads contain only a keyed identifier digest, count, window,
project and event class; no address, token or credential. Inject a synthetic
five-failure event sequence and prove the alert is received. Provider limits
plus this independent alert protect the direct path; the alert detects, not
blocks. This repository does not provision a hosted log sink or establish
delivery.

Residual risk: distributed guessing can stay below per-address limits and is not
stopped by a per-account BFF counter. Initial bursts allow 30 evaluations; an
alert is not a lockout. Do not claim parity with the BFF or SEC-058 fully closed
without the owned alert delivery and residual-risk acceptance. Contain by
keeping native activation disabled, closing unused self-host routes and revoking
affected sessions through NestJS; do not weaken principal/MFA policy.

## RETEST-ON-STACK (isolated synthetic principals only)

No shared stack start/reset or migration apply is part of these tests. The
release owner executes these on its release-restricted staging stack, recording
commit/profile/provider version and redacted outcomes. Never use seeded staff
principals, global logout of shared users, disabled TLS checks or real
mailboxes.

1. SEC-058/065: run the bounded script above; require safe settings and
   throttle. On an owned synthetic account, reject an 11-character password
   change and unconfirmed signup; verify effective configuration against the
   table. Drive five failures across two addresses and prove the independent
   alert.
2. SEC-059: sign in one synthetic native session, GET `/api/v1/auth/roles` =
   200; POST `/auth/v1/logout?scope=local` = 204; immediately replay ALL access
   tokens minted by that session to the API = 401 before profile reads.
   Separately bind then call `/api/v1/auth/native/session/logout` and require
   immediate 401 even while provider logout is unavailable. Measure at least 100
   live requests before/after: p50/p95 added latency and timeout count. The unit
   harness timing is not a database/network benchmark. No positive liveness
   cache is permitted.
3. SEC-060/062/063: POST recover/otp/magiclink/resend/factor verify/password
   update = identical 404 `Not found`; password/refresh/local logout still work.
   Probe `/AUTH/v1/settings`, `/Storage/v1/bucket`, `/auth/V1/token` and unknown
   paths: portal fallback/404, no `WWW-Authenticate`. Repeat Auth/Storage POST
   and OPTIONS with foreign and literal `null` Origins = 404, no allow-origin;
   no-Origin native and exact-origin one-purpose byte transfer still work.
4. SEC-061: mint RT0, rotate to RT1, rotate to RT2, wait at least 1 s, reuse
   RT0: require `400 refresh_token_already_used`; RT1 AND RT2 and API access
   then fail. Also reproduce PE-09 exactly (immediate-parent RT0 reuse after 12
   s and 65 s). GoTrue has a documented parent-of-current-token exception: zero
   reuse interval alone may NOT reject that immediate parent. Record that case
   as a provider residual if accepted; do not falsify the result or claim family
   revocation from the config test. Native's one-authority refresh must
   serialize; ambiguity requires recovery, not parallel reuse. Provider
   upgrade/behavior change needs this probe before release.
5. SEC-064: a provider-only aal2 session with no backend ceremony elevation must
   receive `403 MFA_REQUIRED`; reusing the provider TOTP code never creates
   backend assurance. Backend proof and replay-receipt tests remain mandatory.

Rollback/containment: keep native and unsupported journeys disabled, restore a
last verified artifact through the release workflow, and revoke suspected
sessions through the backend. Never roll back by opening Studio, recovery/factor
routes, wildcard CORS, or by disabling production liveness. The production owner
owns provider settings, log-sink delivery, hosted residual acceptance and
retests.
