# BrightPath — Launch Requirements & Budget

> **CONTROLLED HISTORICAL ESTIMATE — NOT LAUNCH AUTHORITY.** Pricing and scope
> require fresh owner verification. More importantly, ADR-007 is Proposed and
> no production profile is approved. The production-ready, public-webhook and
> immediate-launch claims formerly made by this document are superseded by
> `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`,
> `docs/architecture/BLUEPRINT_RECONCILIATION.md`, and
> `docs/OWNER_ACTIONS.md`. Hosted Edge business handlers must remain contained
> at `503`; their source repair is `FIXED_NOT_LIVE` pending exact deployment and
> orphan-removal receipts.

**Stack:** Vercel Pro + Supabase Pro only. Solo-maintained. Goal: a production-grade
("masterpiece") launch for the least possible spend.
**Pricing as of June 2026** (sources at the end). All figures USD.

---

## 1. Bottom line (the numbers)

| | Cost | Cadence |
|---|---|---|
| **Vercel Pro** (hosts marketing + portal + backend; runs the cron jobs) | **$20** | / month |
| **Supabase Pro** (Postgres + Auth + Edge Functions + Storage) | **$25** | / month |
| **→ Fixed infrastructure total** | **$45 / month** (~$540 / yr) | recurring |
| Domain (one `.com`, Cloudflare at‑cost) | ~$11 | / year |
| Google Play developer account | $25 | one‑time (lifetime) |
| Email (Resend) + error monitoring (Sentry) | $0 | free tiers cover launch |
| Apple Developer (iOS) | $99 / yr | **defer — launch Android‑first** |
| Payment processing (Stripe / M‑Pesa / Airtel / MTN) | per‑transaction | only when money moves |

> **Cash to launch:** **$45** (first month infra) **+ ~$36 one‑off** (Google Play $25 + domain $11) **≈ $81**, then **$45/month**. Everything else is $0 until you have paying users or choose to add iOS.

The repository contains substantial implementation, but it is not an approved
or evidenced production release. Infrastructure purchase or deployment cannot
replace the missing product/profile, runtime-envelope, operational and owner
evidence.

---

## 2. What's remaining to be 100% live

| # | Remaining item | Who provides it | Blocking? |
|---|---|---|---|
| 1 | **Live payment credentials** (M‑Pesa, Airtel, MTN, Stripe) | Payment providers (not Vercel/Supabase) | 🔴 Yes |
| 2 | **Payment callback authority** (accepted envelope, exact profile, credentials, provenance and recovery evidence) | Engineering + owner + provider | 🔴 Yes |
| 3 | Set production env vars (Sentry DSNs, payment callback URLs) | Vercel + Supabase dashboards (free) | 🟡 |
| 4 | Confirm Supabase Auth throttling + encryption‑at‑rest | Supabase dashboard (free, included) | 🟡 |
| 5 | Custom domain + branded auth email (SMTP) | Domain registrar + Resend (free tier) | 🟡 |
| 6 | App‑store listing (Android first) | Google Play ($25 once) | 🟡 |
| 7 | Pro translations (Hausa/Yoruba/Amas), device testing, DPA registration | External (translators, your time, legal) | 🟡 |

Historical route/test counts do not prove current completeness or release. Use
the canonical verification battery and the owner-gated evidence chain for the
exact candidate bytes.

---

## 3. What I need from **Vercel (Pro — $20/mo)**

Vercel **Pro is required, not optional** — your backend runs an **every‑minute cron job**
(payment/job draining) and Vercel's free Hobby tier hard‑blocks any cron more frequent
than once per day. Pro also hosts all three projects on one plan at no per‑project fee.

| What | Included on Pro | Cost to you |
|---|---|---|
| 1 developer seat | 1 deploying seat in the $20 fee | included |
| All 3 projects (marketing, portal, backend) | unlimited projects | included |
| Every‑minute + 5‑min + hourly cron jobs | 100 crons/project, per‑minute precision | included |
| Function calls / compute (Fluid Compute) | $20 usage credit + 1 TB transfer + 1M calls | covered at launch volume |
| Connect your own domain (auto HTTPS/SSL) | unlimited domains | **$0** (domain bought elsewhere) |
| Spend cap + auto‑pause safety net | configurable | **$0** |

**From Vercel I only need:** the **$20/mo Pro plan**. Everything else (env vars, domain
connect, spend cap) is free configuration I do in the dashboard. Set a spend cap
(e.g. $40) as a guardrail while traffic is unknown.

---

## 4. What I need from **Supabase (Pro — $25/mo)**

