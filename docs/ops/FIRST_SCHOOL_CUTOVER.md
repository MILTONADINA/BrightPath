# First-school release: orchestration and cutover

> **Census item:** LB-35 (with the release-side of LB-31 and LB-30).
> **Prepared:** 2026-10-07 by LANE-OPS on `feature/ops-readiness`.
> **Governing text:** mandate D3 and D6 (`OWNER_MANDATE_DECISIONS_2026-10-07.md`),
> `BP-OPS-READINESS-001`, `HOST-AC-001` to `HOST-AC-006` (ADR-002),
> `INV-AUTHZ-028`, ADR-004 (branch topology and provenance), ADR-005 (BFF),
> ADR-006 (school scope), ADR-007 (release authority, Proposed),
> `INV-CONTRACT-008` and `INV-CONTRACT-026` (migration order),
> `INV-STORAGE-004`/`005` (file confirmation), `INV-VERIFY-035` (deploy smoke).
>
> This is a **runbook for an event that has not happened**. Every step names who
> does it, what proves it and how it is undone (or says it cannot be). Owner-only
> steps are marked **OWNER**; an agent prepares receipts and never performs them.
> **[M]** measured from a cited source; **[P]** proposal pending an owner answer;
> **[D]** depends on work another lane has not finished. Nothing in this document
> was executed against Vercel, Supabase or GitHub settings.

## 0. Summary

- **Two dates, three events.** (A) The carrier branch lands on `main` and the
  backend auto-deploys with the release guard: from that merge production answers
  `503 RELEASE_AUTHORITY_UNAVAILABLE` on every product route. No live school uses
  the system yet (4.3), so this is a **planned containment window**; it lasts
  until activation. Whether production's database is reachable today is **not
  established [P]**: the nightly backup job's pooler connection has been refused
  since 2026-09-12 [M], which suggests it is not, but the backend's runtime may
  hold a different connection string; 4.2 adds two read-only checks, and nothing
  in this runbook depends on the answer. (B) Staging rehearsal, target 2026-11-28.
  (C) Production cutover, target 2026-12-12, followed by a 28-day observation.
  Both dates are conditional on the ADR-007 checkpoint of 2026-11-15
  (`RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md`, section 7).
- **The first merge is where the rollback floor is born.** Every production
  backend deployment built before the guard serves the whole unreviewed API
  (`ReleaseAdmissionGuard` is absent from `origin/main` and `origin/dev`). A
  rollback to one reopens everything. Section 4.5 records the floor and has the
  owner remove every earlier deployment from the rollback list.
- **Eight rules** (section 1) carry the weight: contained before configured;
  migrate before activate; one tree, one pair; the receipt is the truth; every
  step has a verification and an undo; owner steps are the owner's; nothing is
  enabled that the profile does not list; evidence is bound to the deployed
  artifact.
- **Two surprises the runbooks now plan for.** A manifest binds the exact commit,
  so a *hotfix redeploy needs a new signed manifest* before it serves traffic,
  which puts a signing ceremony inside the recovery time. And a Vercel rollback
  restores environment values as they were when the target was built, so it can
  resurrect a retired key or an old `CRON_SECRET`.
- **Not decided here.** Who signs, with what key, and the keys' custody
  (`LB-10`); the school; the domain; the plans. Packets: `OPS-KEYS-001`,
  `OPS-ROLLBACK-001`, `OPS-STAGING-001` in `owner-decisions/`.

## 1. Rules

| # | Rule | Why | Evidence that it held |
| --- | --- | --- | --- |
| R1 | **Contained before configured.** A runtime serves nothing until the guard, the migrations and the secrets for it are all verified; never the reverse | The envelope has no environment switch; configuration alone can only widen exposure | Contained smoke (4.4) before any secret or migration step |
| R2 | **Migrate before activate, and stay expand-compatible.** The schema the activated code needs is applied, in order, before activation. After launch an expand migration must leave the still-deployed writer valid (`INV-CONTRACT-026`); code may not depend on an unapplied migration except through the named-503 boundary (`INV-CONTRACT-008`) | A missing table is an outage at first use, not at deploy | Ledger confirmation; gate `[43]` green after the ledger advance (section 6) |
| R3 | **One tree, one pair.** Backend and portal are built from one commit and recorded as a pair; the artifact promoted to production has the **same source tree** as the one rehearsed in staging | D3-FILE: a portal older than the backend's contract fails in confusing ways. Manifests bind a commit, and a merge commit differs from the staged commit while the tree can be identical | `git rev-parse <staged>^{tree}` equals `git rev-parse <production>^{tree}` (7.2) |
| R4 | **The receipt is the truth.** Each step writes its identifiers to the release receipt (section 5) before the next step starts | A rollback or an audit needs ids, not memory | Receipt has no empty field at the next gate |
| R5 | **Every step has a verification and an undo, or says it has none** | Solo operator, no second pair of eyes | The step tables below |
| R6 | **Owner steps are the owner's.** Money, keys, plan changes, domain, merges, signing, provider settings, deleting deployments | Mandate: no fabricated approvals; agents never hold these | Marked **OWNER** |
| R7 | **Nothing enabled that the profile does not list.** Provider credentials for disabled rows are **absent**, not unused | G-66: no live payment credentials; profile list C | Environment-name inventory (11.3) |
| R8 | **Evidence is bound to the deployed artifact.** A readiness claim cites receipts for the exact deployment ids and commit, observed through the risk window | `HOST-AC-006`, Gate 7 last item | Section 12 |

