# LB-28 — Hosting plans and projects (Vercel, Supabase staging and production)

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-28; `PRODUCT_SPEC.md` row `OWNER-VERCEL-001`; ADR-002 `HOST-AC-002` |
| Accountable | Product, technical, operations and finance owners (the owner) |
| Status | OPEN; purchases are owner actions |
| Unblocks | The staging environment (LB-30), the Supabase cutover rehearsal and execution (LB-31), backup and restore (LB-32) |
| Needed by | Supabase staging project about a week before the 2026-11-28 launch-candidate stage; production project before the 2026-12-12 cutover target (owner mandate D3.3) |

**Cross-reference, 2026-11-29:** the destination was named on 2026-11-19 in [OWNER-2026-11-19-A](OWNER_DECISIONS_2026-11-19.md#owner-2026-11-19-a): managed services. Provisioning stays deferred under [OWNER-2026-11-27-A](OWNER_DECISIONS_2026-11-19.md#owner-2026-11-27-a). The text below is not rewritten.

## Question

Which plans and projects will host the controlled release?

## Facts

- `backend/vercel.json` schedules crons every minute, every 5 minutes, hourly
  (twice) and daily, with `maxDuration` 300 s and 1024 MB. ADR-002 records that
  Vercel Hobby rejects more-than-daily cron expressions, so Pro (or an approved
  replacement scheduler) is required.
- Prices below are the June 2026 snapshot in
  `docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md`; re-check them at purchase.
  Vercel Pro is $20 per month for one seat. Supabase Pro is $25 per month per
  organization and includes a $10 compute credit, which covers one Micro
  instance; each further project adds its own compute. Point-in-time recovery
  is a $100 per month add-on. Free Supabase projects pause when idle and lack
  custom SMTP and daily backups.
- Live Supabase stays deferred until the staging stage (owner mandate D3.3).

## Options

| Option | Consequence | Cost (June 2026 snapshot) |
| --- | --- | --- |
| **A. Vercel Pro; Supabase Pro organization with two projects, staging and production** | Staging mirrors production settings (custom SMTP, network restrictions, Data API off, Realtime off, signups off), which LB-31 must prove | About $20 + $25 + one extra Micro compute (about $10) per month, plus usage |
| B. Vercel Pro; Supabase Pro for production; free project for staging | Cheaper, but staging differs from production in exactly the settings the cutover must prove, and it pauses when idle | About $45 per month plus usage |
| C. Option A plus point-in-time recovery on production | Restore to the minute instead of the last daily backup | Adds $100 per month |

## Recommendation

**Option A** now, with spend caps on both platforms. Defer C: pair the daily
backup with paper registers kept by the school during the first weeks
([OWNER-OPS-001](OWNER-OPS-001.md)), and revisit once real fee and attendance
history accumulates.

## Until decided

No production capacity or reliability claim (`OWNER-VERCEL-001`); `HOST-AC-002`
stays open. The staging candidate also needs LB-09, because the release guard
answers 503 on Vercel previews.

## How to answer

"Hosting: Option A (or B), buy by _date_; PITR later."
