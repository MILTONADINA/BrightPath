# BrightPath — Launch Packet: exactly what to buy, create or sign

> Ordered list of every owner action that must happen before a real school uses
> BrightPath in production. Derived from this repository only: the ADRs, the
> owner-decision packets, the deployment guide and the checked-in
> `.env.example` files. No `.env` file and no secret was read.
>
> **Read this first.** On 2026-11-07 the owner deferred the hosting and
> deployment target: "Where production runs is an open question."
> (`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:72`). Until row 1
> is answered, rows 4–7 cannot be bought, and ADR-002 is superseded for
> production by a conditional ADR-009
> (`docs/architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md:3`,
> `docs/architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md:3`). The packet
> pages themselves still say `Status | OPEN` even where
> `OWNER_DECISION_QUEUE.md` records a decision under the owner's 2026-10-07
> delegation; that record is not an owner receipt
> (`docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:13-17`).
>
> **Cost rule.** A price is quoted only where the repository states one with a
> date. Every other cost says **to verify**. The two dated snapshots are June
> 2026 (`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:15`) and 2026-11-05
> (`docs/architecture/ADR/ADR-009-SELF-HOSTED-FREE-TARGET.md:4`), and the budget
> document calls itself a "CONTROLLED HISTORICAL ESTIMATE — NOT LAUNCH
> AUTHORITY" (`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:3`), so re-check at
> purchase.

## Legend

- **Depends on** — the rows that must be finished first. Rows with the same
  dependency may be done in parallel.
- **Fills** — configuration names only, never values. Backend variables are
  listed as they appear in the example file, including where the repository
  spells the same setting two ways.

## Ordered actions

