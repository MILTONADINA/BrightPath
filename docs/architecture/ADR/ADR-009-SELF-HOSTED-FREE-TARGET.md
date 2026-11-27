# ADR-009: Self-hosted free production target on an owned Oracle VM

- **Status:** Accepted, conditional. Production cutover is blocked until the two owner preconditions in "Preconditions" are met.
- **Date:** 2026-11-05
- **Decision owner:** BrightPath product owner
- **Supersedes:** ADR-002 (Vercel backend host) for production. ADR-002's body is retained as history.
- **Unchanged:** ADR-003 (poll-based feed). ADR-005 (web session BFF) and ADR-006 (school scope) are unaffected by the host choice.
- **Source:** an internal exit-strategy planning note, section 4, dated 2026-11-05. The note is outside this repository and is not cited by path.

## Evidence markers

- `[P: source]`: proven from a cited source or verified in this checkout. The strategy's tag is carried over; this ADR did not re-fetch external sources.
- `[N]`: novel synthesis or estimate by the author of the strategy. Not a fact.
- `[D]`: a sizing or design decision recorded by this ADR. It is neither a provenance fact nor a measurement.
- `[U: what resolves it]`: unverified. It must not be read as a fact. Each one names the step that resolves it.

## Preconditions to production cutover (open)

These are owner and counsel actions. Neither is resolved by this ADR.

1. **Commercial-use terms.** The owner reads the Oracle Always Free terms (FAQ) and the Cloudflare Self-Serve Subscription Agreement, and records whether commercial use is permitted, with quoted text, URLs and dates. `[U: owner reads them in a browser; the Oracle docs page returned 403 to the strategy's fetch]`. Until this is recorded, the word "free" in this ADR is provisional.
2. **Kenya data localisation.** Kenyan counsel answers whether Regulation 26(2) of LN 263/2021 requires a Kenyan serving copy of basic-education data. `[U: counsel reads LN 263/2021 reg 26(2); the primary text was not retrieved]`. If it does, a Kenyan serving copy is a paid component. Oracle has no Kenya region.

**Precondition 1 record (2026-11-07, read by the CTO in a browser and by fetch; the owner then decided).**