## 2. Who does what

| Actor | May | May not |
| --- | --- | --- |
| Owner (Milton Adina) | Everything marked **OWNER**: merge PRs, run the signed maintenance route, change Vercel and Supabase settings, hold and use signing keys, buy plans, name the school, deploy Edge functions, delete deployments, sign activation receipts | Delegate a signature or a provider credential to an agent |
| Claude Code sessions and lanes | Prepare patches, receipts, checklists and read-only inventories; run local Docker proofs; execute read-only `gh` and documented read-only checks | Merge, deploy, change settings, read secrets, touch live Supabase, sign or approve anything |
| The backup contact | Authorize a suspension or a rollback in the owner's absence; read these documents | Hold the signing key unless the owner decides so (LB-10) |
| The school's administrator | Confirm go-live-day results against paper; receive notices | Receive credentials in clear text over chat |

## 3. Preconditions (go or no-go)

Each is a fact someone can re-check. A stage opens only when every row for it is
satisfied; an unmet row is written into the receipt, not waived.

### Stage A: the carrier lands on `main`

| ID | Fact | Who | Source |
| --- | --- | --- | --- |
| A-1 | The merge chain is complete up to the dev to main promotion PR: governance maintenance (G-08), the carrier import (G-09), D3 PRs (G-15), reconciliation (G-16) | OWNER, LANE-MERGE | census LB-13 |
| A-2 | The interim for the public `/contact` form is executed: paused, or its calls to action point at the listed email address (`POST /contact` answers 503 once the guard is live) | OWNER | `LB-08` packet on `origin/feature/release-profile` |
| A-3 | The pre-merge inventory (4.2) exists and has been reviewed | OWNER with an agent | 4.2 |
| A-4 | The hosted CI minutes are available for the post-merge pushes (scans run on `main` pushes) | OWNER | `OWNER_MANDATE...` "Owner-only actions" |
| A-5 | The school (or the first-cohort contact, if named) has been told that product use has not started | OWNER | `OPERATIONAL_READINESS.md` 5 |

### Stage B: staging rehearsal (target 2026-11-28)

| ID | Fact | Source |
| --- | --- | --- |
| B-1 | The envelope runs in staging: catalogue, boot policy, stage one and stage two, durable fence; the staging boot policy is provisioned in protected configuration | LB-09, LB-10 |
| B-2 | Staging projects exist (Vercel backend and portal, Supabase staging) | LB-28, `OPS-STAGING-001` |
| B-3 | The Supabase staging cutover is done with receipts: quarantine, ambiguity query, rehearsed queue, applied queue, Edge containment | LB-31 |
| B-4 | Every `LB-10` receipt D10-1 to D10-9 exists (AC-012 allows no `ENABLED` manifest otherwise) | LB-10 |
| B-5 | The secrets of section 11 are set in staging, and differ from production | 11 |

### Stage C: production cutover (target 2026-12-12)

| ID | Fact | Source |
| --- | --- | --- |
| C-1 | Every staging rehearsal receipt of section 9 exists for the **same tree** as the production candidate | 9 |
| C-2 | The profile is approved after the independent subset review, every enabled row's `PENDING` cell settled | D6, LB-06 |
| C-3 | The backup heartbeat has been green at least 7 nights and a restore receipt from a real artifact is under 35 days old | `BACKUP_AND_RESTORE.md`, `OPS-BACKUP-002` |
| C-4 | The tabletop of `INCIDENT_TABLETOP.md` was run and passed, once on staging | LB-33 |
| C-5 | The agreement with the school, the named school, the legal matrix and the data-processing agreement are in place | LB-04, LB-08 |
| C-6 | The security assessment of LB-34 was run on this exact tree with no open high finding | LB-34 |
| C-7 | The owner can be reached and the backup contact is briefed; the paper fallback is set up at the school | `OPERATIONAL_READINESS.md` 5 |
| C-8 | A change freeze: no merge to `main` or `dev` for 48 hours before and during the window | owner |
| C-9 | The portal and backend candidate are pinned to one commit and that tree has been rehearsed | R3 |

