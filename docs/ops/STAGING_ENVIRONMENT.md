# Staging environment plan

> **Census item:** LB-30 (design, with prepared and disabled configuration).
> **Prepared:** 2026-10-07 by LANE-OPS on `feature/ops-readiness`.
> **Needed for:** the launch-candidate stage (target 2026-11-28, mandate D3.3).
> **Governing text:** ADR-002 (`HOST-AC-001` to `HOST-AC-006`), ADR-005 (same-origin
> `/api`, cookies), ADR-007 and LB-10 D10-3/D10-9 (staging selectors and the
> publication baseline), `INV-VERIFY-035`, `docs/OWNER_ACTIONS.md` section 4
> (provider quarantine), `OWNER_PENDING_MIGRATIONS.md` Phase B (rehearsal on a
> restored copy), `PREFLIGHT_CHECKLIST.md` Gate 7 (staging rehearses
> configuration, secrets, migrations, backup/restore, suspension, rollback and
> forward recovery).
>
> **Nothing here was created, configured or deployed.** The design is
> executable by the owner in the order of section 9; the prepared changes are
> inert files under `docs/ops/staging/` and `docs/ops/pending-bound-edits/`.
> Marks: **[M]** measured from a cited file or the read-only GitHub API on
> 2026-10-07; **[P]** proposal for the owner (`OPS-STAGING-001`); **[D]** depends
> on another lane.

## 0. Summary

- **Staging does not exist [M].** `deploy-staging.yml` builds only a portal
  preview, has no backend, no `/api` rewrite and no persistent hostname, and **cannot
  run today**: the repository has no `staging` GitHub environment (the API answers
  404) and none of the secrets it names (`STAGING_SUPABASE_URL`,
  `STAGING_SUPABASE_KEY`, `VERCEL_TOKEN`, `SLACK_WEBHOOK`) exist.
- **Everything deployed on Vercel is contained [M].** `ReleaseAdmissionGuard`
  refuses product traffic on any runtime with `NODE_ENV=production`, `VERCEL=1`
  or any `VERCEL_ENV`, previews included. A staging that can sign anyone in
  therefore needs the ADR-007 envelope (LB-09) with a staging boot policy and a
  staged publication baseline (LB-10 D10-9 route (a)). Until then staging can
  prove only the **contained** phase.
- **Recommended shape [P]:** two new Vercel projects (backend, portal), both
  connected to the repository with **`dev` as the production branch** so that the
  staging backend's own "production" deployments run its crons; a separate
  Supabase project; Deployment Protection on **All Deployments** with Vercel
  Authentication (no paid add-on) and a bypass secret for automation; no new
  GitHub secrets for deployment; a manual smoke workflow with three secrets and two
  owner-set origin variables that say where those secrets may go.
- **The `/api` hop is the sharp edge.** `vercel.json` cannot read environment
  variables, and the two existing portal configurations already diverge. The
  prepared design uses **host-conditional rewrites with an explicit rule per host
  and no default**, so an unknown host (a preview, a forgotten alias) can never
  reach a real backend.
- **Prepared and disabled:** `staging/portal-rewrites.fragment.json`,
  `pending-bound-edits/staging-smoke.yml.proposed` with its patch (proven against
  twelve stub scenarios, section 6), the secret-name inventory (section 4.6),
  and the staging profile table (section 5).

## 1. Facts that shape the design [M]