- Oracle Cloud Free Tier FAQ, https://www.oracle.com/cloud/free/faq/, read 2026-11-07. No sentence prohibits commercial use. "Who should use" names "a startup founder creating new systems with the intention of scaling later". The production sentence reads "production scenarios, you may need to use resources outside of Always Free limits". The FAQ says Free Tier has no SLA and that availability "is subject to capacity limits".
- Oracle Always Free resources, https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm, read 2026-11-07. "Idle Always Free compute instances may be reclaimed by Oracle." An instance is idle when, over a 7-day period, all of these hold: 95th-percentile CPU below 20%, network below 20%, and memory below 20% (A1 shapes only). No commercial-use restriction was found on the page.
- Cloudflare Website and Online Services Terms of Use, https://www.cloudflare.com/terms/, read 2026-11-07. No clause restricts commercial use of free services. Section 2.2.1(h) forbids processing or collecting "personal or business credit card information on any web property that is receiving Free Services". FIRST_SCHOOL_PORTAL_V1 collects no card data (OWNER-PROVIDER-001 enables no payment provider). Any later card-payment feature must use a provider-hosted page or a paid Cloudflare plan.
- **Owner decision, 2026-11-07, in chat:** ship on the free target. The release proceeds on this record. Residual risks: idle reclamation, no SLA, and region capacity. Mitigation: upgrade the Oracle account to Pay As You Go while using only Always Free shapes (USD 0). The claim that PAYG exempts instances from idle reclamation is `[U]` (Oracle's page does not state it), so the restore drill and RPO stand regardless.
- Precondition 1 is therefore **met for FIRST_SCHOOL_PORTAL_V1**. Precondition 2 (Kenya) applies only if the first school is in Kenya. The school's country is the open owner fact (LB-04).

If either answer is adverse, cutover does not proceed for the affected tenants until the owner accepts a revised decision (strategy §6 items 1 and 2).

## Context

ADR-002 hosts the NestJS API on Vercel serverless. The recurring-cost picture and the platform terms no longer fit the target:

- Vercel Hobby is non-commercial only. Payment processing is commercial. Hobby cron is daily only. `[P: fair-use 2026-09-14; cron docs 2026-07-15]`
- The checked-in cron schedules are per-minute and hourly, which need a paid Vercel plan. `[P: backend/vercel.json; ADR-002 HOST-AC-002]`
- Backend functions run under a 300 s `maxDuration`. `[P: backend/vercel.json:7]`
- The Supabase hosted stack is the other recurring cost. Supabase Free pauses after 7 idle days and has no backups. `[P]`

The chosen direction keeps the Supabase software and its identity model, and runs it on infrastructure the owner controls. GoTrue, the `auth.*` schema, the 223 `auth.uid()`/`auth.jwt()` predicate occurrences in 50 of the 223 migration files, the 13 `backend/src` files using `auth.admin.*`, and `supabase_flutter` do not change. `[P: measured in this checkout: grep -rhoE "auth\.(uid|jwt)\(\)" supabase/migrations | wc -l; grep -rlE the same pattern | wc -l; ls supabase/migrations/*.sql | wc -l; grep -rl "auth\.admin\." backend/src | wc -l. The earlier figures of 209, 41 and 12 did not reproduce.]` The Supabase self-hosted stack is Apache 2.0. `[P: github.com/supabase/supabase LICENSE]` Component licences (GoTrue, storage-api) are not yet read. `[U: read their LICENSE files]`

## Decision

Production runs as self-hosted software on one Oracle Always Free Ampere A1 instance in the home region, behind Cloudflare DNS and Tunnel. Specifically:

- The Supabase core (Postgres, GoTrue, storage-api, Kong or Caddy) and the NestJS backend run as long-running containers in one compose project on the VM.
- Static portal and marketing assets are served from Cloudflare Pages. Files go to Cloudflare R2 through storage-api with `STORAGE_BACKEND=s3`.
- Recurring hosting is $0 only inside the envelope in "What will be true". "Free" means this self-hosted VM plus the paid items in "Costs". It never means absolutely free.
- Development stays on `docker-compose.yml` and `backend/Dockerfile`. Hosted Supabase and Vercel are not used for the target. Cutover happens only after Tier B evidence (strategy §1) exists on the real target.

At cutover the three Vercel projects are deleted (migration step 5). Rollback and recovery procedures for the VM are in the runbook `docs/ops/SELFHOST_RUNBOOK.md`; the strategy does not define a Vercel fallback, so none is assumed here.

## Architecture (strategy §4.1)

| Component | Choice | $0 envelope | Status |
|---|---|---|---|
| Compute and DB | Oracle Always Free Ampere A1, one instance, home region | 2 OCPU / 12 GB (1,500 OCPU-h and 9,000 GB-h per month), 200 GB block, 5 volume backups, 10 TB egress | `[P: docs.oracle.com]`. Commercial use `[U: owner reads FAQ]`. JNB A1 capacity `[U: console check before tenancy creation]`. No SLA, no support ticket. |
| Containers | Postgres (Supabase image), GoTrue, storage-api, Kong or Caddy, NestJS long-running, host cron, Prometheus/Loki/Grafana (optional), Meilisearch (optional) | Within 12 GB. Stack minimum 4 GB, recommended 8 GB+ `[P: supabase docs]` | Container memory limits so an export burst cannot OOM-kill Postgres `[N]`. Long-running Nest removes the 300 s `maxDuration` constraint `[P: backend/vercel.json:7]`. |
| Scheduler | Host cron for the five jobs (per-minute drain, 5-minute payment cleanup, hourly lifecycle, daily purge, hourly retention) | $0 | `[P: backend/vercel.json]` |
| Long requests | Every PDF/Excel export through the existing `job_queue`, delivered by signed URL. Nothing synchronous over about 60 s. | $0 | `[N]`. Cloudflare proxy origin timeout about 100 s `[U: confirm on developers.cloudflare.com status-code page]` |
| Edge functions | Port the 21 referenced functions into NestJS, webhooks first (`mpesa-webhook`, `stripe-webhook`, `whatsapp-webhook`). Delete the 46 zero-reference functions. | $0 | `[N]`. Passkeys, email and SMS are already superseded in NestJS `[P]`. |
| Portal SPA | Cloudflare Pages with `_headers` (at most 100 rules, 2,000 characters per line) for CSP and `sw.js` | 500 builds per month, 1 concurrent | `[P: Pages limits and headers docs]`. Commercial use on Free `[U: owner reads Self-Serve Subscription Agreement]` |
| Marketing | Decision required: (a) hash-CSP and `output: 'export'` on Pages, removing `headers()` in `apps/marketing/src/app/layout.tsx:29` and `apps/marketing/src/proxy.ts`; or (b) OpenNext on Workers under 100K requests per day and 10 ms CPU | $0 either way | Not in the original budget. `[P: verified in this checkout]` |
| Files | storage-api with `STORAGE_BACKEND=s3` to R2. The `uploads` bucket and signed-URL API are unchanged. | R2 10 GB, free egress | `[P: strategy cites .env.sample; that file is absent in this checkout]`. R2 acceptance run `[U: upload, sign and download test]` |
| Backups | WAL archiving (pgBackRest or WAL-G) or hourly `pg_dump`, encrypted at rest, to R2 and to a second target outside Cloudflare (Oracle Object Storage Always Free `[U: confirm quota]`, Backblaze B2 `[U: confirm 10 GB]`, or encrypted pull to the owner's Mac). Plus 5 Oracle volume backups. | $0 | `[N]`. RPO minutes instead of 24 h. The GitHub backup workflow (`.github/workflows/backup-database.yml`) declares `runs-on: ubuntu-latest` `[P: file line 14]`, a GitHub-hosted label. Its last run `[U: check the Actions run history]`. |
| Edge, DNS, TLS | Cloudflare free DNS and proxy. Tunnel, so no inbound ports are open. | $0 | Tunnel free status `[U: Zero Trust plan page in dashboard]`. Africa PoP `[U]` |
| Email | SMTP relay over 587 (Oracle blocks outbound 25 `[P: Oracle KB via search]`). Resend Free 3,000 per month and 100 per day; Pro $20 per month for 50,000. | $0 only under 100 per day | A 500-student school exceeds 100 per day on invites alone `[N]`. Owner decision (§6). |
| Push | FCM | No cost `[P: Firebase Spark]` | |
| Build | arm64 images built on the owner's Mac, pushed to a registry, pulled on the VM. Never built on the VM. | $0 | Heap: `backend/package.json` `lint:ci` sets `--max-old-space-size=4096` `[P]`. `backend/Dockerfile` sets no heap, and 3072 MB appears in no backend source. The 4096 MB and 3072 MB container heap figures are a sizing decision of this ADR `[D]`, not a provenance fact. Registry `[U: free private-registry choice]`. Prisma arm64 engine `[U: build, prisma generate and one query on Apple Silicon; add binaryTargets or a Debian base if needed]`. `backend/prisma/schema.prisma` has no `binaryTargets` `[P: verified in this checkout]`. |
| Observability | Self-hosted Grafana, Loki and Prometheus, optional | $0 | RAM cost `[N]`. Sentry and PostHog free tiers `[U]` |

## Must leave or unsuitable (strategy §4.2)

- Vercel Hobby: non-commercial only; payment processing is commercial; daily-only cron. `[P: fair-use 2026-09-14; cron docs 2026-07-15]` All three Vercel projects move.
- GitHub Pages: no commercial SaaS. `[P]`
- Supabase Free: paused after 7 idle days, no backups. `[P]`
- Neon Free: 5-minute suspend, 1 GB per project. `[P]`
- Render Free Postgres: expires at 30 days. `[P]`
- Fly: no free tier. `[P]`
- Koyeb: no free compute. `[P]`
- Railway: $1 per month credit. `[P]`
- Google Free Tier: US regions only. `[P]`
- Startup credits (Cloudflare Tier 3 $10k bootstrapped for one year; Microsoft $5k after verification; AWS Activate up to $200k; Vercel up to $30k) are a bridge, not free. `[P]`

Drop from the Supabase stack: Studio, Realtime (zero client subscriptions `[P]`), edge-runtime (after porting), imgproxy and Supavisor (NestJS is long-running; use a small direct pool). `[N]`

## Risks and controls (strategy §4.3)

- **Idle reclamation.** Oracle deems an A1 idle only when CPU, network and memory are all below 20% at p95 for 7 days. `[P: docs.oracle.com Always Free]` A 12 GB host running Postgres, GoTrue, storage-api, NestJS and Prometheus does not fall to 2.4 GB resident when traffic stops. `[N]` The earlier claim that a drain adds steady load is withdrawn. The claim that a three-week holiday reclaims the VM is rejected. Control: keep resident services running (not synthetic load), alarm at 25% on each axis through OCI monitoring, and automate a rebuild from compose, migrations and the latest backup, so reclamation costs the RTO measured in drill B5, not the platform. Whether a PAYG upgrade exempts reclamation `[U: Oracle support, available only after upgrade]`.
- **Over-limit.** Disabled, then deleted after 30 days. `[P]` Control: one instance, hard-sized.
- **Capacity.** "Out of host capacity" in the home region is documented and chronic. `[P: Oracle docs and forums]` The home region is irreversible for Always Free. `[P]` Control: check JNB A1 availability before creating the tenancy. Otherwise pick the nearest EU region and record the latency cost against drill B6.
- **Single VM, single region, no SLA, no support.** Control: backups above, a monthly restore drill (B5), and the SLO at 99.5% with declared maintenance windows until a second node exists (owner decision).
- **Account concentration.** One Cloudflare account holds DNS, Tunnel, Pages and R2. One Oracle account holds compute and data. Provider callbacks pin to them: M-Pesa at `subscription-mpesa-provider.helper.ts:40-42`, WhatsApp at `WhatsAppConfigDialog.tsx:120`, Stripe, MTN. `[P]` Control: second backup target outside Cloudflare; callback URLs behind the owner's domain, not provider hostnames.
- **Load.** Two OCPUs run everything. `pdfkit`, `jspdf` and `exceljs` bursts are a risk. `[P]` Control: queue all exports; container limits.
- **Data-protection law.** Kenya ODPC registration is mandatory, KES 2,000 to 25,000 per two years. `[P: secondary]` Reg 26(2) may require a Kenyan serving copy (precondition 2). Nigeria NDPA/GAID registration is ₦100,000 to 250,000 by tier, with annual audit returns. `[U: conflicting sources]` South Africa Information Officer registration is free. `[P: secondary]` Section 72 restricts export. `[P]` Every tenant outside the VM's country is a cross-border transfer. `[N]` Control: the DPA pack (B10), with the counsel question answered before infrastructure spend.
- **Deliverability.** Fresh-IP Postfix lands in spam, and port 25 is blocked. `[P]` Use the relay. SMS sender-ID registration lead time is 2 to 14 business days. `[P: secondary]`
- **Provider and maintenance burden.** The owner carries GoTrue CVE patching, JWT-secret rotation, the `service_role` key on one VM, and SMTP. `[P: self-hosting docs require production SMTP]` Control: patch cadence and secret rotation in the runbook; the trade is recorded as an owner decision (below).

## Migration steps (strategy §4.4)

1. This ADR, superseding ADR-002's Vercel host for production. ADR-003's poll-based feed is unchanged. `[P: no long-lived connections in §5]`. It records the terms and counsel answers when they arrive.
2. Code preparation, starting now in `dev`: a long-running Nest bootstrap beside `backend/api/index.js`; `SCHEDULER_MODE=host-cron`; exports through `job_queue`; port the 21 edge functions and delete the 46; new CSP `connect-src`; marketing CSP route; removal of the three direct browser Auth calls, which is an ADR-005 blocker regardless of host. `[P]`
3. Infrastructure: A1 in the home region; compose containing Supabase core, backend, proxy and optional monitoring; Cloudflare DNS and Tunnel; Pages projects; R2 bucket; backup targets.
4. Data: there is no live production data today `[P: owner memory]`. Apply migrations fresh. A hosted test project, if one exists, moves by `pg_dump` and restore inside the same GoTrue schema, so no identity remap is needed. `[N]`
5. Cutover: DNS to Cloudflare; repoint provider callbacks; delete the Vercel projects. Cutover is blocked until both preconditions are met.
6. Prove Tier B on the real target, then open the 28-day Tier C window (strategy §1).

## Costs (strategy §4.5)

"Free" here means the Oracle VM and Cloudflare free tiers plus the items below. It does not mean absolutely free. The strategy's honest floor for one real school tenant is about $20 per month for email above 100 messages per day, plus per-message SMS, payment-provider percentages, $124 first-year app-store fees, the domain, and data-protection registration fees. The hosted alternative (Supabase Pro plus Vercel Pro) is about $45 per month. The free path costs roughly 8 to 15 unpaid hours per month `[N estimate]`. That trade is the owner's (below).

| Item | Amount | Tag |
|---|---|---|
| Oracle A1 compute, block and egress inside the envelope | $0 per month | `[P]`; terms `[U]` |
| Cloudflare Pages, R2 up to 10 GB, DNS | $0 per month | `[P]`; terms `[U]` |
| FCM | $0 | `[P]` |
| Email | $0 under 100 per day; $20 per month Resend Pro above it | `[P]` |
| SMS | Per message. Kenya local roughly KES 0.40 to 0.80. Sender-ID registration free to KES 15,000 one-off by vendor. | `[P: secondary]`; rate cards `[U]` |
| Payment providers | Percentage per transaction | `[U]` |
| Apple Developer Program | $99 per year | `[P]` |
| Google Play | $25 once | `[P]` |
| Domain | Non-zero | `[U]` |
| ODPC Kenya registration | KES 2,000 to 25,000 per two years, by category | `[P: secondary]` |
| NDPC Nigeria registration | ₦100,000 to 250,000 by tier, plus annual audit return | `[U: conflicting]` |
| South Africa Information Officer | Free | `[P: secondary]` |
| Kenyan serving copy, if Reg 26(2) applies | Non-zero, unpriced | `[U: counsel]` |
| AI features (`@anthropic-ai/sdk`, `@google/generative-ai`) | Per use if enabled | `[P: dependencies]` |
| Sentry or PostHog beyond free tiers | Non-zero | `[U]` |
| Owner time | About 40 hours build-out; 8 to 15 hours per month steady state | `[N]` |

## What will be true (strategy §4.6)

- Recurring hosting is $0 per month if and only if usage stays inside: one A1 at most 2 OCPU / 12 GB, at most 200 GB block, at most 10 TB egress; Pages at most 500 builds per month; R2 at most 10 GB; email at most 100 per day or $20 per month.
- Fixed and variable non-zero costs are exactly the table in "Costs".
- There is no SLA. One VM, one region. RPO is minutes (WAL or hourly dump). RTO is as measured in the monthly drill. Reclamation and capacity risks are monitored, with automated rebuild.
- Supabase software runs under the owner's control with zero auth or RLS code changes. Hosted Supabase and Vercel are not used.
- The word "free" stays valid only after the Oracle and Cloudflare commercial terms are read and recorded as permitting commercial use, and after counsel has answered Reg 26(2).
- Compliance obligations (registrations, DPA, breach runbook) exist regardless of host. They are owner tasks with fees.

## Owner decisions (strategy §6, open)

1. Accept the Oracle Always Free and Cloudflare Free commercial-use terms as read, or reject the free path.
2. Act on counsel's Reg 26(2) answer: fund a Kenyan serving copy, or exclude Kenya from the first release profile.
3. Email budget: $20 per month Resend Pro, or hard-cap at 100 per day application-side with absence alerts by push and SMS only.
4. Oracle PAYG upgrade with a card, to reduce reclamation and capacity risk. A misconfiguration then produces a bill. Or stay Always Free and accept automated rebuild as the control.
5. Home region, if JNB has no A1 capacity.
6. SLO target: 99.5% with declared maintenance windows (proposed) or 99.9% with a funded second node.
7. Marketing CSP route: hash-CSP static export, or OpenNext on Workers under the free caps.
8. Release-profile module set and size band, frozen by hash.
9. Registration spend per target country, and the order of countries.
10. The trade: about $45 per month hosted versus about 8 to 15 unpaid hours per month plus tail risk on one VM with no SLA.

## Consequences

- ADR-002 is superseded for production. Its body stays as history.
- Production operations move to `docs/ops/SELFHOST_RUNBOOK.md`. Vercel rollback and cron guidance in ADR-002 no longer applies once cutover completes.
- Cutover cannot happen until both preconditions are recorded.
- Nothing in this ADR is a production change. It is a decision record and runbook only. No infrastructure has been provisioned, and no external service has been called.