## 4. Stage A: the carrier lands on `main` (planned 503 window)

### 4.1 What the merge does [M]

| Surface | Effect | Source |
| --- | --- | --- |
| Backend | Vercel's Git integration builds `backend/` from the merge commit and promotes it to production. The guard is the first global guard: every handler except `GET /api/v1/health` and `GET /api/v1/health/detailed` answers the registered 503 | `.github/workflows/backend-deploy.yml:3-4`, `backend/src/app.module.ts:277`, `release-admission.guard.ts` |
| Crons | `backend/vercel.json` becomes the live schedule; each cron route answers 503 (contained). `file-scan` joins if the D3-FILE branch is in | `backend/vercel.json`, `CRON_FAILURE.md` |
| Public handlers | 17 public handlers (version check, username lookup, passkey authentication) and `POST /contact` answer 503 | `RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md` section 7; profile draft |
| Portal | **Probably deploys too, by Vercel's Git integration.** `deploy-production.yml` deploys the portal on a push to `main` only if the repository variable `PORTAL_AUTODEPLOY` is `true`; as of 2026-10-07 the repository has only `PR_SPEC_APP_ID` and `PR_SPEC_APP_SLUG`, so that **job is off**. But GitHub deployment environments named `Production – bright-path` (2026-04-04) and `Preview – bright-path` exist, the signature of Vercel's integration deploying the portal project from this repository on a push. Treat the portal as deploying on the merge until the dashboard says otherwise (4.2) | `gh api repos/MILTONADINA/BrightPath/actions/variables` and `.../environments` (read 2026-10-07) |
| Marketing | Unaffected except the contact form | `apps/marketing` |
| Supabase Edge | No deploy happens; the deployed functions are stale and are contained by their own separate redeploy (owner receipt) | `docs/OWNER_ACTIONS.md` section 4 |
| GitHub | Scans, DAST and coverage run on the push to `main` (owner policy of 2026-09-29); DAST against a 503 production will report noise, not a defect | `docs/ops/BRANCHING_STRATEGY.md` |
| Users | No live school uses the system yet (4.3). **[P]** The portal needs the database; the backup job's pooler connection has been refused since 2026-09-12 [M], so sign-in may already be failing, which the 4.2 checks confirm or refute | `DATABASE_DOWN.md` |

So the window is **from the merge until activation**: about nine weeks at the
target dates. During it production answers 503 on product routes and the portal
cannot sign anyone in.

### 4.2 Pre-merge inventory (read-only, OWNER with an agent)

Record in the receipt, before the merge:

```text
[ ] Vercel projects: backend, portal, marketing: project id, Root Directory, connected repository,
    Production Branch, auto-deploy on/off, "Automatically expose System Environment Variables"
    (it must be ON: /health/detailed `artifact` needs VERCEL_GIT_COMMIT_SHA), plan
[ ] For each project: current production deployment id, commit, time; and the list of ALL
    deployments ever aliased to production (these are the rollback-eligible set)
[ ] Environment variable NAMES per environment (never values), with the last-changed time
[ ] Cron list (Settings, Cron Jobs): paths, schedules, enabled
[ ] The marketing /contact interim (A-2) done
[ ] GitHub: vars.PORTAL_AUTODEPLOY unset/false (measured); the ruleset state
[ ] Read-only, unauthenticated: GET <current production backend>/api/v1/health/detailed (it returns no
    tenant data) and note `checks.database` and `version`; and in the Vercel runtime log of the last day,
    the database error text if any (DATABASE_DOWN.md). This settles whether the backup job's refused
    connection is also production's state. It is recorded, not assumed; nothing below depends on it.
```

### 4.3 The merge (OWNER)

The owner merges the `dev` to `main` promotion PR using the provenance-preserving
merge commit of ADR-004. Record the merge commit `M` and the time. **Do not merge
during school hours of a future live school** (none exists yet) and do not merge
with a branch protection change pending.

### 4.4 Contained smoke (within 15 minutes of the deployment; OWNER or agent, read-only)

```bash
B=https://brightpath-backend-delta.vercel.app      # the canonical API origin (ADR-002); or the custom API domain
curl -sS -o /dev/null -w 'liveness %{http_code}\n' "$B/api/v1/health"
curl -sS -w '\nreadiness %{http_code}\n' "$B/api/v1/health/detailed"
curl -sS -w '\nproduct route %{http_code}\n' "$B/api/v1/queues/status"      # any product route; the guard answers before authentication
```