| Fact | Source |
| --- | --- |
| Staging deploys are manual and portal-only; "there is no persistent staging hostname"; the job needs `environment: staging` and `STAGING_SUPABASE_URL`/`STAGING_SUPABASE_KEY` | `.github/workflows/deploy-staging.yml:1-6, 36-41` |
| Repository secrets that exist: `API_BASE_URL`, `DATABASE_URL`, `PROD_SUPABASE_KEY`, `PROD_SUPABASE_URL`, `SENTRY_DSN`, `SUPABASE_ANON_KEY`, `SUPABASE_URL`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `VERCEL_PROJECT_ID_MARKETING`. No `VERCEL_TOKEN`. Repository variables: `PR_SPEC_APP_ID`, `PR_SPEC_APP_SLUG` only | `gh api repos/MILTONADINA/BrightPath/actions/secrets` and `.../variables`, names only, 2026-10-07 |
| GitHub environments that exist: `Production`, `Production – bright-path` (2026-04-04), `Production – brightpath-backend` (2026-05-29), `Production – marketing`, `Production – africa-hub-z9fi`, and matching `Preview – ...` ones; **no `staging`**. The `<Production|Preview> – <project>` names are how Vercel's GitHub integration reports deployments, so the portal (`bright-path`), the backend (`brightpath-backend`) and marketing are **probably Git-connected** already (confirm in the dashboard) | `gh api repos/MILTONADINA/BrightPath/environments` |
| The `deploy-production` workflow likewise needs `VERCEL_TOKEN` and only auto-runs when `vars.PORTAL_AUTODEPLOY == 'true'` (unset) | `.github/workflows/deploy-production.yml` |
| Two portal configurations apply by Root Directory: repository-root `vercel.json` (build `portal-typecheck-ratchet` then the portal build, output `apps/portal/dist`, adds COEP `credentialless` and CORP `same-origin`) and `apps/portal/vercel.json` (output `dist`, region `iad1`, `sw.js` no-cache, CORP `cross-origin`, a longer Permissions-Policy, no COEP). Same CSP in both | the two files at `e75af030d` |
| `origin/feature/d3-session-bff` adds an identical `/api/:path*` rewrite to **both** files, destination the **production** backend `https://brightpath-backend-delta.vercel.app` | `git diff e75af030d origin/feature/d3-session-bff -- vercel.json apps/portal/vercel.json` |
| The backend's crons are defined in `backend/vercel.json`; Vercel calls cron paths on a project's **production deployment URL** only | `backend/vercel.json`; Vercel Cron Jobs documentation |
| Branches are `main`, `dev` and short-lived `feature/*` only | `docs/ops/BRANCHING_STRATEGY.md`, owner policy 2026-09-29 |
| The smoke validator accepts only an exact `https://<name>.vercel.app` origin, no port, path or query | `scripts/validate-vercel-deployment-url.py` |
| Deployment Protection: Standard protects every deployment except production domains; **All Deployments** also protects production domains and generated URLs, with Vercel Authentication needing no paid add-on; Password Protection is $20 per month per protected project on Pro; a bypass-for-automation secret lets a CI job through | Vercel documentation, `last_updated` 2026-09-15 (verify at purchase) |
| A manifest binds the Vercel environment, project id, commit and catalogue digest; previews never match a selector | LB-10 D10-3; `RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md` |
| Production data policy: no real learner data may be copied into a non-production system | `BP-GLOBAL-AC-007`, `OWNER-LEGAL-001` [P] |

## 2. Target topology [P]

```text
GitHub repo  --(dev)-->  Vercel project  brightpath-backend-staging  (Root: backend, Production Branch: dev)
                           own env values, own crons (production deployments of this project),
                           own Sentry environment, own BFF keys, own CRON_SECRET
             --(dev)-->  Vercel project  brightpath-portal-staging   (Root: apps/portal, Production Branch: dev)
                           /api/* -> https://<staging backend host>   (host-conditional rewrite, 4.4)
                           Deployment Protection: All Deployments + Vercel Authentication
Supabase project  brightpath-staging  (second project; quarantined exactly like production)
GitHub environment  staging  (3 secrets and 2 origin variables, for the smoke workflow only)
```

Names are examples; the owner chooses the project names and the `*.vercel.app`
hosts. The staging pair must be able to run **while production is down** and must
never share a credential, a key, a database, a cron secret, an origin or a Sentry
project with production.

## 3. Decisions this design needs (`OPS-STAGING-001`)

