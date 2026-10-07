# OPS-STAGING-001 — Staging topology, access and data rules

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-30; `PREFLIGHT_CHECKLIST.md` Gate 7 (staging rehearsals); sibling of `LB-28` (hosting) and `LB-26` (telemetry) on `origin/feature/release-profile` |
| Accountable | Technical and operations owner (the owner) |
| Status | OPEN |
| Unblocks | `docs/ops/STAGING_ENVIRONMENT.md` steps 3 to 6; every rehearsal of `FIRST_SCHOOL_CUTOVER.md` section 9 |
| Needed by | About a week before the 2026-11-28 staging stage, with `LB-28` |

## Question

How is staging built so that it rehearses what production will run, cannot reach
production, and cannot become a second place where real school data lives?

## Facts

- Staging does not exist: the manual staging workflow cannot run (no `staging`
  environment, no `STAGING_SUPABASE_*`, no `VERCEL_TOKEN`; read 2026-10-07).
- Every Vercel deployment is contained by the release guard; a staging that signs
  anyone in needs the ADR-007 envelope and a staged publication baseline, which
  the release lane plans for mid-November.
- The portal's `/api` rewrite cannot read an environment variable. D3-SESSION
  hard-codes the **production** backend in it, so a staging or preview portal
  would call production unless the rule is host-conditional.
- The GitHub environment names suggest the portal, backend and marketing
  projects are already Git-connected to Vercel.
- Vercel crons run on a project's production deployment; staging must be its own
  project to rehearse them.
- Vercel Authentication on "All Deployments" is free; Password Protection is
  $20 per month per protected project (documentation read 2026-10-07; verify).

## Options

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Two Git-connected staging projects (backend, portal), `dev` as production branch, host-conditional rewrites, All-Deployments protection with Vercel Authentication, a bypass secret for the smoke job, a separate Supabase project of the same plan and settings as production** | Rehearses crons, keys, the rewrite and the quarantine for real; no deployment token in GitHub; staging can run while production is down. Needs a reviewed edit to the portal's Vercel configuration and the manual smoke workflow (prepared), and, in the GitHub `staging` environment, the three smoke secrets plus two variables (`STAGING_PORTAL_ORIGIN`, `STAGING_BACKEND_ORIGIN`) naming the only origins the secrets may be sent to | Two Vercel projects, one Supabase project (see `LB-28`) |
| B. A workflow-driven staging (the existing manual workflow, completed) | Needs `VERCEL_TOKEN` and four more secrets in GitHub; still needs a Git-connected backend staging project; portal preview only | Same projects plus token custody |
| C. No persistent staging: rehearse in local Docker only until production | No cost, no isolation risk; **cannot** prove Vercel behavior (rewrite, cookies, crons, rollback, envelope in a deployed runtime). Gate 7 is not satisfied | $0 |

## Recommendation

**Option A.** Synthetic data only; a restored production dump is allowed for the
migration rehearsal while production holds no real school data and is destroyed
afterwards; staging mail goes to owner-controlled addresses; different keys and
secrets everywhere. Use the generated `*.vercel.app` hosts for staging (the smoke
validator requires them).

## Until decided

The staging stage cannot start; the contained phase can still be rehearsed on the
production-named projects only after the first guarded deployment, which is not a
substitute (`FIRST_SCHOOL_CUTOVER.md` section 9).

## How to answer

"Staging: Option A (or B/C); project names _…_; protection: Vercel Authentication."