Pass when: liveness 200; readiness is HTTP 503 with `version` equal to `M`,
`checks.artifact` `up`, `checks.releaseAuthority` `down` (the expected contained
state; `checks.database` is `down` while the database is unreachable); the product
route answers 503 with `code: RELEASE_AUTHORITY_UNAVAILABLE`; the Vercel
*Cron Jobs* page lists the expected schedules; Sentry shows no new error class.
`INV-VERIFY-035` binds smoke to the exact deployed surface: use the deployment
URL the platform reports for `M`, not a floating alias, for the first check.

### 4.5 Record the rollback floor and retire earlier deployments (OWNER)

1. The **floor** `F` is the first production deployment built from `M` (or from
   a descendant that contains the guard and not the lock-opening change). Write
   its deployment id and commit into the receipt (LB-10 D10-6).
2. Delete, or otherwise take out of the rollback list, **every earlier
   production deployment** of the backend project (the set recorded in 4.2):
   dashboard, *Deployments*, filter production, the row's menu, *Delete*. Vercel
   keeps a deleted deployment restorable for 30 days under *Settings, Security,
   Recently Deleted*, and keeps the last 20 Ready production deployments and any
   with a production alias against *automatic* retention, so deletion is
   explicit and reversible only by someone with project access. Record that
   residual risk rather than assuming it away.
3. Verify: open *Instant Rollback, Choose another deployment* and confirm the
   list contains only deployments at or above `F`.
4. Repeat for the staging backend project when it exists.

Undo: restore from *Recently Deleted* within 30 days; there should be no reason
to.

### 4.6 Managing the window

- The portal's behavior when `/api` answers 503 is not specified anywhere I could
  find; check it on a preview before the merge (is sign-in hidden, does it show an
  explicit unavailable notice?). If it shows a broken page, put the "service not
  yet open" notice on the marketing site (LB-27 copy) and tell the portal lane
  (LB-12 client must "degrade without hiding sign-in").
- Alert rules A01, A03 (phase C), A11 and A16 are the only live ones; a 503 on a
  product route is not an alert.
- Nothing may be advertised as available (LB-27 public claims).

### 4.7 Undo and abort of Stage A

A merge to `main` cannot be undone. If the carrier breaks something else (the
marketing build, the portal build), fix forward with a `feature/*` PR. **There is
no rollback to a pre-guard deployment and none is wanted:** every pre-guard
production deployment serves the whole unreviewed API (4.5), so a rollback to one
reopens everything instead of containing it. Removing them from the rollback list
loses nothing a rollback is for, whatever state the database is in.

## 5. The release receipt

One file per release candidate, kept outside the repository if it carries
screenshots, written in this order. Empty fields block the next gate (R4).

```text
RELEASE RECEIPT <id>                                    Created (UTC):
Stage: A | B | C        Environment: production | staging
Source commit: <sha>   Source tree: <git rev-parse <sha>^{tree}>   Staged tree it must equal: <tree>
Backend  deployment id: <id>   url: <deployment url>   alias: <host>   built (UTC):
Portal   deployment id: <id>   url: <deployment url>   alias: <host>   built (UTC):
Marketing deployment id: <id>
Pair (portal, backend) rollback target: <ids>          Rollback floor (backend): <id> @ <commit>
Catalogue digest: <sha256>   Manifest digest: <sha256>   Profile: FIRST_SCHOOL_PORTAL_V1   Activation state: <...>
Migration ledger head before: <version>   dry-run list digest: <sha256>   head after: <version>
Environment names changed since last release (name, time, by): <list; no values>
BFF: active key id <id>   created <t>   fingerprint prefix <12 hex>   lifetimes idle/absolute/login/refresh <s>
Cron list snapshot (path, schedule, enabled): <attach>
Contained smoke: <time, result>      Activated smoke: <time, result>      Canary green since: <t>
Backup heartbeat last success: <t>   Restore receipt: <file, sha256, date>
Approvals (owner): profile <receipt>  activation <receipt>  keys <receipts D10-1..9>
Observation window: start <t>  end <t>  exit review <receipt>
Signed off by: <owner>   Date:
```

## 6. Migrations, in order

### 6.1 The order, and why the first cutover differs from every later one

First cutover (production is behind: ledger head `20260726140338`; 64 pending
migrations plus `20260906020000` (BFF) and `20261018060000` (file lifecycle), per
the census; derive the exact list with the command in
`docs/OWNER_PENDING_MIGRATIONS.md`):