| # | Question | Recommendation | Consequence of the alternative |
| --- | --- | --- | --- |
| S-1 | Git-connected projects (G) or workflow-driven deploys (W) | **G.** No Vercel token in GitHub; the existing manual `deploy-staging.yml` stays dormant | W needs `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `STAGING_SUPABASE_*`, the `staging` environment and still a Git-connected backend (the backend deploys by Git integration only) |
| S-2 | Staging branch | `dev` is the Production Branch of both staging projects; the candidate for a release is whatever `dev` holds | A `staging` branch violates the owner's branch policy |
| S-3 | Hostnames | Staging uses the generated `*.vercel.app` project hosts (the smoke validator and `INV-VERIFY-035` require them); a custom staging domain is a later, separate change that also amends the validator | A custom host now means editing a protected script and its clause |
| S-4 | Access | **All Deployments** protection with Vercel Authentication; a bypass secret for the smoke job and the canary | Public staging exposes a pre-release system and its error pages; Password Protection costs $20 per month per project |
| S-5 | Data | Synthetic only. The one exception, a restored copy of the production dump for migration rehearsal (`OWNER_PENDING_MIGRATIONS.md` Phase B), is allowed only while production holds no real school data, and is destroyed after the rehearsal | After the first real record, staging never receives production data |
| S-6 | Email | A sandbox or test-mode provider key; recipients are owner-controlled addresses only | A live key in staging can mail real people |
| S-7 | Supabase staging plan | The same plan and settings as production (custom SMTP, network restrictions, Data API off, Realtime off, signups off), so the cutover is proven on what it ships on | A Free staging project pauses when idle and lacks those settings |

## 4. Configuration, by component (names only)

### 4.1 Supabase staging project

Apply the same list as production, in this order and with receipts
(`docs/OWNER_ACTIONS.md` section 4, `OWNER_PENDING_MIGRATIONS.md`): Data API off,
Realtime off, signups and anonymous sign-in off, every application bucket private,
Edge functions redeployed in their contained form, the ambiguity query run, the
full migration queue rehearsed then applied, postconditions and hostile probes. Add
the file-lifecycle ETag check of `FIRST_SCHOOL_CUTOVER.md` section 6.4 with a
disposable object. Create the synthetic tenants of section 5.

### 4.2 Backend staging project

Root Directory `backend`; Production Branch `dev`; install and build commands and
the function limits (`maxDuration` 300, 1024 MB) come from `backend/vercel.json`
unchanged. **"Automatically expose System Environment Variables" must be on**,
otherwise `VERCEL_GIT_COMMIT_SHA` is absent and `/health/detailed` reports
`checks.artifact` as `down`. Environment names (values differ from production):

```text
Database       DATABASE_URL*, DIRECT_URL
Supabase       SUPABASE_URL*, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY*, SUPABASE_JWT_SECRET*
Application    ENCRYPTION_KEY*, CRON_SECRET, FRONTEND_URL*, SENTRY_DSN
               (* validated at boot by a Joi schema: a missing one stops the function from starting)
BFF (11)       BFF_WEB_SESSION_ENABLED, BFF_PORTAL_ORIGIN, BFF_PROVIDER_API_KEY, BFF_PROVIDER_TIMEOUT_MS,
               BFF_SESSION_ACTIVE_KEY_ID, BFF_SESSION_KEYS, BFF_SESSION_IDLE_SECONDS,
               BFF_SESSION_ABSOLUTE_SECONDS, BFF_LOGIN_ATTEMPT_SECONDS, BFF_REFRESH_ATTEMPT_SECONDS
               (and SUPABASE_URL above is the eleventh)