| # | Buy / create / sign | Why it is needed (file:line) | Fills (names only) | Owner action | Depends on | Cost |
|---|---|---|---|---|---|---|
| 1 | **Record the production host decision** | `OWNER_DECISIONS_2026-11-07.md:72` — "Where production runs is an open question." No host, provider account, DNS, tunnel or deployment is set up now, and the free Oracle/Cloudflare target is suspended (`:7`). ADR-002 is "Superseded for production by ADR-009" (`ADR-002-BACKEND-HOSTING-VERCEL.md:3`) and ADR-009 is "Accepted, conditional" (`ADR-009-SELF-HOSTED-FREE-TARGET.md:3`). | n/a | Answer one of: (a) hosted Vercel Pro + Supabase Pro, (b) self-hosted Oracle Always Free + Cloudflare, (c) another host. Write it as a dated owner decision so rows 4–7 have a target. | — | $0 |
| 2 | **Register the domain** | `LB-29-DOMAIN-DNS.md:7` status OPEN; `:17-21` same-origin BFF cookies require one origin for the portal and `/api`, and no `vercel.app` hostname can carry SPF/DKIM/DMARC. | `FRONTEND_URL`, `VITE_APP_URL`, `SITE_URL`, `MARKETING_URL`, `API_EXTERNAL_URL`, `SUPABASE_PUBLIC_URL`, `API_PUBLIC_URL`, `DOMAIN` (`.env.example:26,43,139`; `deploy/selfhost/.env.example:58-67`) | Register one `.com` at the chosen registrar; reply with the name and registrar. | 1 (only to know whether the portal is on Vercel) | ~$11/yr (June 2026, `LB-29-DOMAIN-DNS.md:29`) |
| 3 | **DNS zone and hostname plan** | `LB-29-DOMAIN-DNS.md:37` — `app.` serves the portal and its same-origin `/api`, apex and `www.` serve marketing, `api.` is reserved for non-browser clients. The HSTS header already binds subdomains in `apps/marketing/vercel.json:39`. | `ADDITIONAL_REDIRECT_URLS`, `CORS_ORIGIN` (`deploy/selfhost/.env.example:64`; `backend/.env.example:66`) | Create the zone at the registrar or Cloudflare; add `a`/`www`/`app`/`api` records; keep HSTS without `includeSubDomains` until the inventory is complete (`LB-29-DOMAIN-DNS.md:42-47`). | 2 | $0 (DNS included) |
| 4a | **Hosted path: Vercel Pro, one team, three projects** | `backend/vercel.json:13-50` schedules per-minute and per-5-minute crons; ADR-002 records that Hobby rejects more-than-daily expressions and Pro is required (`ADR-002-BACKEND-HOSTING-VERCEL.md:45-49`). | Backend/portal/marketing project env sets; `NODE_ENV`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `FRONTEND_URL` (`docs/deployment/DEPLOYMENT_GUIDE.md:130-145`) | Create the Vercel Pro account and team; import `MILTONADINA/BrightPath`; set `main` as production branch; set a spend cap. | 1, 2, 3 | $20/mo (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:23`) |
| 4b | **Self-hosted path: Oracle Cloud Always Free + Cloudflare** | `ADR-009-SELF-HOSTED-FREE-TARGET.md:47-51` — one Always Free A1 VM, Cloudflare DNS and Tunnel as the only ingress, Caddy on one origin; `:24-30` records that commercial use was read and permitted on 2026-11-07. Precondition 2 (Kenya localisation) is still open (`:22`). | `CLOUDFLARE_TUNNEL_TOKEN`, `SMTP_PASS`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (`deploy/selfhost/.env.example:47-52`) | Create the Oracle account (card required, no charge for Always Free) and the Cloudflare account; create the Tunnel; check A1 capacity in the chosen home region first (`ADR-009:94`). | 1, 2, 3 | $0 inside the envelope (2026-11-05, `ADR-009:117-118`); Kenyan serving copy **to verify** if Reg 26(2) applies (`ADR-009:129`) |
| 4c | **Hosted path: Supabase Pro organisation with staging and production projects** | `ADR-002-BACKEND-HOSTING-VERCEL.md:31` uses Supabase PostgreSQL and Auth; `LB-28-HOSTING.md:26-27` — free projects pause when idle and lack custom SMTP and daily backups. | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_KEY` (`backend/.env.example:33-35`); also `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_PROJECT_ID`, `DATABASE_URL` (`.env.example:15-20`; `backend/.env.example:12`) | Create the organisation; pick the region once; create staging and production projects; enable spend cap. | 4a | $25/mo/org + $10 compute per extra project (June 2026, `LB-28-HOSTING.md:23-25`) |
| 4d | **Self-hosted path: generate the stack secrets** | `deploy/selfhost/.env.example:3-4` — the file must be produced by `./generate-secrets.sh`, never by copying the template; `:14-16` the anon and service-role keys are generated, not typed. | `POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `DASHBOARD_PASSWORD`, `ENCRYPTION_KEY`, `EVENT_FEED_CURSOR_SECRET`, `AUTH_CEREMONY_HASH_KEY`, `CRON_SECRET`, `S3_PROTOCOL_ACCESS_KEY_ID`, `S3_PROTOCOL_ACCESS_KEY_SECRET` (`deploy/selfhost/.env.example:11-43`) | Run `generate-secrets.sh` on the target; store the output in the password manager; never commit it. | 4b | $0 |
| 5 | **BFF session key material and lifetimes** | `backend/.env.example:73-90` — "there is no default"; the keys are owner-supplied, paste-once, and unset values refuse boot. ADR-005 makes the BFF the only web session path (`AGENTS.md` rule 3). | `BFF_WEB_SESSION_ENABLED`, `BFF_CEREMONIES_ENABLED`, `BFF_IDLE_TIMEOUT_SECONDS`, `BFF_ABSOLUTE_TIMEOUT_SECONDS`, `BFF_SESSION_ACTIVE_KEY_ID`, `BFF_SESSION_KEYS`, `BFF_HANDLE_KEY_V1`, `BFF_ENCRYPTION_KEY_V1` (`backend/.env.example:79-90`) | Choose the idle and absolute lifetimes; generate two 32-byte base64url keys per key id offline; paste them once. | 4 (any) | $0 |
| 6 | **Other owner-decided retention values** | `deploy/selfhost/.env.example:93-104` — replay retention, transcript retention and retrieval TTL have "NO decided value and no default"; unset refuses writes with 503. | `BP_API_REPLAY_WINDOW_MS`, `BP_API_REPLAY_RETENTION_MS`, `TRANSCRIPT_RETENTION_MS`, `TRANSCRIPT_RETRIEVAL_TTL_MS`, `AUTH_HOOK_SECRET` (`deploy/selfhost/.env.example:97-111`) | Decide each value; record the decision next to the number. | 5 | $0 |
| 7 | **Resend account, verified sending domain, sending-only key** | `OWNER-PROVIDER-001.md:7` status OPEN; `:20-23` the backend email service uses Resend and hosted Auth needs custom SMTP; `:24` "A verified sending domain needs LB-29." `backend/package.json:76` depends on `resend`. | `RESEND_API_KEY`, `FROM_EMAIL` (`.env.example:66-67`); `RESEND_API_KEY`, `MAIL_FROM` (`backend/.env.example:38-39`); `RESEND_API_KEY`, `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL`, `SMTP_SENDER_NAME` (`deploy/selfhost/.env.example:54,79-84`) | Sign up; verify the sending domain; publish SPF, DKIM and DMARC in row 3's zone; create a sending-only API key. | 2, 3 | Free 3,000/mo, 100/day; Pro $20/mo (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:117`; 2026-11-05, `ADR-009:120`) |
| 8 | **Auth mail on the hosted path** | `OWNER-PROVIDER-001.md:21-22` — a custom SMTP server for Supabase Auth is a Pro feature, and without it Auth sends from Supabase's own domain. | Auth SMTP settings in the Supabase dashboard (no `.env` name; values mirror row 7) | Point Auth SMTP at Resend; send one test invitation and one recovery mail. | 4c, 7 | $0 (included in Pro) |
| 9 | **Sentry backend project (squashed to backend only)** | `LB-26-TELEMETRY.md:7` status OPEN; `:31` Option A keeps "scrubbed backend error reports" and keeps portal Sentry, PostHog and replay off; `docs/deployment/DEPLOYMENT_GUIDE.md:429-431` — "Add `SENTRY_DSN` to the backend Vercel environment" and verify a non-sensitive test event in staging. Browser Sentry is deliberately absent (`:426-427`). | `SENTRY_DSN` (`deploy/selfhost/.env.example:55`) | Create the project; add the DSN to the backend environment only; verify one non-sensitive test event in staging. | 4 | Free Developer tier 5,000 errors/mo (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:118`) |
| 10 | **Release signing authority: root key, online key, receipts** | `OWNER-RELEASE-001.md:7` — policy decided, activation still blocked because "an immutable owner receipt per decision" is missing and the keys do not exist; `:56-61` requires an offline hardware-held root key with an offline backup and a non-exportable online key; `ADR-007-SIGNED-RELEASE-AUTHORITY.md:10` lists the owner decisions still required. | No application env var; the public verification material enters through the protected boot-policy path (`OWNER-RELEASE-001.md:61`) | Buy the hardware tokens / provision the KMS key; run the key ceremony offline; record one owner receipt per manifest at each `STAGED → ENABLED`. | 1 | Hardware tokens / KMS **to verify** |
| 11 | **Engage local counsel** | `LB-08-LEGAL-PRIVACY.md:7` status OPEN, "needs LB-04 (jurisdiction)"; `:12-15` the engagement must produce the legal matrix, DPO duties, the school DPA and the public notices; `:21` cost "varies". | n/a | Send the RFQ with the commercial term sheet; sign the engagement letter; supply the subprocessor inventory at `:41-49` and the public-text list at `:66-84`. | school country known (row 21) | Counsel fees **to verify** (`LB-08:21`) |
| 12 | **Privacy notice, terms and school DPA** | `LB-08-LEGAL-PRIVACY.md:66-74` — the live marketing privacy and terms pages advertise M-Pesa, Stripe, FCM, four data-protection regimes, fixed retention and a free trial, none of which is enabled; `docs/legal/` templates are "generic and unreviewed". | n/a | Approve counsel's matrix, DPA, privacy notice, terms and breach runbook; unblock the public-claims exclusion. | 11 | **to verify** |
| 13 | **Data-protection registrations** | `ADR-009:98` — ODPC Kenya registration KES 2,000–25,000 per two years; Nigeria ₦100,000–250,000 by tier with annual audit returns; South Africa Information Officer registration free. | n/a | Register in every country the profile admits, in the order counsel sets. | 11 | Kenya KES 2,000–25,000 / 2 yr **to verify** (2026-11-05, `ADR-009:126`); Nigeria and Kenya serving copy **to verify** |
| 14 | **No-charge controlled-release agreement with the first school** | `OWNER-COMMERCIAL-001.md:7` status OPEN; `:19` Option A is "One written agreement covering scope, data, support, the observation window and exit"; `:8` without an entitlement `SubscriptionGuard` answers 402. | Tenant entitlement set by the operator (`BP-SAAS-ACTIVATE-001`); no env var | Send the term sheet to counsel; sign before any real data; operator activates the one subscription. | 1, 11 | Counsel fees **to verify** |
| 15 | **Payment provider accounts (Stripe, M-Pesa, Airtel, MTN) — only if OWNER-PROVIDER-001 is amended** | `OWNER-PROVIDER-001.md:7` status OPEN; `:16-19` the integrations exist but "there are no live credentials (census G-66) and no callback authority"; `:30` Option A has no payment provider, fees are recorded manually. | `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`; `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY`, `MPESA_WEBHOOK_SECRET`, `MPESA_CALLBACK_ALLOWED_CIDRS`, `MPESA_CALLBACK_URL`, `MPESA_ENVIRONMENT`; `AIRTEL_CLIENT_ID`, `AIRTEL_CLIENT_SECRET`, `AIRTEL_ENVIRONMENT`; `MTN_SUBSCRIPTION_KEY`, `MTN_API_USER`, `MTN_API_KEY`, `MTN_ENVIRONMENT` (`.env.example:92-133`; `backend/.env.example:49-60`) | Amend the packet first; then create the accounts, complete KYC, and register callbacks against row 2's domain. | 1, 11, 14 | Stripe 2.9% + $0.30; M-Pesa ~0.5% capped KSh 200; Airtel/MTN per market **to verify** (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:119-121`) |
| 16 | **Africa's Talking SMS account — only if OWNER-PROVIDER-001 is amended** | `OWNER-PROVIDER-001.md:7,16-19` no SMS provider in the first release; `.env.example:75-77` and `backend/.env.example:43-45` already carry the credential names. | `AFRICAS_TALKING_API_KEY`, `AFRICAS_TALKING_USERNAME` (`.env.example:76-77`); `AFRICASTALKING_USERNAME`, `AFRICASTALKING_API_KEY`, `AFRICASTALKING_SENDER_ID` (`backend/.env.example:43-45`) | Sign up; request the sender ID; enable only after the amendment. | 15 (same amendment) | Per message; sender ID free to KES 15,000 one-off **to verify** (2026-11-05, `ADR-009:121`) |
| 17 | **Firebase project for push (FCM)** | `ADR-009:71` push is FCM at $0; `apps/flutter/pubspec.yaml:50-51` depend on `firebase_core` and `firebase_messaging`; Android client config is already checked in at `apps/flutter/android/app/google-services.json`. | Flutter build config (`google-services.json`); no backend env name | Confirm the Firebase project is owned by the owner's account; add the iOS app and keep `aps-environment` (`apps/flutter/ios/Runner/Runner.entitlements:5`); enable only after the amendment. | 15 (same amendment) | $0 on Firebase Spark (2026-11-05, `ADR-009:119`) |
| 18 | **Advertising the app: Google Play Console + upload keystore** | `docs/OWNER_STORE_SUBMISSION_RUNBOOK.md:1-6` — the keystore is the app's permanent identity and is owner-only; `:11-27` generate it and add `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_PASSWORD`, `KEY_ALIAS` to GitHub Actions. | `APP_VERSION_ANDROID_CURRENT`, `APP_VERSION_ANDROID_MINIMUM`, `APP_STORE_URL_ANDROID` (`docs/deployment/DEPLOYMENT_GUIDE.md:140-144`); GitHub Actions secrets named in the runbook | Create the Play Console account; generate `brightpath-release.jks`; enrol in Play App Signing; fill the Data Safety form and privacy-policy URL. | 12 (privacy URL), 14 | $25 one-time (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:22`; 2026-11-05, `ADR-009:124`) |
| 19 | **Apple Developer Program + App Store Connect** | `docs/OWNER_STORE_SUBMISSION_RUNBOOK.md:72-77` iOS is deferred "until Apple Developer Program enrolment"; `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:29` "defer — launch Android‑first". | `APP_VERSION_IOS_CURRENT`, `APP_VERSION_IOS_MINIMUM`, `APP_STORE_URL_IOS` (`docs/deployment/DEPLOYMENT_GUIDE.md:142-145`) | Enrol; create the App Store Connect record, bundle id, team, certificates and provisioning profile; submit for review. | 18 (Android first), 12 | $99/yr (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:123`; 2026-11-05, `ADR-009:123`) |
| 20 | **One named low-end Android test device** | `OWNER-UX-001.md:7` status OPEN; `:50` "Pick the Android model when measurement starts, buy one, and record its specification with the results." `AGENTS.md` rule 7 makes the measurement a release gate. | n/a | Buy one current entry-level Android phone (the runbook suggests a 2 GB Galaxy A03-class device, `docs/OWNER_STORE_SUBMISSION_RUNBOOK.md:78-80`); record model and measurements. | — | **to verify** |
| 21 | **School facts and written policies** | `LB-04-FIRST-SCHOOL-TOPOLOGY.md:7` status OPEN, unblocks LB-07, LB-08 and LB-29; `LB-07-SCHOOL-POLICY.md:7,14-15` — BrightPath encodes the school's rules and "must not invent them"; `OWNER_DECISIONS_2026-11-07.md:60` captures the school's identity at onboarding, not before shipping. | Tenant onboarding fields (locale, timezone, currency); n/a for env | At onboarding: legal name, country, city, type, counts, principal contact, term dates; then send the LB-07 questionnaire and collect the written assessment, attendance and finance policies. | 1 | $0 |
| 22 | **Operational readiness: on-call, restore drill, external monitor, PITR decision** | `OWNER-OPS-001.md:7` status OPEN; `:18-22` nightly backups failed with `ENOTFOUND` and the workflow uploads only an encrypted artifact (`.github/workflows/backup-database.yml:88,118`); `:32` Option A is solo on-call in school hours with paper dual-running. | `CRON_SECRET`, `SENTRY_DSN` (`deploy/selfhost/.env.example:41,55`); the external monitor points at `/api/v1/health` (`docs/deployment/DEPLOYMENT_GUIDE.md:422`) | Confirm in writing that you are reachable by phone in school hours; run one restore rehearsal on staging; add the uptime monitor; decide PITR later. | 1, 4 | PITR $100/mo optional (June 2026, `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:105-106`) |
| 23 | **MFA enrolment for operator and administrators** | `OWNER-IDENTITY-001.md:7` decided 2026-11-17, Option A: "TOTP MFA is required for platform-operator and school-administrator principals"; `:35` and `:63` confirm two factors each. | Tenant `require_mfa` setting; no env var | At the first staging sign-in, enrol your operator account with two TOTP factors on two devices; confirm the dashboard account has a backup factor. | 4, 5 | TOTP apps $0; hardware tokens **to verify** |
| 24 | **Pause the marketing contact form** | `LB-08-LEGAL-PRIVACY.md:88-98` — the live `/contact` form posts personal data to `POST /contact`, which will answer 503 once the release guard deploys; `:102` Option A pauses it and points calls to action at the listed email. | n/a (marketing UI change, not config) | Merge the prepared marketing change that replaces the form CTAs with `mailto:` and keeps the email visible. | 11 | $0 |
| 25 | **Profile approval receipts (PROFILE-R1, PROFILE-R2)** | `OWNER-DOC-001.md:7` status OPEN; `:13-20` Q2 requires "an owner-signed commit, or the owner's pull-request approval, recording the exact SHA-256" of the profile, `PRODUCT_SPEC.md`, the register and the review record. | n/a | Sign PROFILE-R1 before the governed rebind and PROFILE-R2 after it, on a day other than the TRUST-R1 signing day. | 10, the reconciled K14 review, 21 | $0 |
| 26 | **Reply to the remaining open decision packets** | Open at HEAD: `LB-04-FIRST-SCHOOL-TOPOLOGY.md:7`, `LB-07-SCHOOL-POLICY.md:7`, `LB-08-LEGAL-PRIVACY.md:7`, `LB-26-TELEMETRY.md:7`, `LB-28-HOSTING.md:7`, `LB-29-DOMAIN-DNS.md:7`, `OWNER-API-001.md:7`, `OWNER-ARTIFACT-001.md:7`, `OWNER-COMMERCIAL-001.md:7`, `OWNER-DOC-001.md:7`, `OWNER-EXPORT-001.md:7`, `OWNER-FILE-001.md:7`, `OWNER-INVITE-001.md:7`, `OWNER-OPS-001.md:7`, `OWNER-PROVIDER-001.md:7`, `OWNER-UX-001.md:7`, and the packets in `LB-06-REVIEW-DECISIONS.md:38,78,119,160,209,240,270,300,330,365`. | n/a | Answer each in the format its "How to answer" section specifies, or record a dated owner decision where the packet has lapsed. | — | $0 |

## Notes that change the order

- **Rows 4a–4d are mutually exclusive.** Rows 4a, 4c and 8 belong to the hosted
  path; rows 4b and 4d belong to the self-hosted path. Only one set applies
  after row 1.
- **Rows 15–17 are not launch requirements as the profile stands.** In the
  first-release provider scope there is one email provider and no payment, SMS
  or push provider (`OWNER-PROVIDER-001.md:30`). They are listed because the
  task asks for them, and each states the amendment that would enable it.
- **Rows 18–19 are release 2.** `OWNER_DECISIONS_2026-11-07.md:47` puts native
  apps and the App Store out of v1, and `:62` puts Play Console closed beta in
  release 2. The accounts are included because they are owner-only purchases.
- **Row 11 needs the school's country, which row 21 supplies at onboarding.**
  Until then production holds synthetic data only
  (`OWNER_DECISIONS_2026-11-07.md:61`).
- **Launch-day checks: database password rotation and "old keys are rejected".** On launch day, rotate the database password (a remote connection string was committed in `.claude/settings.local.json` history, 2026-06-03 to 2026-06-23; INV-SEC-086) and every provider key, then confirm that a connection or request with the old password or key is refused.
- **Nothing in this packet is a production change.** It records owner actions;
  it provisions nothing and calls no external service.

## One line per item, in order

1.  Hosting decision — pick and record the production host (blocks 4a–4d).
2.  Domain — register one `.com` (blocks DNS, email domain, HSTS scope).
3.  DNS zone — apex/`www`, `app`, `api`, SPF/DKIM/DMARC records.
4a. Vercel Pro team — three projects, `main` as production, spend cap.
4b. Oracle Always Free VM + Cloudflare account and Tunnel — commercial-terms record already read 2026-11-07.
4c. Supabase Pro organisation — staging and production projects, one region.
4d. Self-host secret generation — `generate-secrets.sh` on the target.
5.  BFF session keys and idle/absolute lifetimes — owner-supplied, no defaults.
6.  Replay, transcript and auth-hook values — owner decisions, no defaults.
7.  Resend account, verified sending domain, sending-only API key.
8.  Supabase Auth custom SMTP pointed at Resend (hosted path only).
9.  Sentry backend project — DSN on the backend only.
10. Release signing authority — offline root key, non-exportable online key, per-manifest receipts.
11. Local counsel engagement — RFQ, then signed engagement letter.
12. Privacy notice, terms and school DPA approved by counsel.
13. Data-protection registrations per country.
14. No-charge controlled-release agreement with the first school, signed before real data.
15. Payment accounts (Stripe, M-Pesa, Airtel, MTN) — only after an OWNER-PROVIDER-001 amendment.
16. Africa's Talking SMS account and sender ID — same amendment.
17. Firebase project for FCM push and the iOS app record — same amendment.
18. Google Play Console plus `brightpath-release.jks` upload keystore.
19. Apple Developer Program plus App Store Connect record (Android first).
20. One named low-end Android test device, bought and recorded.
21. School facts and written policies, captured at onboarding.
22. Operational readiness — on-call confirmation, restore drill, uptime monitor.
23. MFA enrolment — two TOTP factors on two devices.
24. Pause the marketing contact form before the release guard deploys.
25. PROFILE-R1 and PROFILE-R2 signed approval receipts.
26. Reply to the remaining open decision packets.