```text
1  contained backend deployed (Stage A)               -> serves nothing (R1)
2  provider quarantine (Data API, Realtime, signups,   OWNER   OWNER_ACTIONS.md s4
   anonymous sign-in off; buckets private)
3  Edge containment redeploy + orphan reconciliation   OWNER   OWNER_ACTIONS.md s4
4  legacy-role ambiguity query returns zero rows        OWNER   OWNER_PENDING_MIGRATIONS.md
5  full-queue rehearsal on a staging restore            OWNER   Phase B
6  supabase db push --dry-run equals the captured list  OWNER
7  supabase db push (normal; no --include-all, no
   migration repair, no hand-applied SQL)               OWNER   maintenance window
8  ledger confirmation + terminal postconditions + hostile probes fail
9  advance APPLIED_THROUGH and the vendored DDL (the 3-step procedure in OWNER_PENDING_MIGRATIONS.md);
   gate [43] must go green
10 secrets and keys (section 11)
11 same-tree deploys of backend and portal (section 7)
12 activation: publication baseline, then cohort (section 10)
```

Steps 1 to 8 happen with the profile **not** active, so the deployed code that
needs the new schema cannot yet run: that is the safety of the first order. It is
**not** a licence to deploy code ahead of its migration after launch.

### 6.2 After launch: expand, deploy, contract

```text
PR: expand migration + backward-compatible code (INV-CONTRACT-026 suite in gate [17] green;
    gate [43] and [52] green)  ->  owner applies the migration (dry-run equality) in a quiet window
 -> deploy backend and portal from one commit (section 7)  -> observe one rollback-eligible release
 -> contract migration in a LATER release, only after the previous deployments have left
    the rollback-eligible set (they are the "old writers" 026 protects).
```

Forward-only: there are no down migrations. A bad migration is repaired forward by
a reviewed migration (`OWNER_PENDING_MIGRATIONS.md`: "Never mark a failed file
applied, skip ahead, or rewrite an already-applied migration").

### 6.3 What proves a migration order is safe

| Check | Proves |
| --- | --- |
| `node scripts/check-applied-schema-deps.mjs` (gate `[43]`) | no shipped code calls a table, column or RPC outside the applied catalogue except through the named-503 boundary |
| `node scripts/scan-unapplied-schema-deps.mjs` (gate `[52]`) | the same for supabase-js chains and nested Prisma reads |
| The R123 boarding suite in gate `[17]` | an expand migration leaves the deployed writer's inserts and `ON CONFLICT` targets valid |
| `supabase db push --dry-run` output equals the captured pending list byte for byte | nothing missing, added or reordered |
| The ledger query after the push | every captured version is present through the terminal one |

Gate `[43]` is **expected red** on the carrier base until step 9 (8 pending BFF
RPCs and 7 `file_records` columns): that is the measured state
(`DELIVERY_PLAN.md`, D3-FILE checkpoint), not a defect to suppress.

### 6.4 The storage ETag check (census G-23), before the file migration

`confirm` fails closed with `storage-etag-missing` when the provider's `list()`
omits `eTag` (`backend/src/files/path-safety.helper.ts` on
`origin/feature/d3-file-lifecycle`), so an environment whose bucket listing lacks
it cannot register any file. The check belongs in **staging, with a disposable
object, before `20261018060000_file_ingest_lifecycle.sql` is pushed**, and in
production before the migration only if the profile enables any file operation
(the draft profile's list B keeps files off, so production records
`N/A: file operations disabled by profile <digest>` and the check repeats before
the first file operation is ever enabled).

```bash
# staging project only; the service-role key comes from the password manager, never history or a note
read -rs SB_KEY && export SB_KEY
curl -sS -X POST "https://<staging project ref>.supabase.co/storage/v1/object/list/uploads" \
  -H "apikey: $SB_KEY" -H "Authorization: Bearer $SB_KEY" -H 'Content-Type: application/json' \
  -d '{"prefix":"rehearsal-disposable","limit":5}' |
  python3 -c 'import sys,json; [print(o["name"], "eTag present:", bool((o.get("metadata") or {}).get("eTag"))) for o in json.load(sys.stdin)]'
```

Pass: every file entry prints `eTag present: True`. Fail: stop; file operations
stay disabled; open a Supabase support question; do not push the migration for
an environment that will enable files. The bucket name `uploads` is the one the
backend uses (`STORAGE_BUCKET`).

## 7. Same-tree deploys and the smoke checks

### 7.1 Deploy procedure (production)

1. The release receipt is open; `C-8` freeze is in force.
2. Backend: Vercel builds from the commit on `main` (Git integration). Record the
   deployment id and wait for *Ready*.
3. Portal: build from the **same commit**. Record its deployment id. Which
   mechanism deploys the portal (Git integration or the manual
   `deploy-production.yml` dispatch with the commit as `version`) comes from the
   4.2 inventory. A production portal build always uses the BFF web session
   (INV-SEC-028), with or without `VITE_ENABLE_BFF_WEB_SESSION`; it signs in
   only once the backend's `BFF_WEB_SESSION_ENABLED=true` (otherwise sign-in
   reports unavailable and, by design, never falls back).