Supabase **Pro is required** for a production database: it keeps the database **always‑on**
(the free tier pauses inactive projects — unacceptable for live schools), gives **daily
backups**, allows a **custom email server**, and raises every limit far beyond launch needs.
The $25 base includes a $10 compute credit that fully covers the database instance.

| What | Included on Pro | Cost to you |
|---|---|---|
| Always‑on database (Micro instance) | covered by $10 compute credit in the $25 | included |
| Database disk | 8 GB | included (plenty at launch) |
| File storage | 100 GB | included |
| Bandwidth (egress) | 250 GB + 250 GB cached | included |
| Auth users (MAU) | 100,000 | included (far beyond launch) |
| Edge Functions (you have ~70) | 2,000,000 calls/mo | included |
| Daily backups (7‑day) | yes | included |
| **Custom SMTP** for auth emails | yes (Pro feature) | **$0** (use Resend free tier) |
| Spend cap (on by default) | guarantees a flat ~$25/mo | **$0** |

Plan purchase is only capacity procurement. Do **not** set callbacks public,
weaken gateway verification, or provision provider secrets to activate a
business operation. Those actions require an accepted ADR-007 envelope and the
exact owner-approved profile; the present containment deployment remains an
owner action recorded separately.

> **One optional upgrade to consider later, not now:** Point‑in‑Time‑Recovery (PITR) is a
> **$100/mo** add‑on (granular, second‑level restore). The included 7‑day daily backups are
> fine to launch. Add PITR once you hold real customer fee payments and attendance data you
> cannot afford to lose — appropriate for a money‑handling platform, but defer for least spend.

---

## 5. The rest — **NOT** Vercel/Supabase (so you know these are separate)

| Service | Why needed | Setup | Cost | Note |
|---|---|---|---|---|
| **Domain** (Cloudflare Registrar) | branded URL + auth email domain | one `.com` | **~$11/yr** | at‑cost, free DNS/SSL/privacy |
| **Resend** (email) | production auth emails via Supabase SMTP | free tier | **$0** | 3,000/mo, 100/day; $20/mo only at scale |
| **Sentry** (errors) | already integrated | free Developer tier | **$0** | 5,000 errors/mo; upgrade only if exceeded |
| **Stripe** (cards) | card payments | free account | **2.9% + $0.30** / txn | revenue‑linked, $0 to set up |
| **M‑Pesa Daraja** (Safaricom) | Kenya mobile money | free signup + Paybill | **~0.5%, capped KSh 200** / txn | revenue‑linked |
| **Airtel Money / MTN MoMo** | mobile money | free dev signup + KYC | per‑market % (set at onboarding) | revenue‑linked; confirm local rate |
| **Google Play Console** | Android app | one‑time | **$25 once** | publish forever |
| **Apple Developer** | iOS app | annual | **$99/yr** | **defer — Android‑first** |
| **DPA registration** (Kenya/Nigeria) + DPO | legal compliance | per‑country | varies | legal task, parallel to launch |
| **Translators** (ha/yo/am) | 3 of 7 languages | freelance/one‑time | varies | English fallback works meanwhile |

---

## 6. Least‑spend sequencing (recommended)

1. **Keep both spend caps ON** (Vercel + Supabase) → guaranteed ~$45/mo, no surprises.
2. **Launch Android‑first** → skip Apple's $99/yr until iOS is a market priority.
3. **Free tiers for email + monitoring** (Resend, Sentry) → $0 until you outgrow them.
4. **One domain only** (`.com` ~$11/yr) — no need to buy `.app` too.
5. **Defer PITR** ($100/mo) until you have paying tenants with financial data.
6. **Payments cost nothing to wire** — provider fees only apply to real, successful
   transactions, so getting "payment‑ready" is $0; you pay a small % only when you earn.
7. **Start on Supabase Micro compute** (included); scale to Small ($15) / Medium ($60) only
   when real usage metrics demand it — not before.

**So: $45/month runs the entire production platform.** The only unavoidable extras to be
fully live are a ~$11/yr domain and a one‑time $25 Google Play fee.

---

## 7. Sources (current as of June 2026)

- Vercel: vercel.com/pricing · /docs/plans/pro-plan · /docs/limits · /docs/cron-jobs/usage-and-pricing
- Supabase: supabase.com/pricing · /docs/guides/platform/compute-and-disk · /docs/guides/auth/auth-smtp · /billing-on-supabase
- Extras: cloudflare.com/products/registrar · resend.com/pricing · sentry.io/pricing · stripe.com/pricing · Apple Developer Program · Google Play Console