Email          RESEND_API_KEY (test mode), MAIL_FROM
Tuning         JOB_DRAIN_BUDGET_MS, JOB_DRAIN_BATCH, THROTTLE_SHORT, THROTTLE_MEDIUM, THROTTLE_LONG   (optional)
Envelope [D]   the staging boot-policy configuration; names are defined by LB-09 (NO_TRUST_ROOT until provisioned)
Absent         STRIPE_*, MPESA_*, AFRICASTALKING_*, ANTHROPIC_API_KEY (profile disables them)
```

`BFF_PORTAL_ORIGIN` and `FRONTEND_URL` equal the staging portal's exact origin
(HTTPS, no path). BFF keys: generate a **new** set; never reuse production's.

### 4.3 Portal staging project

Root Directory `apps/portal`; Production Branch `dev`. Build environment names:
`VITE_ENABLE_BFF_WEB_SESSION` (`true`), `VITE_SUPABASE_URL`,
`VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`,
`VITE_STORAGE_ENCRYPTION_KEY` (the schema requires 32 or more characters in a
production build), `VITE_ENV`, `VITE_APP_VERSION`. **Unset:** `VITE_SENTRY_DSN`,
`VITE_POSTHOG_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY` (profile option A of LB-26);
`VITE_ENABLE_PWA` and `VITE_ENABLE_OFFLINE_MODE` stay false.

### 4.4 The same-origin `/api` hop (prepared, disabled)

`staging/portal-rewrites.fragment.json` holds the rewrites. Properties:

- one rule per portal host, matched with `has: [{ type: "host", value: { eq: ... } }]`;
  Vercel documents `host` as a rewrite condition and external absolute URLs as
  valid destinations (it proxies, so `Set-Cookie` must pass through: proven by the
  smoke's cookie checks);
- **no default**: a host without a rule gets the SPA fallback for `/api/*`, which
  returns HTML. A canary or the smoke detects that (`The /api hop returned something
  that is not JSON`), and no request reaches any backend;
- placed before the SPA fallback;
- the production portal host and its custom domain (LB-29) each need their own
  rule, so adding an alias is a reviewed change, not an accident.

D3-SESSION currently writes **one unconditional rule to the production backend** in
both configurations (above). With it, a staging or preview portal would call
production. The fragment replaces that rule; the change belongs to the portal
lane's pull request, because it edits files that branch also edits.

### 4.5 One authoritative portal configuration

The file that applies depends on the Vercel project's Root Directory; the two
differ in COEP, CORP, Permissions-Policy, `sw.js` caching and build commands
(section 1). Pick `apps/portal/vercel.json` (the deploy workflows already use
`working-directory: apps/portal`), make the repository-root file identical or
remove it in the same change, and add a check that the two cannot diverge again.
Until then, **record in each release receipt which file the Root Directory selects.**

### 4.6 GitHub

No deployment secret is needed under Option G. The manual smoke workflow reads
three secrets from a **`staging` environment** (create it first):
`STAGING_PROTECTION_BYPASS`, `STAGING_CANARY_EMAIL`, `STAGING_CANARY_PASSWORD`,
and two **variables** of the same environment, `STAGING_PORTAL_ORIGIN` and
`STAGING_BACKEND_ORIGIN`, set by the owner to the exact staging origins
(`https://<name>.vercel.app`, no path). Whoever can dispatch the workflow chooses
its two URL inputs, and the validator accepts any `*.vercel.app` project, so
without the variables a dispatcher could aim the run at a project of their own
and receive the bypass secret and the canary password. The first step therefore
refuses to proceed, before any request is made, unless both inputs equal the two
variables (a missing or malformed variable also fails), and each secret is
exposed only to the step that sends it. Optionally add **required reviewers** to
the environment so every run needs the owner's approval. The canary account is the
synthetic identity-scope principal of
`OPERATIONAL_READINESS.md` section 4 (A05); rotate its password quarterly. Under
Option W add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`,
`STAGING_SUPABASE_URL`, `STAGING_SUPABASE_KEY` and optionally `SLACK_WEBHOOK`.

## 5. The staging profile under the release envelope [D]

A staging profile is a signed manifest like any other; it is not a bypass. Draft
contents (to be settled with LANE-RELEASE and `LB-10`):

| Item | Staging | Notes |
| --- | --- | --- |
| Profile id | `FIRST_SCHOOL_STAGING` (draft) | derived from list A of `FIRST_SCHOOL_PORTAL_V1` plus the publication baseline |
| Selector | the staging backend **project id**, its Vercel environment (`production` inside that project), the exact commit, the catalogue digest | previews and the production project never match |
| Activation order | publication baseline `ENABLED` (sign-in set only), then the internal cohort `STAGED` | LB-10 D10-9 option (a); staged-only leaves every pre-authentication request refused |
| Cohort | one **internal test tenant** with synthetic data and **at least two sibling leaf schools**, plus a second tenant for cross-tenant denial tests | `ADR-006`, `BP-AUTHORITY-AC-002`; the one-school production cannot supply this evidence |
| Keys | a staging boot policy with **different** keys and quorum from production | LB-10 D10-1 to D10-4; decided about 2026-11-01 |
| Enabled rows | list A; no list B row, no provider, no file operation unless the profile says so | R7 |
| Observation | the contained phase from the first deploy; the activated phase from the baseline | section 6 |

## 6. Smoke checks (prepared, disabled)

`pending-bound-edits/staging-smoke.yml.proposed` is a **manual** workflow with four
inputs (portal URL, backend URL, phase, expected commit). It validates both URLs with
the existing validator, then:

| Phase | Check | Fails when |
| --- | --- | --- |
| both (first step, before any request) | both inputs are the exact staging origins the owner set in `STAGING_PORTAL_ORIGIN` and `STAGING_BACKEND_ORIGIN` | a variable is missing or malformed, or an input is any other `*.vercel.app` origin: nothing is sent |
| both | portal root is the BrightPath SPA shell and manifest | wrong application, protection blocking (needs the bypass secret) |
| both | `GET <portal>/api/v1/health` returns **JSON** `status: ok` | the rewrite is missing or points elsewhere (the SPA answers) |
| both | `GET <backend>/api/v1/health/detailed`: `version` equals the commit, `provider` is `vercel`, `artifact` and `database` are `up` | wrong build, system variables off, database down |
| contained | readiness is HTTP **503** and `checks.releaseAuthority` is `down` (the **expected** state) | the guard is not live, or reports up |
| activated | `releaseAuthority` is deliberately not asserted (its meaning changes when the envelope lands, gap G2) | |
| both | a product route no profile enables (`GET /api/v1/queues/status`), through **both** origins, returns the registered 503 | the guard is bypassed or the route is open |
| activated | canary login then logout with the exact ceremony headers: cookie `__Host-bp_session`, `Secure`, `HttpOnly`, `Path=/`, `SameSite=Lax`, **no** `Domain`; `Cache-Control` has `no-store`; the login response carries the CSRF value; logout returns 204; the old cookie then returns 401 | any cookie attribute, caching or revocation fault |

**Proof of the prepared workflow.** Two proofs, both local. (1) The target guard
(the first step): `scripts/ops/staging-smoke-guard.test.mjs` extracts that step's
script from the workflow text and runs it with bash: the owner's two origins pass
(whatever their case or trailing slash); another valid `*.vercel.app` origin, a
swap, a look-alike, an unset, empty or malformed variable, and every older check
fail before anything is exported; no secret is exposed to that step or to the
whole job; the same file checks that neither prepared workflow names a
repository script in a run block (the spec traceability gate treats that as an
executed script). Six recorded mutations (`S01` to `S06` in
`docs/ops/mutation-proof/run.py`) are each killed by it. (2) The request steps:
`docs/ops/pending-bound-edits/staging-smoke-loopback-proof.py` runs their scripts
unchanged except for dropping the `https`-only curl flags, with bash and curl,
against two loopback servers emulating the portal and the backend: 2 passing
scenarios (contained, activated) and 10 failing scenarios, each failing at the
intended step with the intended message: SPA fallback on `/api`, wrong commit,
database down, `releaseAuthority` up in the contained phase, an open product
route, cookie without `Secure`, cookie with `Domain`, cacheable login response,
failing logout, and a revoked session that still authenticates; and no fabricated
secret appears in any output. It was re-run on 2026-10-07 on the edited workflow
(12 of 12 as intended). Note that curl's `--retry` also retries the **expected**
503 answers, so a contained-phase run spends about nine seconds on each. It has
not run against Vercel. It cannot show cross-tenant isolation (two tenants needed;
LB-21 and LB-34) or latency (calibration, `OPERATIONAL_READINESS.md` 2.3).

## 7. Isolation and data rules

- Separate credentials everywhere; the staging service-role key never appears in
  a production project, a GitHub variable, a chat or a note.
- Synthetic data only (S-5). A restore rehearsal from the production dump is done
  on the staging project while it is still allowed, and the project's data is
  reset afterwards.
- Staging mail goes to owner-controlled addresses; no payment, SMS or push
  provider is configured.
- Crons run (it is the project's production deployment): the drain, retention and
  lifecycle jobs are rehearsed for real, including `CRON_SECRET` rotation and the
  rollback reconciliation of `RUNBOOKS/CRON_FAILURE.md`.
- Staging error reports go to a separate Sentry environment or project.

## 8. Costs and plan facts to verify at purchase

A second Supabase project and a second and third Vercel project (the Vercel plan is
per team, not per project; check the team's project and seat limits); Supabase
compute for staging (Micro is enough to rehearse a migration queue, but the
restore time measured there is not the production figure); the Vercel
Observability add-on only if `OPS-ALERTING-001` Option B is chosen. Prices in
`docs/LAUNCH_REQUIREMENTS_AND_BUDGET.md` are a June 2026 snapshot. `LB-28` is the
owner's purchase packet.

## 9. Order of work (what turns the prepared items on)

1. `OPS-STAGING-001` answered; `LB-28` purchases made; `LB-26` telemetry option known.
2. Supabase staging project created and quarantined; migration queue rehearsed and
   applied (`LB-31`); ETag check with a disposable object.
3. Vercel backend-staging and portal-staging projects created; environment names set
   (4.2, 4.3); protection **All Deployments**; the bypass secret created.
4. The portal lane merges the rewrite fragment into the **one** authoritative
   portal configuration with the real hosts (4.4, 4.5) through a normal pull request.
5. GitHub `staging` environment created with its three secrets and its two origin variables (`STAGING_PORTAL_ORIGIN`, `STAGING_BACKEND_ORIGIN`).
6. The smoke workflow patch rides the next signed maintenance transaction
   (`pending-bound-edits/README.md`).
7. **Contained smoke** on the first staging deployment (phase `contained`).
8. LB-09 and LB-10 deliver the staging boot policy, baseline and cohort; **activated
   smoke**; adversarial suites and the LB-34 assessment re-run against staging.
9. The rehearsals of `FIRST_SCHOOL_CUTOVER.md` section 9, each with its receipt.

Steps 1 to 6 need no envelope work and can be done as soon as the plans exist;
step 7 already tells the owner whether the hop, the build identity and the
containment are right.

## 10. Open points

| Point | Why it matters | Owner |
| --- | --- | --- |
| Which portal configuration the production project applies today | the staging project must differ only in the rewrite host | OWNER (read the Root Directory) |
| Whether the portal project has a Git integration: the environment names suggest it does (section 1), which would make Option G consistent for the portal too | confirm in the dashboard | OWNER |
| Whether a free-tier Vercel Authentication session blocks the BFF cookie in a protected browser | the owner's browser tests on staging run behind Vercel login; confirm the staff-like flow works with both layers | first staging run |
| The staging boot-policy configuration names | defined by the envelope | LANE-RELEASE |