4. Domain: the portal's `/api/:path*` rewrite must precede the SPA fallback and
   point at the exact approved backend origin (ADR-002, ADR-005). The two
   divergent portal configurations (`vercel.json`, `apps/portal/vercel.json`) are
   a hazard: the file that applies is decided by the Vercel project's Root
   Directory; confirm which and that the other cannot be selected by mistake
   (`STAGING_ENVIRONMENT.md` section 5).
5. Contained smoke (4.4) again, now with the portal origin in front: the same
   three calls through `$PORTAL/api/...` prove the rewrite.

### 7.2 Artifact identity

```bash
git rev-parse <staged commit>^{tree}   # recorded in the staging receipt
git rev-parse <production commit>^{tree}
# equal  -> the same source was rehearsed;  different -> stop: not the rehearsed artifact
```

`/api/v1/health/detailed` returns the backend commit (`version`); the portal build
should state its commit too (gap G5): until it does, record the portal
deployment's commit from the platform and check the manifest at
`<portal>/manifest.json` (the `INV-VERIFY-035` identity).

### 7.3 Activated smoke (after the profile is enabled)

Read-only except the canary; all through the portal origin:

```text
[ ] liveness 200; readiness healthy; version == receipt commit; artifact up
[ ] canary: login then logout (A05) green three times; Set-Cookie is __Host-bp_session with
    Secure; HttpOnly; Path=/ ; no Domain; SameSite=Lax; responses carry Cache-Control: private, no-store
[ ] a staff account signs in; one read per journey J1..J5 returns 200
[ ] a NON-enabled operation still answers the registered 503
[ ] cron: the drain answered within the last 2 minutes (Vercel Cron Jobs page); heartbeat pinged
[ ] security headers present on the portal (HSTS, X-Content-Type-Options, frame-ancestors none, CSP)
[ ] no new error class in Sentry for 30 minutes
```

Cross-tenant and cross-school denial checks need two tenants: they run on staging
(LB-21, LB-34), not on the one-school production.

## 8. Abort, suspend, roll back

| Trigger | First action | Second | Who |
| --- | --- | --- | --- |
| Any `OPERATIONAL_READINESS.md` abort criterion X1 to X10 | **Suspend the profile** (emergency-disable key) so enabled operations answer the registered 503 | Revoke all sessions (`LOGIN_OUTAGE.md`); diagnose | OWNER (or the backup contact if authorized for suspension only) |
| Regression right after a deploy | Roll the **pair** back to the recorded target at or above the floor (`BACKEND_5XX.md`), only if that commit has an enabled manifest, otherwise accept containment | Reconcile crons; verify; schedule "Undo Rollback" | OWNER |
| Migration failed partway | Keep the quarantine; **do not** repair the ledger; capture the exact error; a reviewed forward migration | Contained backend keeps answering 503 | OWNER |
| Wrong environment value suspected | Redeploy with the value corrected; do not roll back (it keeps the old values) | | OWNER |
| Key compromise | LB-10 D10-7 | | OWNER |

**Rollback and crons, concretely.** Instant Rollback reverts the cron definitions
to those of the target (Vercel documentation) while ADR-002 says they are not
updated; the verification is identical: list the crons, compare with the table in
`CRON_FAILURE.md`, redeploy forward if they differ. The **Disable Cron Jobs**
button is the project-level pause. A rollback also stops auto-assignment of
production domains until a deployment is promoted again.

## 9. Staging rehearsal: what must be proven (rehearse, then receipt)

| # | Rehearsal | Receipt |
| --- | --- | --- |
| 9.1 | Contained smoke and activated smoke on the staging pair | the two smoke records with times and deployment ids |
| 9.2 | The migration queue on a restored copy, the whole chronological order, dry-run equality, terminal postconditions | the ledger query output and the dry-run digest |
| 9.3 | The ETag check (6.4) with a disposable object | the printed lines |
| 9.4 | Restore drill from a real encrypted artifact into the staging project, with session revocation and re-quarantine | `BACKUP_AND_RESTORE.md` 7.3 drill record and the tool receipt |
| 9.5 | Rollback drill: roll the staging backend to the floor, reconcile crons, undo | the cron lists before and after, the undo time |
| 9.6 | BFF key rotation overlap: add `k2`, switch active, observe, retire `k1`, with a rollback target present | the sequence and what the rolled-back target did |
| 9.7 | Emergency suspend and re-enable of the staging profile | LB-10 receipts |
| 9.8 | Login canary 7 days; A03 contained-state non-alert verified | provider history |
| 9.9 | The tabletop on staging | `INCIDENT_TABLETOP.md` record |
| 9.10 | Hotfix drill: a new commit, a new manifest, the elapsed time from fix to service (this is the real RTO for a code fix) | time stamps |

