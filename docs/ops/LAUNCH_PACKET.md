# BrightPath — Launch Packet: what to buy and sign, with costs and order

> **Who this is for.** The owner, as a non-engineer. It lists every purchase,
> account, signature and owner decision needed before a real school uses
> BrightPath, in the order they should happen.
>
> **Where the facts come from.** Repository files (cited as `path:line`) and
> vendor pages (cited by URL with the date each was read). Every vendor price
> was read on **2026-11-27** unless another date is given. Where a fact could
> not be established, the packet says **NOT ESTABLISHED** and does not guess.
> No `.env` file, credential or secret was read. This packet buys, deploys and
> changes nothing.
>
> **Legal items are a checklist for counsel, not legal advice.**
>
> **Read this first: buy no hosting yet.** The CTO record of the owner's chat
> says the destination is managed services (OWNER-2026-11-19-A) and that no
> hosted Supabase or Vercel is paid for before the platform is ship-ready
> (OWNER-2026-11-27-A). That record is headed "DRAFT — NOT SIGNED"
> (`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md:3,39-70`).
> It is later than the 2026-11-07 entry that left the host open
> (`OWNER_DECISIONS_2026-11-07.md:72`). ADR-002 still says it is "Superseded
> for production by ADR-009" (`ADR-002-BACKEND-HOSTING-VERCEL.md:3`), so the
> ADR text needs the same correction. **All totals below assume path (a):
> Vercel Pro plus Supabase Pro.** Path (b) has its own short total. Section 6
> lists what this packet did not carry.
>
> **"Recorded" and signed.** Many choices below come from the 2026-10-07
> decision record. The owner ratified that record by signed receipt on
> 2026-12-11; the receipt "activates nothing"
> (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07_RATIFICATION_RECEIPT.md:3-12`).
> A later signed receipt or record still wins where the two differ.
>
> **What "v1" means here.** The first release profile is the web portal only,
> for school staff. Native apps and the App Store are out of v1
> (`OWNER_DECISIONS_2026-11-07.md:47`). The recorded provider scope is one email
> provider (Resend) and no payment, SMS, WhatsApp or push provider
> (`docs/product/owner-decisions/OWNER-PROVIDER-001.md:30`;
> `OWNER_DECISIONS_2026-10-07.md:855`). Rows marked *if amended* or
> *release 2* are listed so nothing is missed. They are outside the v1 totals.

---

## 1. Summary

| | |
|---|---|
| **Monthly run-rate (v1, path a)** | **About $99 to $233 a month**, plus usage-based charges (see below). $99 = Vercel Pro $20 + Supabase Pro $25 + staging project about $10 + Resend Pro $20 + Checkly Starter $24 (annual price, monthly equivalent). $233 adds every listed optional upgrade: point-in-time recovery +$100, Small database compute +$5, Sentry Team +$29 (monthly billing). If the Checkly test fails, the fallback Better Stack Responder costs $34 monthly instead of $24, so +$10. Prices exclude VAT/GST. |
| **First-month cost range (cash out)** | **About $363 to $497**, plus usage-based charges. $363 = the $99 lines with Checkly's annual charge (about $288) paid upfront instead of $24; $497 adds the optional upgrades (+$134). With the Better Stack fallback billed monthly instead of Checkly, the range would be about $109 to $243. Five hardware tokens (recorded estimate $275–375, vendor price not verified; §6.2) are outside that range; with them it is about $638 to $872. |
| **Usage-based (not in the totals)** | Vercel use beyond the $20 monthly credit (the scheduled jobs alone cost about $0.10; CPU, memory, data transfer and build minutes are NOT ESTABLISHED). GitHub-hosted CI minutes beyond the included amount (NOT ESTABLISHED). Supabase use beyond the included quotas (the spend cap blocks most of it). Resend beyond 50,000 emails ($0.90 per 1,000). |
| **Unknown monthly items** | GitHub plan: $0 if the account already has a plan that enforces branch rules on a private repository. The GitHub Pro price is NOT ESTABLISHED from an official page. A password manager, if the chosen one is paid: NOT ESTABLISHED (§6.2). |
| **One-time cost (v1)** | **$4.99** (Pushover phone alerts) is the only established one-time price. Recorded estimate, to verify at checkout: about $275–375 for five hardware release tokens (§6.2). Yearly: domain about $10.46–11.17 a year (third-party listings only; the official Cloudflare price is NOT ESTABLISHED). NOT ESTABLISHED: counsel fees, company registration, data-protection registration (Kenya would be KSh 4,000 at the smallest tier; not converted), FIDO2 account keys. |
| **Release 2 (native apps), not in v1** | Google Play $25 one-time (an account is already registered: `docs/LAUNCH_STATUS.md:156`). Apple Developer $99 a year. |
| **Path (b) self-host, for comparison** | Oracle Always Free $0 inside its limits, plus Resend $20 and Checkly $24, so about **$44 a month**, plus Cloudflare Tunnel and R2 costs (NOT ESTABLISHED). The paid-server fallback is Hetzner CPX42 at €59.49–69.99 a month excl. VAT (not converted). ADR-009 estimates 8–15 hours of owner time a month (`ADR-009:113`, an estimate). |
| **Longest lead time** | **Local counsel, and the legal company counsel works for.** No published duration; both are paced by outside parties, and no real school data may be entered until counsel signs off (`docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md:111-115`). Longest **published** wait: a D-U-N-S number, "can take up to 30 days" (Google), needed for organisation app-store accounts (release 2). For v1 the longest published wait is the two-week clean DMARC reporting window before email policy is tightened (`OWNER_DECISIONS_2026-10-07.md:1524`). |
| **First three things to do** | 1. Sign or correct the record that names managed services (OWNER-2026-11-19-A) and record the first school's country (rows 1–2). 2. Confirm or create the legal company, then send the counsel request for quotation (rows 3–4). 3. Register the domain at Cloudflare (row 6). It starts the DNS, email-verification and DMARC clocks. |

---

## 2. Ordered table of every item

Order follows dependencies first, then lead time: decisions and slow outside
processes come before quick self-serve purchases. "v1" = needed for the first
portal launch. Costs are USD unless marked. "NE" = NOT ESTABLISHED.

| # | What | Why | Recommended option | Monthly | One-time | Lead time | Depends on | Exactly what the owner does |
|---|---|---|---|---|---|---|---|---|
| 1 | **Confirm the production host** (v1) | The destination is recorded as managed services but unsigned (`OWNER_DECISIONS_2026-11-19.md:39-50`) | (a) Vercel Pro + Supabase Pro | 0 | 0 | Owner time | — | Sign or correct OWNER-2026-11-19-A, and correct the ADR-002 and ADR-009 status lines. Buy nothing hosted before ship-ready (OWNER-2026-11-27-A). |
| 2 | **Decide the first school's country** (v1) | Sets which laws apply, the database region, registrations and any payment rail (`LB-04-FIRST-SCHOOL-TOPOLOGY.md:7`; `OWNER_DECISIONS_2026-11-07.md:35,60`) | Owner's choice. The code's payment and SMS defaults point to Kenya, but that is not a decision (CLAUDE.md rule 7) | 0 | 0 | Owner time | — | Record the country as a dated decision. Until real data, production holds synthetic data only (`OWNER_DECISIONS_2026-11-07.md:61`). |
| 3 | **Legal company and local bank account** (v1) | Schools, counsel, stores and every payment account need a contracting company. It is still open whether the company named on the privacy page exists (`OWNER_DECISION_QUEUE.md:47`) | A registered company in the first school's country, or an existing company | NE | NE | NE | 2 | Confirm the company exists or incorporate it. Get the tax registration and company documents. Open a business bank account. Put up a real website and a work email on the company domain. |
| 4 | **Engage local counsel** (v1, legal checklist) | Recorded decision LB-08 Option A: local counsel, memo first. No real data until then (`OWNER_DECISION_QUEUE.md:47`; `LB-08-LEGAL-PRIVACY.md:111-115`) | Counsel in the first school's country | NE | NE | NE (externally paced) | 2, 3 | Send the request for quotation with `LB-08-LEGAL-PRIVACY.md` attached. Sign the engagement letter. Ask the questions in §3.6. |
| 5 | **D-U-N-S number** (release 2; start early) | Required for organisation accounts on Apple and Google Play | Free from Dun & Bradstreet | 0 | 0 | Up to 30 days (Google); Apple: up to 5 + 2 business days | 3 | Look the company up with Apple's D-U-N-S lookup. If it is not listed, submit the request with the exact legal name. Do not pay for expediting. |
| 6 | **Domain: one `.com` at Cloudflare Registrar** (v1) | One origin for the portal and its `/api`; email authentication cannot be set on a `vercel.app` name (`LB-29-DOMAIN-DNS.md:17-23`). Recorded as Option A (`OWNER_DECISIONS_2026-10-07.md:1524`); no repo record of purchase | Cloudflare Registrar | 0 | ~10.46–11.17/yr (unofficial) | About 30 seconds | Brand name | Create or secure the Cloudflare account with a passkey or hardware-key MFA. Buy the domain. Turn on DNSSEC and auto-renew, and confirm registrar lock is on. |
| 7 | **DNS zone on Cloudflare Free** (v1) | Records for the portal, marketing, email sender and a CAA record (`OWNER_DECISIONS_2026-10-07.md:1524`) | Cloudflare DNS Free | 0 | 0 | Minutes; up to 72 h to propagate | 6 | Paste the records engineering prepares (hosting, Resend SPF/DKIM/MX, DMARC, CAA allowing `letsencrypt.org`). |
| 8 | **Resend account and verified sending subdomain** (v1) | Recorded email-provider choice; the implemented Resend transport is sandbox-only, not production delivery (`backend/src/communication/email/email-resend-transport.helper.ts:54-74`; configuration names in §3.3) | Resend Free for staging now | 0 | 0 | Usually ~15 min; up to 72 h | 7 | Create the account with MFA. Add `mail.<domain>` and paste the generated records into DNS until it shows Verified. Create sending-only keys for staging and production. |
| 9 | **Role mailboxes (contact@, privacy@, security@, dmarc@)** (v1) | Replace the personal email address shown on the public site (`LB-29-DOMAIN-DNS.md:31`; `OWNER_DECISIONS_2026-10-07.md:1524`) | Cloudflare Email Routing, forwarding to the owner | 0 (price NE) | 0 | Minutes | 7 | Create the four routes and confirm the destination address. Approve the marketing change that removes the personal address. |
| 10 | **DMARC policy** (v1) | Recorded plan: start at `p=none` with reports, move to `p=quarantine` after two clean weeks (`OWNER_DECISIONS_2026-10-07.md:1524`) | DMARC TXT record, reports to a routed mailbox | 0 | 0 | 2 weeks of reports | 8, 9 | Publish the DMARC record. Read the reports for two weeks, or have ops read them, then tighten the policy. |
| 11 | **GitHub plan check** (v1) | The branch ruleset on the private repository needs a qualifying plan (`docs/ops/BRANCHING_STRATEGY.md:72,105`) | Keep the current plan if it qualifies; otherwise GitHub Pro | NE (0 if it qualifies) | 0 | Minutes | — | Open GitHub billing settings and note the plan name. If Free, upgrade. Confirm the "BrightPath protected branches" ruleset shows as enforced. |
| 12 | **GitHub Actions budget for hosted runners** (v1) | Hosted minutes are exhausted (`docs/ops/LOCAL_ACTIONS_RUNNER.md:5`). Deploy, backup and app builds need hosted runners (`:129-176`) | Recorded (G-16): included amount plus a USD 40 monthly budget with stop-usage on | Usage-based, budget USD 40 | 0 | Minutes | 11 | Check Actions usage and the reset date. Keep a valid payment method. Set the product-level Actions budget to USD 40, alerts at 50, 75 and 90 percent, "Stop usage when budget limit is reached" on (`OWNER_DECISIONS_2026-10-07.md:1745`). |
| 13 | **Self-hosted CI runner on the owner's Mac** (already in place) | Runs most non-privileged pull-request checks (`docs/ops/LOCAL_ACTIONS_RUNNER.md:1-8`) | Keep it | 0 | 0 | None | 11 | Keep the Mac awake during CI hours. Keep forking disabled. Never make the repository public while the runner variable is set (`:251-257`). |
| 14 | **Vercel Pro team, one deploying seat** (v1, path a) | Ten scheduled backend jobs run every 1–60 minutes (`backend/vercel.json:11-52`). Hobby allows only daily schedules and is for non-commercial use | Vercel Pro, paid, not the trial | 20 | 0 | Self-serve, minutes | 1, 6 | Upgrade the existing team with a card. Turn off auto-adding committers as paid seats. Create the 3 production projects (from `main`) and 2 staging projects (from `dev`). Set the region (row 17). Fill environment values from the `.env.example` files. |
| 15 | **Vercel spend management** (v1, path a) | Pro usage beyond the $20 credit is uncapped by default | Recorded (LB-28): USD 40 a month, alerts at 50, 75 and 100 percent, project auto-pause off during the observation window | Usage-based | 0 | Minutes | 14 | In Billing > Spend Management, set USD 40 with the three alerts and leave auto-pause off. A pause on a school day is an outage, so this is an alert and not a cap (`OWNER_DECISIONS_2026-10-07.md:1505`). After a month on staging, read Usage and record the real figures. |
| 16 | **Supabase Pro organisation** (v1, path a) | Database and sign-in. Free projects pause after a week idle and have no backups | Supabase Pro, spend cap on | 25 | 0 | Self-serve (NE) | 1 | Create the account with MFA and a backup factor. Create the organisation, upgrade to Pro, add a card, leave the spend cap on. |
| 17 | **Database region and Supabase DPA** (v1, legal checklist) | Region is not recorded; a cross-border transfer analysis is needed (`LB-08-LEGAL-PRIVACY.md:46,57-58`). Supabase lists no African region | Recorded default: London `eu-west-2`, backend in Vercel `lhr1` (`OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md:446`), pending counsel | 0 | 0 | Counsel answer (NE) | 2, 4, 16 | Get counsel's transfer analysis. Record the region. Accept the Supabase DPA and file a copy. Name Supabase and its region in the subprocessor list. |
| 18 | **Supabase staging project (Micro)** (v1, path a) | Staging must mirror production settings (`LB-28-HOSTING.md:34`) | Second Pro project on Micro | ~10 | 0 | Minutes | 16, 17 | Create it in the same region as production and apply the settings in `LB-28-HOSTING.md:34`. |
| 19 | **Supabase production project (Micro)** (v1, path a) | Production database; Micro is covered by Pro's $10 compute credit | Micro, empty until cutover | 0 extra | 0 | Minutes | 16, 17 | Create it in the chosen region with default Micro compute. Leave it empty until cutover (`K14-EXTRACT.md:446`). |
| 20 | **Supabase sign-in email through Resend** (v1, path a) | Supabase's default mailer reaches only team members, 2 messages an hour | Resend SMTP on the same sender | 0 | 0 | Minutes | 8, 18, 19 | In each project's Auth settings, enter the Resend SMTP details and sender. Raise the 30-per-hour limit. Send one test invitation and one recovery email. |
| 21 | **Sign-in MFA settings** (v1) | TOTP MFA is required for the operator and school administrators (`OWNER-IDENTITY-001.md:35,63`) | TOTP only; phone/SMS sign-in off | 0 | 0 | Minutes | 18, 19 | Turn on TOTP in both projects. Enrol your operator account with two TOTP factors on two devices. Keep phone sign-in off. |
| 22 | **Backups: off-site copy, restore drill, PITR decision** (v1) | Nightly backups have failed since 2026-09-12 (`OWNER-OPS-001.md:18-22`). Supabase daily backups cannot be downloaded and exclude stored files | Pro daily backups, no PITR yet; encrypted dump to an off-site bucket | 0 (PITR +100 optional) | 0 | NE | 19 | Point the backup at the new project. Set the `BACKUP_AGE_RECIPIENT` variable and keep the private key offline (`.github/workflows/backup-database.yml:91-125`). Create an off-site bucket. Run one restore drill on staging and record the time it took. Record the PITR decision. |
| 23 | **Web session keys and lifetimes** (v1) | No defaults; unset values refuse boot (`backend/.env.example:93-113`) | Owner-generated keys | 0 | 0 | Same day | 14 | Choose the idle and absolute session lifetimes. Generate the keys offline and paste them once into the host's secret store. |
| 24 | **Retention and auth-hook values** (v1) | "NO decided value and no default"; unset refuses writes (`deploy/selfhost/.env.example:97-111`) | Owner decides each value | 0 | 0 | Owner time | 23 | Decide each value and record the decision next to the number. |
| 25 | **Sentry error reports, backend only** (v1) | The backend sends crash reports only when `SENTRY_DSN` is set (`backend/src/common/monitoring/sentry.service.ts:5-11`). Portal Sentry stays off (`apps/portal/.env.example:22`) | Sentry Developer (free) | 0 (Team 26–29) | 0 | Minutes | 14, LB-26 | Create the organisation with MFA and one Node project. Put the DSN only in the backend's environment. Set alert rules to reach you. |
| 26 | **Uptime monitor, login canary, phone alerts** (v1) | Recorded: Checkly plus Pushover; "A free tier is not used to watch a live school" (`OWNER_DECISIONS_2026-10-07.md:1411`) | Checkly Hobby on staging, Starter for production; Pushover | 24 (≈288/yr upfront) | 4.99 | Minutes | 6, 14 | Create Checkly on Hobby and run the capability test. Buy and install Pushover. Before go-live, upgrade to Starter (annual card charge). Switch to Better Stack Responder ($29–34) if the test fails. |
| 27 | **Upgrade Resend to Pro** (v1) | Free caps at 100 emails a day; the recorded decision says no free tier for production (`OWNER_DECISIONS_2026-10-07.md:855`). This commercial plan choice does not admit the runtime transport (§3.3) | Resend Pro 50,000 | 20 | 0 | Minutes | 8 | Upgrade before the first production invitation. |
| 28 | **Privacy notice, terms, school DPA** (v1, legal checklist) | Repo templates are "generic and unreviewed"; live pages claim things that are not enabled (`LB-08-LEGAL-PRIVACY.md:65-75`) | Drafted or approved by local counsel | 0 | NE | NE | 4 | Approve counsel's versions. Sign the DPA with each school before any real data. |
| 29 | **Data-protection registration** (v1, legal checklist) | Registration duties depend on the country (see §3.6) | As counsel directs | 0 | Kenya KSh 4,000 (micro/small); others NE | NE | 2, 3, 4 | File the registration counsel confirms, pay the fee and diarise the renewal. |
| 30 | **First-school controlled-release agreement** (v1) | One written agreement on scope, data, support, the observation window and exit (`OWNER-COMMERCIAL-001.md:19`) | No-charge agreement reviewed by counsel | 0 | Counsel fees NE | NE | 4, 28 | Send the term sheet to counsel. Sign before any real data. |
| 31 | **Pause the marketing contact form** (v1) | The form posts personal data to an endpoint that will refuse it (`LB-08-LEGAL-PRIVACY.md:88-102`) | Replace with email links | 0 | 0 | Same day | 9 | Approve the prepared marketing change. |
| 32 | **Release-signing keys** (v1) | Activation needs an offline root key and a non-exportable online key (`OWNER-RELEASE-001.md:56-61`; `ADR-007-SIGNED-RELEASE-AUTHORITY.md:385-392`) | Five YubiKey 5-series tokens (LB-10-D10-2). No AWS KMS key: superseded (§6.2) | 0 | About 275-375 (recorded estimate, verify) | NE | 1 | Buy the tokens, run the acceptance test and the key ceremony offline, and record one owner receipt per release step. |
| 33 | **Profile approval receipts** (v1) | Owner-signed record of the exact profile digests (`OWNER-DOC-001.md:15-17`) | — | 0 | 0 | Owner time | 32 | PROFILE-R1 is signed (`docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:3`). PROFILE-R2 is not: sign it only after the governed rebind, on the final bytes (§6.4). |
| 34 | **School facts and written policies** (v1) | BrightPath encodes the school's rules and "must not invent them" (`LB-07-SCHOOL-POLICY.md:14-15`) | Captured at onboarding | 0 | 0 | NE | 2 | At onboarding, collect the legal name, country, term dates and contacts, then the written assessment, attendance and finance policies. |
| 35 | **On-call confirmation** (v1) | Option A: solo on-call in school hours with paper registers kept in parallel (`OWNER-OPS-001.md` Recommendation) | — | 0 | 0 | Owner time | 26 | Confirm in writing that you can be reached by phone in school hours. |
| 36 | **Launch-day key rotation** (v1) | A remote database connection string was committed in `.claude/settings.local.json` history, 2026-06-03 to 2026-06-23 (`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:7519`, INV-SEC-086) | — | 0 | 0 | Same day | 14, 19 | Rotate the database password and every provider key, then confirm the old ones are refused. |
| 37 | **Close the decision packets still headed OPEN** (v1) | These files in `docs/product/owner-decisions/` still carry an OPEN status header: `LB-04-FIRST-SCHOOL-TOPOLOGY.md`, `LB-06-REVIEW-DECISIONS.md`, `LB-07-SCHOOL-POLICY.md`, `LB-08-LEGAL-PRIVACY.md`, `LB-26-TELEMETRY.md`, `LB-28-HOSTING.md`, `LB-29-DOMAIN-DNS.md`, `OWNER-API-001.md`, `OWNER-ARTIFACT-001.md`, `OWNER-DOC-001.md`, `OWNER-EXPORT-001.md`, `OWNER-FILE-001.md`, `OWNER-OPS-001.md`, `OWNER-PROVIDER-001.md`, `OWNER-UX-001.md`. The ratified 2026-10-07 record holds DECIDED entries on their questions, and later records change some of them | — | 0 | 0 | Owner time | — | Have engineering update each header to point at its entry. Answer only the facts still missing (school identity, written school policies). |
| 38 | **Test phone for performance measurement** (v1: none to buy) | v1 measures on the owner's Android phone (`OWNER_DECISIONS_2026-11-07.md:62`). `OWNER-UX-001.md:50` says to buy one when measurement starts | Owner's phone for v1; buy a low-end model for release 2 | 0 | NE | — | — | Record the phone model with the results. |
| 39 | **M-Pesa (Safaricom Daraja) Paybill or Till** (*if amended*) | Integrated in code (`backend/.env.example:75-83`), but out of v1 scope | Direct Daraja on a Paybill, if Kenya | Usage-based (Till ≤0.55%, cap KSh 200) | NE | NE; unofficial 2–6 weeks | 2, 3, amendment | Apply to Safaricom, set up the business portal and Daraja accounts, test in sandbox, then Go Live. Store the keys only in the host's secret store. |
| 40 | **Card payments (Stripe, as coded)** (*if amended*) | Integrated (`backend/.env.example:72-73`) | Defer; confirm a company can hold a direct Stripe account first | Usage-based (US list 2.9% + $0.30) | NE | NE | 3, amendment | Decide whether cards are in scope. If yes, confirm which company and country Stripe will accept. |
| 41 | **Paystack or Flutterwave** (*later*) | Named in config only; no working integration (`supabase/functions/initiate-card-payment/index.ts:1-8`) | Not for v1 | Usage-based | NE | NE | Engineering work | Nothing for v1. |
| 42 | **MTN MoMo production access** (*if amended*) | Integrated (`supabase/functions/initiate-mtn-payment`, `supabase/functions/mtn-webhook`) | Only for an MTN market | NE | NE | NE | 2, 3, amendment | Register on the MoMo developer portal, submit company documents and the contract, wait for vetting. |
| 43 | **Airtel Money production access** (*if amended*) | Integrated (`supabase/functions/initiate-airtel-payment`, `supabase/functions/airtel-webhook`) | Optional second rail | NE | NE | NE | 3, amendment | Register, submit documents, whitelist server addresses. |
| 44 | **Africa's Talking SMS** (*if amended*) | The only SMS sender wired (`backend/src/communication/sms/sms-provider-decision-gate.helper.ts:24-25`) | Africa's Talking prepaid | Usage-based (KES 0.8/SMS Safaricom, Basic tier) | Sender ID NE | NE | 3, amendment | Create the account in the company's name, top up, apply for a sender ID. |
| 45 | **WhatsApp Business Platform** (*if amended*) | Integrated in edge functions (`supabase/functions/send-whatsapp`) | Optional; start Meta business verification early if wanted | Usage-based (rates NE) | NE | NE | 3, amendment | Create the Meta business portfolio, verify a dedicated number and the business, submit message templates. |
| 46 | **Google Play Console** (*release 2*) | Ships the Android app; an account exists with no app (`docs/LAUNCH_STATUS.md:156`) | Organisation account | 0 | 25 (may be paid already) | Up to 30 days (D-U-N-S) + up to 5 days; personal accounts: 14-day closed test | 5 | Check the account type and creation date. Either open an organisation account or plan a closed test with 12+ testers for 14 days. |
| 47 | **Apple Developer Program + push key** (*release 2*) | Ships the iOS app; enrolment "unverified" (`docs/LAUNCH_STATUS.md:158`) | Organisation membership | ≈8.25 (99/yr) | 0 | NE | 3, 5 | Enrol as the organisation and pay $99. Create the push key (.p8) and store it at once; it downloads only once. Upload it to Firebase. |
| 48 | **Firebase Cloud Messaging (push)** (*release 2*) | Backend push needs three `FIREBASE_*` values (`backend/src/notifications/notification-push.service.ts:46-48`) | FCM, free | 0 | 0 | Immediate | 46, 47 | Confirm the Firebase project is owned by your account. Create a service-account key and set the three values in the backend's secrets. Restrict the Android key (`docs/OWNER_ACTIONS.md:34-43`). |
| 49 | **App signing keys custody** (*release 2*) | The keystore is the app's permanent identity (`docs/OWNER_STORE_SUBMISSION_RUNBOOK.md:1-15`) | Play App Signing; owner holds the upload key | 0 | 0 | Same day | 46, 47 | Create the upload keystore, back it up in two places, set the four CI secrets (`:29-34`). |
| 50 | **Store privacy forms and account deletion page** (*release 2*) | Both stores require privacy answers and a deletion path | Fill from counsel's data list; public deletion request page | 0 | 0 | Hours | 28, 46, 47 | Answer the Play Data safety and Apple App Privacy forms. Approve the public deletion-request page. |
| 51 | **Cyber / tech E&O insurance** (optional) | Schools may ask for it; no repo document requires it | Quote after the company and DPA terms are settled | NE | NE | NE | 3, 28 | Optional: ask a broker for a quote. |
| 52 | **Self-host path: Oracle + Cloudflare** (*path b only*) | One Oracle VM plus Cloudflare Tunnel and Pages (`ADR-009:47-54`) | Not recommended for v1 | 0 inside limits; Tunnel/R2 NE | 0 | Immediate account; capacity not guaranteed (`ADR-009:94`) | 1 = (b), 6 | Only if (b): check Oracle Arm capacity in the home region before creating the account (the region cannot be changed). Create the Cloudflare Tunnel, Pages and R2. Run `deploy/selfhost/generate-secrets.sh` on the server. |

**Mutually exclusive rows.** Rows 14–16 and 18–20 belong to path (a); row 52
replaces them on path (b).

---

## 3. Details by area

### 3.1 Hosting and CI

**Host decision (row 1).** The deploy configuration checked into the repo
targets Vercel: `backend/vercel.json:1-54`, `apps/portal/vercel.json`,
`apps/marketing/vercel.json` and the root `vercel.json`. Path (b) needs code
work that ADR-009 lists as unfinished (a long-running server start and the
`SCHEDULER_MODE=host-cron` scheduler, `ADR-009:105`). It also has no SLA and
Oracle may reclaim an instance it judges idle (`ADR-009:92-95`). That is why
(a) is recommended.

**Vercel Pro (row 14).**
- Hobby: $0; "personal or non-commercial use" only (Vercel Terms §4,
  https://vercel.com/legal/terms); schedules no more often than "Once per day",
  and more frequent schedules "will fail during deployment"
  (https://vercel.com/docs/cron-jobs/usage-and-pricing); see also
  https://vercel.com/docs/plans/hobby. All read 2026-11-27.
- Pro: "$20/month Pro platform fee, 1 deploying team seat included, $20/month
  in usage credit". Extra Owner or Member seats are $20/month each; Viewer
  seats are free. Prices exclude VAT/GST. Password Protection is $20/month per
  project (https://vercel.com/docs/plans/pro-plan, read 2026-11-27).
- Pro trial: 14 days or until usage caps are hit, one per account
  (https://vercel.com/docs/plans/pro-plan/trials, read 2026-11-27). Do not
  launch on it.
- Enterprise: custom price (https://vercel.com/pricing, read 2026-11-27).
- Correction to older repo text: a 300-second function limit and 1024 MB memory
  (`backend/vercel.json:5-9`) also fit on Hobby
  (https://vercel.com/docs/functions/limitations, read 2026-11-27). The
  schedules and the commercial-use rule are what force Pro.
- The deploy workflows use Vercel's Git integration and reference no Vercel
  token (`.github/workflows/deploy-production.yml:35`), so no Vercel API token
  needs to be created for CI.

**Vercel usage (row 15).** On-demand rates: function invocations $0.60 per
million; Active CPU from $0.128 an hour; provisioned memory from $0.0106 per
GB-hour; data transfer priced by region
(https://vercel.com/docs/limits/fair-use-guidelines, read 2026-11-27). Builds
from $0.0035 per CPU minute
(https://vercel.com/docs/builds/managing-builds, read 2026-11-27). The
scheduled jobs make about 160,560 calls a month (3 jobs every minute = 129,600;
3 every 5 minutes = 25,920; 1 every 15 minutes = 2,880; 3 hourly = 2,160, from
`backend/vercel.json:11-52`), about $0.10. Vercel's default spend notification
is at $200 per billing cycle, and it can pause projects at 100% of a budget
(https://vercel.com/docs/plans/pro-plan, read 2026-11-27).

**GitHub plan (row 11).** Free: $0, "unlimited private repositories with a
limited feature set"; protected branches on private repositories are a Pro
feature (https://docs.github.com/en/get-started/learning-about-github/githubs-plans,
read 2026-11-27). Team: $4 per user a month, with repository rules for private
repositories (https://github.com/pricing, read 2026-11-27). Pro's price is not
shown on either page: NOT ESTABLISHED. The repository is owned by a personal
account (observed with `gh api` on 2026-11-27); the plan name was not returned.

**GitHub Actions (rows 12–13).** Included monthly for private repositories:
Free $12 of compute, Pro $18, Team $18. Per minute: Linux 2-core $0.006, macOS
$0.062 (https://docs.github.com/en/billing/concepts/product-billing/github-actions,
read 2026-11-27, via a page summary). Budgets stop usage only if "Stop usage
when budget limit is reached" is chosen
(https://docs.github.com/en/billing/how-tos/set-up-budgets, read 2026-11-27).
Self-hosted runner use "remains free"; a $0.002-a-minute fee announced for
2026-03-01 was postponed
(https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/,
status from search results, read 2026-11-27). Jobs that must stay on hosted
runners include deploys, the nightly backup, Android and iOS builds, CodeQL and
Lighthouse (`docs/ops/LOCAL_ACTIONS_RUNNER.md:129-176`).

### 3.2 Database, sign-in and storage (Supabase)

- **Plans** (https://supabase.com/pricing and
  https://supabase.com/docs/guides/platform/billing-on-supabase, read
  2026-11-27). Free: $0; projects pause after one week inactive; no automatic
  backups. Pro: "from $25" a month, including 100,000 monthly active users,
  8 GB disk, 250 GB egress, 100 GB file storage, a $10 compute credit, 7 days
  of daily backups, custom SMTP and a spend cap on by default. Team: "from $599".
- **Compute** (https://supabase.com/docs/guides/platform/compute-and-disk, read
  2026-11-27): Micro ~$10/month, Small ~$15, Medium ~$60, Large ~$110. Compute
  is not covered by the spend cap
  (https://supabase.com/docs/guides/platform/cost-control, read 2026-11-27).
- **Staging alternative:** a branch costs $0.01344 an hour, about $9.80 for a
  full month (pricing page). A second project is recommended because it is a
  persistent environment (`LB-28-HOSTING.md:34`).
- **Regions:** 17 listed, none in Africa (London, Ireland, Paris, Frankfurt,
  Mumbai and others; https://supabase.com/docs/guides/platform/regions, read
  2026-11-27). The Supabase DPA includes EU Standard Contractual Clauses, and
  accepting it "shall have the same effect as signing the SCCs"
  (https://supabase.com/legal/dpa, clause 12.2, read 2026-11-27). Portal and
  marketing are set to `iad1` (US East) in `apps/portal/vercel.json:6` and
  `apps/marketing/vercel.json:5`; `backend/vercel.json` sets no region.
- **Backups (row 22):** daily backups "can't be downloaded" and "do not
  include objects you store via the Storage API". PITR: 7 days ~$100/month,
  14 days ~$200, 28 days ~$400, and it replaces daily backups
  (https://supabase.com/docs/guides/platform/backups, read 2026-11-27).
  Off-site targets: Cloudflare R2 $0.015 per GB-month, first 10 GB free
  (https://developers.cloudflare.com/r2/pricing/); Backblaze B2 from $6.95 per
  TB a month, first 10 GB free (https://www.backblaze.com/cloud-storage/pricing);
  both read 2026-11-27. The recorded decision is a 24-hour recovery point with
  paper registers kept in parallel and PITR later (`OWNER-OPS-001.md`
  Recommendation). The workflow now encrypts the dump with `age` before upload
  and refuses to run without `BACKUP_AGE_RECIPIENT`
  (`.github/workflows/backup-database.yml:91-125`). `OWNER-OPS-001.md:20-22` and
  `LB-08-LEGAL-PRIVACY.md:49` still describe it as unencrypted; that text is
  out of date.
- **Sign-in email (row 20):** the default mailer reaches only project team
  members at "2 messages per hour"; with custom SMTP "a low rate-limit of 30
  messages per hour is imposed", adjustable
  (https://supabase.com/docs/guides/auth/auth-smtp, read 2026-11-27).
- **MFA (row 21):** phone MFA is $75/month for the first project and $10 per
  extra project (pricing page). Not recommended. The pricing page shows no TOTP
  charge; that TOTP is free is not stated explicitly.
- **Do not buy:** custom Supabase domain ($10/month per project) or IPv4
  add-on ($4/month); the backend can use the shared pooler, which "Always uses
  an IPv4 address"
  (https://supabase.com/docs/guides/platform/manage-your-usage/ipv4, read
  2026-11-27).
- **Self-host alternative (row 52):** Oracle Always Free Arm: 2 OCPU and 12 GB
  equivalent, 200 GB block storage, 10 TB outbound a month, $0; idle instances
  may be reclaimed
  (https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm,
  read 2026-11-27). Oracle has Johannesburg and Casablanca regions
  (https://docs.oracle.com/en-us/iaas/Content/General/Concepts/regions.htm,
  read 2026-11-27). The compose file's memory limits add up to about 10.7 GB
  (`deploy/selfhost/docker-compose.yml`). Paid fallback: Hetzner CPX42 (8 vCPU,
  16 GB) €59.49 (Helsinki) to €69.99 (Nuremberg) a month excl. VAT, no African
  location (https://www.hetzner.com/cloud/regular-performance/, read
  2026-11-27). Cloudflare Pages Free: 500 builds a month
  (https://developers.cloudflare.com/pages/platform/limits/, read 2026-11-27).
  Most self-host steps are untested on a real server
  (`deploy/selfhost/README.md:5,7`).

### 3.3 Domain, DNS, certificates, email and monitoring

- **Domain (row 6):** Cloudflare Registrar sells at cost with free DNSSEC and
  WHOIS redaction (https://www.cloudflare.com/products/registrar/). Domains
  registered there must use Cloudflare nameservers, and there is a 60-day
  transfer lock after registration
  (https://developers.cloudflare.com/registrar/faq/). The official `.com` price
  is not shown; third-party listings give $10.46–11.17 a year
  (https://www.whtop.com/plans/cloudflare.com/135912,
  https://domainoffer.net/tld/com/cloudflare). All read 2026-11-27. The
  decision's own deadline of 2026-10-30 has passed
  (`OWNER_DECISIONS_2026-10-07.md:1530`).
- **Hostname plan (rows 6–7):** `app.<domain>` serves the portal and its
  same-origin `/api`; the apex and `www` serve marketing; `api.<domain>` is
  reserved for non-browser clients; mail is sent from a sending subdomain
  (`LB-29-DOMAIN-DNS.md:37`; `OWNER_DECISIONS_2026-10-07.md:1524`). The
  recorded HSTS plan is `max-age=31536000` without `includeSubDomains` or
  `preload` until the subdomain inventory is complete.
- **DNS (row 7):** Cloudflare Free includes DNS and Universal SSL; Pro is
  $20/month billed annually (https://www.cloudflare.com/plans/network-cdn/,
  read 2026-11-27). Not needed.
- **Certificates:** Vercel issues and renews Let's Encrypt certificates
  automatically; no separate charge is stated
  (https://vercel.com/docs/domains/working-with-ssl, read 2026-11-27). Do not
  buy a commercial certificate.
- **Resend (rows 8, 27)** (https://resend.com/pricing, read 2026-11-27): Free
  $0, 3,000 a month, 100 a day. Pro $20 for 50,000 a month or $35 for 100,000,
  overage $0.90 per 1,000. Scale from $90. Domain verification usually about
  15 minutes, up to 72 hours (https://resend.com/docs/add-a-domain, read
  2026-11-27). **Configuration names are resolved from backend source below;
  runtime limits and production admission remain open (question 49).**
- **Role mailboxes (row 9):** Cloudflare Email Routing forwards inbound mail
  only; "Available on Free and Paid plans", but no price is stated
  (https://developers.cloudflare.com/email-routing/, read 2026-11-27). If
  replies must come from the domain: Zoho Mail Lite $1 per user a month billed
  annually (https://www.zoho.com/mail/zohomail-pricing.html) or Google
  Workspace Business Starter $7 (https://workspace.google.com/pricing), both
  read 2026-11-27.
- **Sentry (row 25)** (https://sentry.io/pricing/, read 2026-11-27): Developer
  free, 5,000 errors a month, 1 user. Team $29 monthly or $26 billed annually.
  Business $89 or $80. The LB-26 packet still shows OPEN
  (`LB-26-TELEMETRY.md:7`), while the 2026-10-07 record lists backend Sentry as
  a subprocessor (`OWNER_DECISIONS_2026-10-07.md:1978`).
- **Monitoring (row 26):** Checkly Hobby $0 (10 monitors, no SMS or phone);
  Starter $24 a month billed annually (50 monitors, 1-minute checks, 100 SMS);
  Team $64 (https://www.checklyhq.com/pricing/). Pushover $4.99 one-time per
  platform (https://pushover.net/pricing). Better Stack Responder $34 monthly
  or $29 yearly, with phone and SMS (https://betterstack.com/pricing). All read
  2026-11-27.

#### Email configuration names — source resolution for question 49

**Roadmap item 50, task L: names only.** Source inspected at
`5ffa0132fdea2b6b1c4bfa26911a780f1cbb98e1` on 2026-12-07. This resolves the
names subquestion in §4 question 49 and clarifies ordered-table rows 8 and 27;
it does not complete those purchase/setup rows, row 20 (hosted Auth SMTP), or
roadmap item 50 as a whole. No preflight, register or requirement row is marked
met by this documentation change.

| Purpose                              | Canonical runtime names and behaviour                                                                                                                                                                                                                                                                                                                                                                                                              | Source reader / consumer                                                                                                                                                                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Select the sandbox Resend transport  | `EMAIL_TRANSPORT` must equal `resend` exactly. It is not selected by `TRANSACTIONAL_MAIL_PROVIDER`.                                                                                                                                                                                                                                                                                                                                                | `isResendTransportSelected`, `backend/src/communication/email/email-resend-transport.helper.ts:30-32,54-57`                                                                                                                                          |
| Supply the Resend credential         | `RESEND_API_KEY`; missing, empty or whitespace-only gives no transport configuration. Explicit Resend selection with no usable key rejects without falling back to SMTP. No key value is recorded here.                                                                                                                                                                                                                                            | `resendTransportConfig`, `backend/src/communication/email/email-resend-transport.helper.ts:67-74`; `SystemEmailSinkProvider.initiate`, `backend/src/communication/email/system-email/system-email-provider.adapter.ts:98-109`                        |
| Set the system identity sender       | `SYSTEM_EMAIL_SENDER` is a required single bare mailbox. The system envelope uses the admitted policy sender, not the generic sender fallback.                                                                                                                                                                                                                                                                                                     | `loadSystemEmailPolicy`, `backend/src/communication/email/system-email/system-email-config.helper.ts:53,164-167`; `buildSystemEnvelope`, `backend/src/communication/email/system-email/system-email-envelope-helper.ts:87-93`                        |
| Set the generic email sender default | For non-system dispatch: explicit `options.from`, otherwise `MAIL_FROM`, then `EMAIL_FROM`, then the fixed code fallback. These are not aliases for `SYSTEM_EMAIL_SENDER` or `TRANSACTIONAL_MAIL_FROM`, and a default sender does not authorize delivery.                                                                                                                                                                                          | `EmailSenderService`, `backend/src/communication/email/email-sender.service.ts:47-50,57-64,97-104`                                                                                                                                                   |
| Admit the system-email policy        | `SYSTEM_EMAIL_ENABLED` must equal `true` exactly; also required: `SYSTEM_EMAIL_NAMESPACE`, `SYSTEM_EMAIL_PROVIDER_ACCOUNT`, `SYSTEM_EMAIL_APPROVED_ORIGINS`, `SYSTEM_EMAIL_TEMPLATE_VERSIONS`, `SYSTEM_EMAIL_MAX_PAYLOAD_BYTES`, `SYSTEM_EMAIL_FINGERPRINT_KEY`, `SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS`, and every purpose ceiling listed below. `SYSTEM_EMAIL_PROVIDER_ACCOUNT` is policy metadata, not the transport selector or API credential. | `SYSTEM_EMAIL_ENV` / `loadSystemEmailPolicy`, `backend/src/communication/email/system-email/system-email-config.helper.ts:27-43,137-203,223-244`                                                                                                     |
| Set every purpose ceiling            | `SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK`, `SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK`, `SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK`, `SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE`, `SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE`. No purpose has a default.                                                                                                                                                                                                   | `systemEmailCeilingEnv` / `loadSystemEmailPolicy`, `backend/src/communication/email/system-email/system-email-config.helper.ts:41-43,191-221`; purpose catalogue, `backend/src/communication/email/system-email/system-email-issuance.types.ts:8-14` |
| Use the local SMTP catcher instead   | `MAIL_SINK_ENABLED` must equal `true` exactly, with valid `SMTP_HOST` and `SMTP_PORT`; `SMTP_USER` and `SMTP_PASS` are optional, with authentication supplied only for a configured user. This is the local sink, not hosted Supabase Auth SMTP (row 20), and is not a fallback after explicit Resend selection fails.                                                                                                                             | `smtpSinkConfig`, `backend/src/communication/email/email-smtp-sink.helper.ts:46-60`; provider branch, `backend/src/communication/email/system-email/system-email-provider.adapter.ts:98-109`                                                         |

**Decision vocabulary is not an environment alias.** The recorded
`OWNER-PROVIDER-001` decision names `TRANSACTIONAL_MAIL_PROVIDER=resend` and
`TRANSACTIONAL_MAIL_FROM`
(`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:855,861`). The
selector and sender readers cited above instead consume `EMAIL_TRANSPORT`,
`SYSTEM_EMAIL_SENDER`, `MAIL_FROM` and `EMAIL_FROM`; do not treat the decision's
names as working configuration aliases. The recorded staging/free versus
production/paid plan choice (row 27) is a commercial decision, not a selector,
issuance budget or permission to send. The decision record itself enables
nothing without its signed receipts
(`docs/product/owner-decisions/OWNER_DECISION_QUEUE.md:13-17`). No price or
account status is re-established by this source-only update.

**Sandbox transport is not production enablement.** The system provider requires
an explicit development/test runtime
(`backend/src/communication/email/system-email/system-email-provider.adapter.ts:87-109`).
The release-runtime predicate restricts any other `NODE_ENV`, `VERCEL=1`, or any
defined `VERCEL_ENV`
(`backend/src/common/guards/release-admission.guard.ts:174-187`;
`backend/src/common/runtime-environment.ts:10-14`). With Resend selected, the
boot guard throws in a restricted runtime and its config reader returns null
(`backend/src/communication/email/email-resend-transport.helper.ts:59-74`); the
SMTP sink has the corresponding guard
(`backend/src/communication/email/email-smtp-sink.helper.ts:36-51`). Both boot
guards are called by `EmailSenderService`
(`backend/src/communication/email/email-sender.service.ts:43-46`). Buying a plan
or setting these names does not remove those restrictions.

**Runtime values are still unapproved here.** No production value is supplied or
approved for the payload ceiling, issuance window, per-purpose ceilings, sender,
origins, templates, namespace, provider-account binding or fingerprint key. Code
validation bounds are not recommended limits or production defaults
(`backend/src/communication/email/system-email/system-email-config.helper.ts:4-14,46-54,191-221`).
The policy loader denies disabled, missing, invalid and release-restricted
configuration; the wiring reads it again for each initiation
(`backend/src/communication/email/system-email/system-email-config.helper.ts:137-148,205-221`;
`backend/src/communication/email/system-email/system-email-wiring.helper.ts:36-51`;
module integration, `backend/src/communication/email/email.module.ts:58-69`).
Owner-approved runtime values, provider/release admission and a separately
authorized delivery rehearsal remain outside this names-only resolution.

**Local evidence (task L; not a release receipt).** Evidence is retained in this
file to keep the change scoped to `docs/ops/LAUNCH_PACKET.md`. The source commit
above was returned by `git rev-parse HEAD` before edits. No `.env` file was
read, no network/provider call or Docker command was run, and no runtime
configuration or production state was changed. Focused transport tests use
mocked HTTP/SMTP and fixture databases; they do not prove actual mail delivery,
account setup, approved limits or release readiness.

From `backend/`, the focused command was:

```sh
env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR" NODE_ENV=test NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules" ./node_modules/.bin/jest --runTestsByPath src/communication/email/email-resend-transport.helper.spec.ts src/communication/email/email-smtp-sink.helper.spec.ts src/communication/email/email-sender.service.spec.ts src/communication/email/email-system-dispatch.spec.ts src/communication/email/system-email/system-email-config.helper.spec.ts src/communication/email/system-email/system-email-provider.adapter.spec.ts src/communication/email/system-email/system-email-wiring.helper.spec.ts --maxWorkers=3
```

Observed in this session: `Test Suites: 7 passed, 7 total`,
`Tests:       92 passed, 92 total`, `Snapshots:   0 total`;
`FOCUSED_EMAIL_EXIT_CODE=0`. The suites exercise exact transport selection,
missing-key non-delivery without fallback, sender precedence, system-context
dispatch, required policy variables, the kill switch and restricted-runtime
denial. These are focused unit results, not canonical backend coverage,
typecheck/build evidence or preflight closure.

Additional local checks ran from the repository root with the environment
cleared by `env -i HOME="$HOME" PATH="$PATH" TMPDIR="$TMPDIR"`:

- `node scripts/check-spec-traceability.mjs`: `PASS`;
  `SPEC_TRACEABILITY_EXIT_CODE=0`. Reported:
  `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`.
- `node scripts/check-tenancy-invariants.mjs`: `TENANCY_INVARIANTS_EXIT_CODE=0`.
  Reported:
  `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned`.
  This matches its existing debt ratchet; it is not a zero-findings claim.
- `node scripts/check-openapi-breaking.mjs`:
  `PASS: openapi backward compatible (1407 released paths, 1740 operations, 869 reviewed exception(s))`;
  `OPENAPI_BREAKING_EXIT_CODE=0`.
- `node scripts/check-openapi-response-schemas.mjs`:
  `PASS: 3196 operations / 3146 success responses; 1361 schema omissions (exact baseline sealed)`;
  `OPENAPI_RESPONSE_SCHEMAS_EXIT_CODE=0`. Existing omissions remain recorded
  debt, not a complete-response-schema claim.
- `node scripts/check-openapi-freshness.mjs`, with the same cleared environment
  plus
  `NODE_PATH="$PWD/backend/node_modules:$PWD/node_modules/.pnpm/tslib@2.8.1/node_modules"`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `OPENAPI_FRESHNESS_EXIT_CODE=0`. The export is isolated outside the repository
  by the checker; this is not a production deployment or a canonical backend
  coverage receipt.

### 3.4 Payments and messaging (outside v1 unless OWNER-PROVIDER-001 is amended)

The recorded v1 decision has no payment, SMS, WhatsApp or push provider; fees
are recorded manually (`OWNER_DECISIONS_2026-10-07.md:855`). The code only
accepts a payment for an exact provider, country, currency, merchant account
and environment (`backend/src/finance/finance-provider-decision-gate.helper.ts:15-30`),
so every rail needs a real merchant account in a real company.

- **M-Pesa (row 39):** Business Till: at most 0.55% per collection, capped at
  KSh 200, free at KSh 200 and below
  (https://www.safaricom.co.ke/main-mpesa/for-your-business/business-till, read
  2026-11-27 through a search snippet only, because the page returned HTTP
  403). The older repo figure of about 0.5% (`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md:120`)
  is out of date. Paybill rates: NOT ESTABLISHED. A short-term Paybill lasts at
  most 6 months and is processed within 24 hours (Safaricom FAQ, snippet, read
  2026-11-27). Daraja go-live: unofficial guides say a registered Kenyan
  company, tax compliance, company documents and a signed go-live letter, and
  about 2–6 weeks
  (https://dev.to/msnmongare/how-to-go-live-with-m-pesa-daraja-api-production-environment-4h96,
  read 2026-11-27, unofficial). `docs/LAUNCH_RUNBOOK.md:62` says payment keys
  are "still sandbox".
- **Stripe (row 40):** US list price 2.9% + $0.30 per domestic card, +1.5%
  international, +1% currency conversion (https://stripe.com/pricing). Stripe's
  global page lists Côte d'Ivoire, Ghana, Kenya, Nigeria and South Africa as
  "Extended network" with links to Paystack (https://stripe.com/global). Both
  read 2026-11-27. Whether an African company can open a direct Stripe account
  that works with this code is NOT ESTABLISHED.
- **Paystack / Flutterwave (row 41):** Paystack Kenya 2.9% local cards, 3.8%
  international, 1.5% M-Pesa (https://paystack.com/blog/news-updates/kenya,
  snippet). Flutterwave Kenya 2.9% mobile money, 3.2% local cards, 4.8%
  international, KES 100 per transfer (https://flutterwave.com/ke/pricing). Both
  read 2026-11-27. Neither is integrated.
- **MTN MoMo (row 42) and Airtel Money (row 43):** sandbox access is public
  (https://momodeveloper.mtn.com/, https://developers.airtel.africa/);
  production needs company documents and approval. Fees and lead times: NOT
  ESTABLISHED.
- **Africa's Talking (row 44):** KES 0.8 per SMS to Safaricom on the Basic tier
  (https://africastalking.com/sms/bulksms, read 2026-11-27 through a snippet,
  page returned 403). Sender ID cost conflicts (free on the bulk SMS page,
  $35 set-up for another country on https://africastalking.com/pricing):
  NOT ESTABLISHED for Kenya.
- **WhatsApp (row 45):** priced per delivered message; 1,000 free service
  messages per number a month; new businesses start at 250 messages a day and
  business verification raises the limit
  (https://developers.facebook.com/docs/whatsapp/pricing/,
  https://developers.facebook.com/docs/whatsapp/messaging-limits, read
  2026-11-27). "Rest of Africa" rates: NOT ESTABLISHED.
- **Firebase push (row 48):** FCM is no-cost on both Spark and Blaze
  (https://firebase.google.com/pricing, read 2026-11-27).

### 3.5 App stores (release 2)

- **D-U-N-S (row 5):** "free in most jurisdictions"; D&B takes up to 5 business
  days and Apple up to 2 more
  (https://developer.apple.com/help/account/membership/D-U-N-S/); Google says
  applications "can take up to 30 days"
  (https://support.google.com/googleplay/android-developer/answer/13628312).
  Both read 2026-11-27.
- **Google Play (row 46):** "US$25 one-time registration fee"
  (https://support.google.com/googleplay/android-developer/answer/6112435).
  Personal accounts created after 13 Nov 2023 must run a closed test with at
  least 12 testers for 14 days before production
  (https://support.google.com/googleplay/android-developer/answer/14151465).
  That page states the rule for personal accounts only. Both read 2026-11-27.
- **Apple (row 47):** "99 USD per membership year, or in local currency where
  available"; push notifications included
  (https://developer.apple.com/programs/whats-included/). Review: "90% in less
  than 48 hours" (https://developer.apple.com/distribute/app-review/). The fee
  waiver is for nonprofits, accredited schools and government bodies
  (https://developer.apple.com/help/account/membership/fee-waivers/). All read
  2026-11-27.
- **Signing keys (row 49):** with Play App Signing a lost upload key can be
  reset (https://support.google.com/googleplay/android-developer/answer/9842756);
  Apple push keys download only once
  (https://developer.apple.com/help/account/keys/create-a-private-key/). Both
  read 2026-11-27.
- **Privacy forms and deletion (row 50):** Play Data safety
  (https://support.google.com/googleplay/android-developer/answer/9888076),
  Apple App Privacy (https://developer.apple.com/app-store/app-privacy-details/),
  Play account deletion
  (https://support.google.com/googleplay/android-developer/answer/13327111),
  Apple account deletion
  (https://developer.apple.com/support/offering-account-deletion-in-your-app/).
  All read 2026-11-27. The portal already has an erasure request page
  (`apps/portal/src/pages/settings/PrivacySettingsPage.tsx:43,71`).

### 3.6 Legal and data protection — checklist for counsel, not advice

Questions to put to counsel (from `LB-08-LEGAL-PRIVACY.md:34-60` and
`OWNER_DECISIONS_2026-11-07.md:61`):

- [ ] Roles: is the school the controller and BrightPath the processor?
- [ ] Data classes, subprocessors and their regions (Vercel `iad1` US East;
      Supabase region to be chosen, `LB-08-LEGAL-PRIVACY.md:45-46`).
- [ ] Legal basis for cross-border transfer; whether in-country hosting is
      required. Kenya: does Regulation 26(2) of LN 263/2021 require a Kenyan
      serving copy (`ADR-009:22`)?
- [ ] Retention, and return or deletion at contract end.
- [ ] Breach-notice deadlines; handling of rights requests through the school.
- [ ] Governing law. The live terms claim Kenyan law and Nairobi arbitration,
      which is not approved (`LB-08-LEGAL-PRIVACY.md:70-73`).
- [ ] Children's and learner data; parental consent.
- [ ] Approved privacy notice, terms and school DPA. The DPA template is framed
      "for GDPR compliance" (`docs/legal/DATA_PROCESSING_ADDENDUM.md:3`).
- [ ] Which registration applies, and at which tier:
  - **Kenya (ODPC):** micro/small (1–50 employees, turnover up to KSh 5M)
    KSh 4,000 to register and KSh 2,000 to renew; medium KSh 16,000 / 9,000;
    large KSh 40,000 / 25,000. Renewal every 2 years. "Operating an
    educational institution" requires registration
    (https://www.odpc.go.ke/wp-content/uploads/2024/03/THE-DATA-PROTECTION-REGISTRATION-OF-DATA-CONTROLLERS-AND-DATA-PROCESSORS-REGULATIONS-2021.pdf,
    read 2026-11-27). Later amendments: NOT ESTABLISHED. The older range in
    `ADR-009:98` is replaced by these figures.
  - **Nigeria (NDPC):** fees NOT ESTABLISHED from a primary source (the NDPC
    PDFs returned 404 on 2026-11-27). Secondary reports give ₦10,000 to
    ₦250,000 by tier, with annual audit returns.
  - **South Africa (Information Regulator):** "Information Officer
    registration is free of charge" (https://inforegulator.org.za/faq/, read
    2026-11-27).
  - **Ghana (DPC):** "All data controllers and processors must register"
    (https://dpc.gov.gh/, read 2026-11-27). Fees conflict between two
    schedules: NOT ESTABLISHED.

---

## 4. Not established

Each of these is unknown today. None is filled with a guess.

**Decisions and facts only the owner can supply**
1. The production host as a signed decision. The CTO record of 2026-11-19 names
   managed services but is unsigned, and ADR-002 still says superseded by ADR-009.
2. The first school's country (`OWNER_DECISIONS_2026-11-07.md:35,60`). The code
   defaults to Kenya, but no approved profile chooses it.
3. Whether the legal company exists, which country it is in, and the cost and
   time to register it (`OWNER_DECISION_QUEUE.md:47`).
4. Whether the platform or each school is the merchant of record for fees.
5. Whether the domain has already been registered (the checklist at
   `OWNER_DECISIONS_2026-10-07.md:2657` is unchecked).
6. The GitHub plan on the account, and whether the private-repository ruleset
   is enforced.
7. The Play Console account type (personal or organisation) and creation date,
   which decide whether the 12-tester closed test applies.
8. Current database size and expected growth.

**Prices**
9. The official Cloudflare Registrar `.com` price (third-party listings only).
10. Whether Cloudflare Email Routing is free (no price on the official page).
11. The GitHub Pro monthly price (no official current page).
12. The real monthly Vercel usage cost beyond the $20 credit (only the
    scheduled-job calls, about $0.10, could be calculated).
13. Vercel Pro included CDN requests: 1 million (plan doc) versus 10 million
    (pricing-page summary).
14. Regional Vercel data-transfer prices.
15. Monthly GitHub-hosted runner cost for builds, backup, CodeQL, end-to-end
    tests and Lighthouse (no measured durations).
16. Cloudflare Tunnel, R2 and Workers current limits and prices.
17. Exact current Oracle Arm pay-as-you-go rates (sources conflict, and Oracle's
    pricing page returned 403); Hetzner prices in USD and VAT for a non-EU buyer.
18. Supabase Storage image-transformation price on Pro.
19. Sentry per-error overage price; whether Checkly Starter can be billed
    monthly.
20. Safaricom Paybill rates. The Till rate comes only from a search snippet.
21. MTN MoMo and Airtel Money fees.
22. Africa's Talking Kenya sender ID cost (free versus $35, conflicting).
23. WhatsApp per-message rates for "Rest of Africa".
24. Counsel fees in any country.
25. Nigeria NDPC fees from a primary source; Ghana DPC current fee schedule;
    any amendment to Kenya's 2021 fee schedule.
26. Release-signing token prices at checkout (recorded estimate only, §6.2) and whether any token is already bought.
27. Cyber insurance premiums.
28. Prices of alternative providers not checked (Postmark, Amazon SES, Brevo,
    other registrars, paid DMARC tools).

**Lead times**
29. Counsel engagement and counsel's transfer-analysis answer.
30. Safaricom Daraja go-live (official). The 2–6 weeks figure is unofficial.
31. MTN, Airtel and Meta business verification approval times.
32. Africa's Talking sender ID approval time in Kenya.
33. Apple organisation verification time; Google Play organisation
    verification beyond the published figures.
34. Supabase sign-up or verification time; PITR enable time and restore time
    on hosted Supabase.
35. Oracle sign-up time and Arm capacity in Johannesburg or Casablanca today.
36. Data-protection registration processing times.
37. The GitHub Actions included-usage reset date and current balance.

**Policy and technical questions**
38. The database region, and whether a Supabase project's region can be
    changed after creation.
39. Measured latency from African mobile networks to any Supabase EU region or
    Oracle Johannesburg.
40. Whether Kenya Regulation 26(2) requires an in-country copy (`ADR-009:22`).
41. Vercel region mismatch: portal and marketing are set to `iad1`, while the
    recorded default is `lhr1` with London.
42. Which Supabase plans can accept the DPA, and how.
43. Whether TOTP MFA has any charge on Supabase Pro (no line, no explicit "free").
44. Whether Supabase or the SMS provider bills phone sign-in messages.
45. Whether upgrading Oracle to pay-as-you-go exempts free instances from idle
    reclamation (`ADR-009:29`).
46. Whether an African company can open a direct Stripe account that works
    with the coded integration.
47. Whether GitHub will bring back the postponed self-hosted runner fee.
48. Whether a payment method is required for GitHub Actions overage.
49. **Names resolved in §3.3 (roadmap item 50, task L); runtime values and
    production admission remain open.** The source readers identify
    `EMAIL_TRANSPORT`, `RESEND_API_KEY`, `SYSTEM_EMAIL_SENDER`, the separate
    generic `MAIL_FROM` / `EMAIL_FROM` defaults, and the required
    `SYSTEM_EMAIL_*` policy variables. No production limits are approved by
    this resolution; code bounds and test fixtures are not approved values
    (`backend/src/communication/email/system-email/system-email-config.helper.ts:4-14,46-54,191-221`).
50. Whether LB-26 (telemetry) is final, and whether Flutter Sentry may be
    enabled; Sentry data-region options.
51. Whether the first school needs a country-code domain or its own mail domain.
52. Whether organisation Play accounts are exempt from the closed-test rule.
53. Whether store account-deletion rules bind an app with school-provisioned
    accounts only.
54. Whether a commercial vendor could get Apple's education fee waiver.
55. Kenya: whether the vendor, as processor, must register itself; South
    Africa: children's-data conditions and whether a foreign company needs a
    local Information Officer.
56. Children's online-safety or education-ministry data rules beyond general
    data-protection law (not researched).

**Repo text that is out of date**
- `ADR-009:62` says "five jobs" and LB-28 lists a daily job; `backend/vercel.json:11-52`
  has ten jobs and no daily one.
- Several repo documents imply the 300-second function limit needs Pro; it
  does not.
- `OWNER-OPS-001.md:20-22` and `LB-08-LEGAL-PRIVACY.md:49` say the backup is
  unencrypted; the workflow now encrypts it (`backup-database.yml:91-125`).
- `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md` calls itself a historical estimate
  (`:3`); its M-Pesa rate (`:120`) is superseded.

---

## 5. Packet contract

Added 2026-12-23 (roadmap item 50). Each clause is falsifiable and is checked by
`node --test docs/ops/launch-packet.test.mjs`. That command is run by hand: no
gate runs it, so passing it is not release evidence.

| Clause | The packet MUST | Falsified by |
|---|---|---|
| LP-1 | Carry every numbered open fact of every document under `docs/` that says its items go to the launch packet, cited as `path#number`. | A numbered item with no `path#number` in the packet. |
| LP-2 | Name every other document under `docs/` that sends a step, line or item to the launch packet. | Such a document whose path the packet never cites. |
| LP-3 | Carry every payment action of the ratified 2026-10-07 owner action list, under its decision id. | A `[PAYMENT]` line whose first decision id the packet never names. |
| LP-4 | State every figure of the recorded cost figure set (J-C20). | A number of that figure set that section 6 does not show. |
| LP-5 | List every owner receipt and signature document held directly in `docs/product/receipts` or `docs/product/owner-decisions`, with the signed state its own status line gives. | A missing file, or `Signed` for a file whose status is not signed. |
| LP-6 | Price nothing it cannot cite: a purchase's cost is either figures that appear on the cited repository lines, or `NOT ESTABLISHED`, `Do not buy` or `Not bought`. | A figure absent from every cited line, or a citation that does not resolve. |
| LP-7 | Not instruct the owner against a later record, in the earlier rows either. | A row that contradicts the ratified spend rules, a signed receipt or a decision packet's status header. |

---

## 6. Remainder, added 2026-12-23

What the packet of 2026-11-27 did not carry, taken only from repository files
read at commit `44978dfb4c`. **No vendor page was opened for this section.**
Every price here is the repository's own recorded figure, to be verified at
checkout, or `NOT ESTABLISHED`. This section buys, signs and enables nothing.

Short names used below: **record** is
`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`.

### 6.1 Later records that change this packet

| Later record | What it changes here | How firm |
|---|---|---|
| OWNER-2026-11-19-A (`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md`) | Production is managed services (rows 1, 14–20). Self-host is a proving ground and an option | CTO record of a chat message, **not signed** |
| OWNER-2026-11-27-A (same file) | No hosted Supabase, Vercel or provider production key before the platform is ship-ready. Rows 14–20 and 27 wait | **Not signed** |
| Ratification of the record, 2026-12-11 (`OWNER_DECISIONS_2026-10-07_RATIFICATION_RECEIPT.md`) | The record's purchases, spend caps and figure set are the owner's decisions | Signed; activates nothing |
| TRUST-R1, signed 2026-11-24 (`ADR007_TRUST_R1_RECEIPT.md`; the agent made the commit on the owner's instruction) | RC-1 supersedes the CI KMS build attester: no AWS account or KMS key | Signed; grants no authority |
| 2026-11-07 device measurement (`OWNER_DECISIONS_2026-11-07.md:62`) | v1 measures on the owner's Android phone (row 38) | Recorded |

The dates in the record's action list are planning dates that assumed hosting
would be bought in October and November 2026. Re-date them when the platform is
ship-ready.

### 6.2 Purchases the packet did not carry

Costs are USD. These rows continue the numbering of §2.

| # | What | Cost | Source | Status |
|---|---|---|---|---|
| 53 | Five YubiKey 5-series hardware tokens, firmware 5.7.4 or later, from Yubico direct (LB-10-D10-2) | About 275-375 for five; 55-75 each | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:983` `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2643` | No repository record of purchase. A token that fails the acceptance test is returned |
| 54 | Sixth token for the emergency-suspend key, only when a backup contact is named (LB-10-D10-6) | About 55-75 | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2632` | Not due until a contact is named |
| 55 | Two FIDO2 account keys plus spares, if missing (LB-10-D10-7) | NOT ESTABLISHED | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:982` | Needed for every trust-path account |
| 56 | Password manager account (a trust-path account) | NOT ESTABLISHED | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:982` | Whether one is already held: NOT ESTABLISHED |
| 57 | Drive for a second copy of the encrypted 2026-09-11 database dump, kept in another building (LB-01-COPY) | NOT ESTABLISHED | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2638` | Whether the copy was made: NOT ESTABLISHED. Check this first: the record called it time-critical |
| 58 | Third-party penetration test | Not bought for v1 | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2658` `docs/evidence/defense-p05-gap-items-20261207.md:39` | An independent security session does the assessment (LB-34-SCANS). See §6.7 |
| 59 | AWS account and two KMS signing keys | Do not buy (the recorded figure was about 2 a month) | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:983` `docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md:25` | Superseded by TRUST-R1 RC-1 |
| 60 | Entry-level Android test phone (OWNER-UX-001-Q1) | Do not buy for v1 (the recorded cap was up to 150) | `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2667` `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md:62` | Row 38 holds. Release 2 may revive it |

### 6.3 Recorded cost figure set (J-C20)

The record asks that the owner be told one figure set, with vendor prices to be
verified at purchase (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2632`).

| Item | Recorded figure (USD) | Packet | Note |
|---|---|---|---|
| Fixed run-rate | About 100 a month | §1 says 99 before options | Made of the five lines below |
| Vercel | 20 a month | Row 14 | |
| Supabase | 35 a month | Rows 16, 18 | Pro plus the staging project |
| Checkly | About 24 a month; possibly billed yearly, about 288 upfront | Row 26 | |
| Resend | 20 a month | Row 27 | From the first production invitation |
| AWS KMS | About 2 a month | Row 59 | Superseded; take it off the run-rate |
| GitHub Actions and Vercel overage | Usage-based, alerts at 40 each | Rows 12, 15 | G-16 also turns "stop usage" on for Actions (recorder note RN-1) |
| Five tokens | About 275-375 once; 55-75 more per extra or sixth token | Rows 53, 54 | |
| Android phone | Up to 150 once | Row 60 | Not bought for v1 |
| Pushover | About 5 once | Row 26 | Vendor page read 2026-11-27 says 4.99 |
| Domain | About 11 a year | Row 6 | |
| Point-in-time recovery | About 100 a month plus compute, from S3+28, only if paper registers stop (OWNER-OPS-001-TARGETS) | Row 22 | S3 is the record's go-live day for the school |
| Counsel | Unquoted, "likely the largest item" | Row 4 | NOT ESTABLISHED |

### 6.4 What to sign

Signing costs owner time and no purchase. The state column repeats each file's
own status line. A signed design or document receipt activates nothing. Agents
never sign for the owner.

| Document | State | What is left for the owner |
|---|---|---|
| `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07_RATIFICATION_RECEIPT.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR007_TRUST_R1_RECEIPT.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR007_TRUST_R5_FIRST_SCHOOL_RECEIPT.draft.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR012_O1_O6_RECEIPT.md` | Signed | Nothing |
| `docs/product/owner-decisions/OWNER-IDENTITY-001-NATIVE-CUSTODY.md` | Signed | Nothing |
| `docs/product/owner-decisions/OWNER-INVITE-002-PLATFORM-ADMIN-INVITATION.draft.md` | Signed | Nothing |
| `docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md` | Not signed | Nothing: TRUST-R1 ratified its exact bytes |
| `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md` | Not signed | Sign or correct it (hosting destination, spend timing) |
| `docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md` | Not signed | A working sheet |
| `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md` | Not signed | Recommendations only |
| `docs/product/receipts/A5-ACTIVATION-STEP.draft.md` | Signed | The procedure only; live activation is separate |
| `docs/product/receipts/A5-PUBLICATION-MANIFEST.draft.md` | Signed | The procedure only; the runtime manifest is separate |
| `docs/product/receipts/OWNER-CELLS-FIRST-SCHOOL-20261218.draft.md` | Signed | Nothing |
| `docs/product/receipts/OWNER-SIGNING-SHEET-20261213.md` | Not signed | The command sheet; follow its order |
| `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` | Signed | Nothing |
| `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md` | Not signed | Sign after the final rebind, never on stale bytes |
| `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1-DRAFT.md` | Not signed | Earlier draft of the same |
| `docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md` | Not signed | Decide the pending cells |
| `docs/product/receipts/PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md` | Not signed | Decide the file, signed-URL and export exclusions |
| `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md` | Not signed | Generated evidence, not a receipt |
| `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md` | Not signed | Earlier draft of the same |
| `docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261201.md` | Not signed | A proposal, not a signature input |
| `docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202.md` | Not signed | A proposal, not a signature input |
| `docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202-R2.md` | Not signed | A proposal, not a signature input |

The folder `docs/product/receipts/drafts-20261202/` also holds unsigned per-cell
drafts, which its files mark as not a decision.

**Signatures with no receipt file yet** (the same owner-time cost):

- The built backend artifact manifest (artifact key), the publication manifest
  for the installed target (profile key) and the written live-activation receipt
  (`docs/product/receipts/OWNER-SIGNING-SHEET-20261213.md`, "Runtime signatures
  still needed").
- From the record's action list: the staging and production baseline and cohort
  activation receipts, the compromise game-day receipt, the addendum for the two
  privacy-rights cells, the backup-contact line (a name, or "none") and the two
  successor-manifest receipts
  (`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md:2665-2697`).
- Contracts with outside parties: counsel engagement (row 4), Supabase DPA
  (row 17), school DPA and notices (row 28), first-school agreement (row 30).

### 6.5 Open facts other documents send to this packet

Nothing in this table is established. "§4" points at the same question already
listed above.

| Item | Open fact | Who | §4 |
|---|---|---|---|
| `docs/ops/SLO.md#1` | Final list of critical journeys | Owner | |
| `docs/ops/SLO.md#2` | What counts as a good outcome per journey; by request or by time | Owner | |
| `docs/ops/SLO.md#3` | School hours, if the objective is limited to them | Owner and school | |
| `docs/ops/SLO.md#4` | Maintenance windows, notice period, maximum length | Owner | |
| `docs/ops/SLO.md#5` | Alert thresholds and paging channel | Owner | |
| `docs/ops/SLO.md#6` | Who may grant a halt exception | Owner | |
| `docs/ops/SLO.md#7` | Log and metric store at the chosen host | Owner | 1 |
| `docs/ops/SLO.md#8` | When a second node exists (objective rises to 99.9%) | Owner | |
| `docs/security/FUZZING_AND_INTAKE.md#1` | Whether the security mailbox exists, who reads it, acknowledgement time | Owner | |
| `docs/security/FUZZING_AND_INTAKE.md#2` | Whether the `brightpath.education` domain is owned and live | Owner | 5 |
| `docs/security/FUZZING_AND_INTAKE.md#3` | Security policy text, acknowledgements page, PGP key | Owner and counsel | |
| `docs/security/FUZZING_AND_INTAKE.md#4` | Production host, which fixes quota and reclamation alarms | Owner | 1 |
| `docs/security/FUZZING_AND_INTAKE.md#5` | Whether the shipped Prometheus loads the alert rules | Engineer | |
| `docs/security/FUZZING_AND_INTAKE.md#6` | Repository path on the Mac that runs the schedule | Owner | |
| `docs/security/FUZZING_AND_INTAKE.md#7` | Paging channel for alarms | Owner | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#1` | School's country and every data subject's country | Owner | 2 |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#2` | Per country: regulator, legal basis, deadline, clock start, notice content | Counsel | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#3` | Contractual deadline to tell the school | Counsel | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#4` | Paging channel, on-call owner, emergency contacts | Owner | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#5` | Whether the emergency-disable authority and signer exist | Owner | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#6` | Grant-revoke route and session-custody metric names | Engineer | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#7` | Log retention at the chosen host | Owner | 1 |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#8` | Self-host secret rotation steps | Engineer | |
| `docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md#9` | No alert reaches a person, no backup-key rotation procedure, alert rules without emitters | Engineer and owner | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#1` | Legal retention of children's data in backups | Counsel | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#2` | Hourly or nightly backup form in production | Owner | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#3` | Production host, so whose backup retention applies | Owner | 1 |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#4` | Second off-site target and key custody | Owner | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#5` | Retention of stored-file backend objects | Owner | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#6` | Whether a profile id in the erasure register is personal data | Counsel | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#7` | What a tombstone may leave in a backup | Counsel | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#8` | Who holds the legal-hold list used at restore | Counsel and owner | |
| `docs/legal/BACKUP_RETENTION_SCHEDULE.md#9` | Maximum age of erased data in a backup, as promised | Counsel and owner | |
| `docs/legal/SUBPROCESSORS.md#1` | Production host | Owner | 1 |
| `docs/legal/SUBPROCESSORS.md#2` | Supabase project region | Owner | 38 |
| `docs/legal/SUBPROCESSORS.md#3` | Vercel backend region | Owner | 41 |
| `docs/legal/SUBPROCESSORS.md#4` | Email provider and its account region | Owner | |
| `docs/legal/SUBPROCESSORS.md#5` | Sentry region and whether Sentry is enabled | Owner | 50 |
| `docs/legal/SUBPROCESSORS.md#6` | Off-site backup targets, accounts, regions | Owner | |
| `docs/legal/SUBPROCESSORS.md#7` | Whether the GitHub backup artifact holds real data, and where | Owner | |
| `docs/legal/SUBPROCESSORS.md#8` | Lawful basis and transfer mechanism for each enabled provider | Counsel | |
| `docs/legal/SUBPROCESSORS.md#9` | Data processing agreement status with each provider | Owner and counsel | |
| `docs/legal/SUBPROCESSORS.md#10` | Exact payment request fields, only if payments are enabled | Engineer | |
| `docs/legal/SUBPROCESSORS.md#11` | School's country, which fixes the transfer analysis | Owner | 2 |
| `docs/legal/SUBPROCESSORS.md#12` | Whether SendGrid is wanted or should be removed from Edge functions | Owner | |

Other lines sent to this packet:

| From | What | Where it lands |
|---|---|---|
| `docs/evidence/adr012-lease-push-20261130.md` | Push proofs only a real provider can give: delivery receipts, store push entitlements and signing, token lifecycle | Rows 47, 48 (release 2) |
| `docs/evidence/edge-functions-local-runtime-20261127.md` | Deploy the Edge Functions to the hosted project | After rows 18, 19; no purchase |
| `docs/evidence/p2-release-authority-remaining-20261127.md` | Signing keys, profile receipts, token cost, production host | Rows 1, 32, 33, 53 |
| `docs/product/owner-decisions/OWNER-INVITE-001.md` | The production email provider for invitations | Rows 8, 27 |
| `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md` | All hosted steps are launch-packet steps | Rows 14–20 |

The breach runbook also asks for the evidence directory of each incident or
rehearsal to be filed here
(`docs/ops/RUNBOOKS/PERSONAL_DATA_BREACH.md:145`). Filed so far: none found; the
runbook's rehearsal is NOT ESTABLISHED.

### 6.7 Conflicts the owner or CTO must settle

1. **DMARC end state.** Row 10 ends at `p=quarantine`. A later assessment says
   the owner's requirement is `p=reject`
   (`docs/evidence/defense-p05-gap-items-20261207.md:19`).
2. **External penetration test.** The ratified record buys none for v1. The same
   assessment lists obtaining one as part of a launch requirement (`:39`).
3. **Hosting.** The managed-services record is unsigned, and ADR-002 still says it
   is superseded by ADR-009.
4. **KMS.** The ratified figure set still lists AWS KMS. TRUST-R1 supersedes the
   attester it paid for.
5. **Actions budget.** G-16 stops usage at USD 40; J-C20 calls the figures alerts,
   not hard caps. The record keeps G-16 (recorder note RN-1).