## 10. Production cutover day

Times are relative to the activation `T0` (a school day's start is not used:
cut over on a **non-school day**, then go live on a school day). Durations are
**[P]**; replace them with the staging rehearsal's measurements.

| T | Step | Who | Verify | Undo |
| --- | --- | --- | --- | --- |
| -7 d | Freeze (C-8); receipts for stages A and B reviewed; school told the date | OWNER | C-1 to C-9 satisfied | postpone |
| -2 d | Backup heartbeat green; restore receipt under 35 days; on-call and backup contact confirmed | OWNER | A11 green | postpone |
| -1 d | Environment names and BFF key presence checked against 11.3; cron list as expected; canary green | OWNER + agent (read-only) | receipt fields | |
| T0-120 min | Supabase production: quarantine receipts present; migration queue already applied in an earlier window (6.1 steps 1 to 9) | OWNER | ledger head; hostile probes fail | keep quarantine |
| T0-90 | Secrets in place (section 11), key fingerprint recorded | OWNER | names present, values untouched | remove the variable and redeploy |
| T0-60 | Same-tree deploy of backend and portal; contained smoke through the portal origin | OWNER | 7.1, 4.4 | redeploy; the contained state serves nothing |
| T0-30 | Tree equality check (7.2); rollback target and floor in the receipt; cron list | OWNER | R3 | |
| T0 | **Publication baseline enabled** (sign-in set only) | OWNER signs (tooling [D]) | canary login/logout green; non-enabled route still 503 | emergency suspend |
| T0+15 | **First school staged** (cohort selector); activated smoke (7.3) | OWNER | 7.3 | suspend |
| T0+60 | Observation: canary, probes, error budget, heartbeat | OWNER | A01 to A17 as live/blocked list | suspend |
| T0+1 school day | **Go-live day** S3: the owner and the school administrator run J1 to J5 once each on real accounts with the paper fallback open; compare results to paper | OWNER + school | each journey result noted | suspend, paper |
| T0+28 d | Exit review (`OPERATIONAL_READINESS.md` 6.3); promotion to a cohort-free profile only under the tenant-census condition of LB-10 D10-3, otherwise stay staged | OWNER signs | review receipt | stay staged |

## 11. Secrets, keys and configuration: names only

No value appears in this repository, a ticket, a chat, a log or a receipt. The
owner generates every value; the platform secret store holds it; the receipt
records the **name**, the **time** and, for a key set, a 12-hex **fingerprint
prefix** of the stored value (a hash of 256 random bits discloses nothing).

### 11.1 BFF key hand-off (OWNER)

`BFF_SESSION_KEYS` is up to eight comma-separated entries
`<key-id>:<handle-key>:<encryption-key>`; each key is 32 random bytes as
unpadded base64url; the two keys of one entry must differ; the key id matches
`[A-Za-z0-9_-]{1,32}`; `BFF_SESSION_ACTIVE_KEY_ID` names the entry used for new
sessions. One invalid value makes an enabled runtime refuse to start.

```bash
# On the owner's machine. Nothing here is written to a file, a note or the shell history.
gen() { node -e 'process.stdout.write(require("crypto").randomBytes(32).toString("base64url"))'; }
KEY_ID=k1
BFF_SESSION_KEYS="${KEY_ID}:$(gen):$(gen)"
printf '%s' "$BFF_SESSION_KEYS" | shasum -a 256 | cut -c1-12      # the fingerprint prefix for the receipt
# paste the value into the Vercel production environment as a Sensitive variable; then unset it here
unset BFF_SESSION_KEYS
```

Staging uses **different** values. Production keys never touch staging or a
laptop file.

**Rotation:** add `k2` to `BFF_SESSION_KEYS`, set `BFF_SESSION_ACTIVE_KEY_ID=k2`,
redeploy; keep `k1` for at least the absolute session lifetime **and** until no
rollback-eligible deployment predates the addition of `k2`; then remove `k1`
and redeploy. **Compromise:** revoke all sessions first, then replace the whole
set (no overlap), redeploy; everyone signs in again.

**Lifetimes (all unset by default; an enabled runtime refuses to start without
them) [P]:** idle 3600, absolute 43200, login attempt 300, refresh attempt 30
seconds, provider timeout 10000 ms, calibrated in staging against the shared
school address (`OPS-KEYS-001`). Bounds in code: idle at most absolute; login
attempt at most `min(600, absolute)`; refresh attempt at most `min(600, idle)`;
absolute at most 90 days; timeout 1 to 30000 ms.

### 11.2 Where each value comes from

Six names are **validated at boot** (`backend/src/app.module.ts`, a Joi schema): a
missing one stops the whole function from starting, which shows up as 5xx on every
route: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
`SUPABASE_JWT_SECRET`, `ENCRYPTION_KEY` and `FRONTEND_URL`. The BFF names are
validated at boot **only when** `BFF_WEB_SESSION_ENABLED` is `true`. `CRON_SECRET`
fails closed per call instead (401).

| Name | Created or copied by OWNER from | Scope |
| --- | --- | --- |
| `DATABASE_URL`, `DIRECT_URL` | Supabase Connect dialog (the pooler modes the backend already uses; verify, do not assume) | production, staging (different projects) |
| `SUPABASE_URL`, `BFF_PROVIDER_API_KEY` (the **publishable** key, never the service role), `SUPABASE_ANON_KEY` | Supabase project settings | per project |
| `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET` | Supabase project settings (use the current, non-legacy values; never reuse a value from another project) | per project |
| `ENCRYPTION_KEY` | generated, 32 or more random characters; losing it makes encrypted fields unreadable | per project; kept in the password manager |
| `CRON_SECRET` | generated, 16 or more random characters (Vercel's guidance) | Production environment of the backend project |
| `FRONTEND_URL`, `BFF_PORTAL_ORIGIN` | the exact portal origin (HTTPS, no path); equal values | per environment |
| `SENTRY_DSN` | Sentry project (backend only, per LB-26 option A) | per environment |
| `RESEND_API_KEY`, `MAIL_FROM` | the one email provider of the profile | production, staging sandbox |

### 11.3 Names that must be **absent** in this profile

Provider credentials for disabled rows (R7): `STRIPE_*`, `MPESA_*`,
`AFRICASTALKING_*`, `ANTHROPIC_API_KEY`, any SMS or push provider, and the portal
variables `VITE_SENTRY_DSN`, `VITE_POSTHOG_KEY`. Portal flags: `VITE_ENABLE_PWA`
and `VITE_ENABLE_OFFLINE_MODE` false. Absence is checked by name in the receipt.
`SUPABASE_SERVICE_ROLE_KEY` appears **only** in the backend project, never in a
`VITE_` name. A copy-paste trap (D-5): `backend/.env.example` lists
`SUPABASE_SERVICE_KEY` while the code reads `SUPABASE_SERVICE_ROLE_KEY`. The names
in 11.2 are the ones the backend source reads (`git grep 'process.env'` over
`backend/src` at the base commit), not the ones the example file lists.

## 12. Evidence receipts and sign-offs

| Claim | Evidence (kept in the receipt folder) |
| --- | --- |
| "The artifact is the rehearsed one" | equal tree hashes; staging and production deployment ids; manifest digests |
| "Migrations applied in order" | the dry-run digest, the ledger output, the hostile-probe results |
| "Contained, then activated" | the two smoke records with times |
| "Rollback is safe" | the floor, the rollback drill, the cron lists |
| "It was observed" | the probe history, the heartbeat history, the daily log, the exit review |
| "Backups work" | a receipt from a real artifact on the production-matching image |
| "No secrets leaked" | the name inventory with change times; the fingerprint prefixes; the first export sample of each provider |

`FIXED-NOT-LIVE`, not `RELEASE-READY`, describes a repository state with an owner
action pending (Gate 7). Only the observation window and these receipts allow a
readiness claim, and only the profile-qualified one that `OWNER-DOC-001` settles.

## 13. Dependencies and gaps

| ID | Dependency or gap | Owner or lane |
| --- | --- | --- |
| D-1 | The envelope operator tooling (admission, activation, suspend, read state) does not exist; steps marked **tooling [D]** wait for it | LANE-RELEASE |
| D-2 | Queue children are not admitted by the envelope, so invitation and recovery mail may not send even when sign-in works (census LB-17, the effect-graph row) | LANE-RELEASE, LANE-AUTH |
| D-3 | The portal does not state its commit (gap G5) | portal lane |
| D-4 | The portal's behavior on a 503 API is unspecified (4.6) | portal lane |
| D-5 | `backend/.env.example` (at `e75af030d`) omits `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`, `SENTRY_DSN` and `DIRECT_URL`, and lists `SUPABASE_SERVICE_KEY` and `JWT_SECRET`, which the code does not read | backend lane |
| D-6 | `deploy-staging.yml` cannot run today: no `staging` GitHub environment, no `STAGING_SUPABASE_*` or `VERCEL_TOKEN` secret exists (measured 2026-10-07) | `STAGING_ENVIRONMENT.md` |
| D-7 | The portal Vercel project's Git integration and Root Directory are not visible from the repository (the GitHub environment names suggest a Git-connected project named `bright-path`) | OWNER (4.2) |
