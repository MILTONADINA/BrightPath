> **SUPERSEDED (2026-11-05):** the exact-repeat stopping rule in this handoff is
> replaced by the stopping condition in `docs/architecture/MASTERPIECE_WORKFLOW.md`
> (INV-VERIFY-053). The text below is retained as historical record only.

# BrightPath — Masterpiece Loop Handoff for Codex

> **Current-control precedence:** This handoff contains substantial historical
> measurements and commands. It is not authority to launch or qualify work.
> Current execution is defined only by the clause-addressable platform
> invariants, the exact tracked angle manifest, and the fail-closed masterpiece
> control plane/runner. Hardcoded gate, test, file, lane, or angle counts below
> are historical unless the current control plane rederives and binds them.

**Read this file completely before touching anything.** It is the operating manual for continuing
an audit loop that has run ~94 rounds. It exists because the previous operator (Claude Code) is out
of budget mid-loop. Everything here is verified fact unless explicitly marked otherwise.

Handoff written 2026-07-28. **Current campaign status corrected during the R122
recovery on 2026-08-22; the detailed R96 material below is retained as
historical evidence.**

> **Current-status override:** `scripts/masterpiece/state.json` is the campaign
> ledger. R121's originally reported verification totals are preserved there,
> but the verification verdict is **INVALIDATED**: central verification ran on
> a moving tree, and gate `[39]` independently fails at commit `be7589d0b`.
> The R122 takeover began with a 29-finding raw formal result and a separate
> 469-candidate raw ledger across 51 lanes. Those archived inputs are not final
> confirmed/fixed counts. Do not infer current progress from this prose: only
> the content-addressed R122 reducer and qualified repeat receipts may update
> the ledger. Do not execute the historical "start R97" checklist in §10.

**Historical R96 record:** R96 started from `main` @ `9206835a5`; its
integration record is PR #218 (`audit/r96` → `main`). The then-current
instruction to resolve `main` and start R97 is superseded by R122 recovery.
Never commit directly to `main`.

---

## 0. Your prime directive

Run the masterpiece audit loop. It stops **only** after **two consecutive
qualifying exact-repeat sweeps each find ZERO actionable findings**, empirically
verified on one unchanged source tree — never assumed. A fresh sweep never
advances the streak. Any finding from any mode, or any INDETERMINATE execution,
resets it to zero. Read the current counter from `scripts/masterpiece/state.json`.

One round = **DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD**.
Candidate adjudication is refute-by-default; VERIFY includes central checks,
mutation proofs, and fresh artifact builds.

The stopping condition establishes repository **code convergence**. Production
migrations and edge deploys, credentials and release signing, billing/account
changes, and store submissions remain owner-gated and are not executed to earn
the streak. Repairs awaiting one of those actions remain `FIXED-NOT-LIVE` and
must never be mislabeled deployed or `CLOSED`.

**You are working on a real product with real production data.** The Supabase project
`goyccjlekcczyyjipcqx` is LIVE. A migration you write will run in production. Act accordingly.

---

## 1. What BrightPath is

Multi-surface school-management SaaS for African education (54 countries, low-end Android, 3G,
offline-first is mandatory).

| Surface | Stack | Path |
|---|---|---|
| Marketing site | Next.js | `apps/marketing/` |
| Admin portal + PWA | Vite + React 18 + MUI v7 | `apps/portal/` |
| Native app (iOS + Android **only**) | Flutter | `apps/flutter/` |
| Backend | NestJS + Prisma | `backend/` |
| Edge functions | Supabase, Deno | `supabase/functions/` |
| Migrations | PostgreSQL | `supabase/migrations/` |

Read `CLAUDE.md` at the repo root — it is the canonical rule set and it is binding on you too.
`AGENTS.md` is a near-copy; if you change a rule, mirror it into both.

---

## 2. Invariants that decide most findings

These are not style preferences. ~94 rounds keep re-finding violations of them.

- **Backend Prisma connects as `service_role` and BYPASSES RLS.** An explicit `tenant_id` in every
  WHERE is the ONLY tenant isolation on the backend path. A missing `tenant_id` is a cross-tenant
  data leak. Conversely: a *migration-level* RLS gap does NOT by itself leak through the backend,
  because the backend never relies on RLS — judge which client (anon / authenticated / service_role)
  can actually reach the table.
- **supabase-js resolves with `{ error }` and NEVER throws.** An unchecked `.insert()/.update()/
  .rpc()` silently swallows failure. Check every write whose loss leaves money, auth, or entitlement
  state inconsistent.
- **`@db.Decimal` serialises to a JSON *string*.** Before any money or date fix, confirm the real
  column type in `backend/prisma/schema.prisma` **on the correct model**. A past round shipped two
  regressions because a verifier cited a same-named column on the wrong model.
- **Same column name, different model, different default:** `invoices.currency` = KES;
  `subscription_invoices.currency` and `credit_notes.currency` = USD.
- **Student soft-delete cascades ONLY to active memberships** (see
  `backend/src/students/student-soft-delete.helper.ts`). Financial and academic history is retained
  **by design** — "a withdrawn student still appears in a financial report" is NOT a bug. One round
  wasted five findings on this; fixing it would have understated revenue.
- **File-size caps are enforced by a PreToolUse hook that DENIES the edit:** backend `*.service.ts`
  ≤200 lines, `*.controller.ts` ≤150, portal `src` ≤300, flutter `lib` ≤200. Over the cap → extract
  to a new sibling file. **Never delete a comment to fit.**

---

## 3. The verification battery — exact commands, and why each gotcha exists

Run these yourself. Never trust a subagent's claim of green.

Before any central leg, stop all working-tree writers and fingerprint the full
source input that leg can read. Keep writers at zero until the leg ends, compare
the post-run fingerprint, and retain a receipt bound to that exact source. A
passing process on a moving tree is INVALIDATED. The canonical backend runner
implements this for its backend input set; equivalent receipt binding for the
other legs is still a process obligation, not something to assume (INV-VERIFY-006).

### Backend (authoritative)

```bash
docker info                      # FIRST. A dead daemon exits 0 with an empty log = false green.
open -a Docker                   # if down; wait for it

node scripts/canonical-backend-verification.mjs run
# Immediately before reporting green, after every tracked edit/commit:
node scripts/canonical-backend-verification.mjs check
```

- The runner owns the backend-only Docker mount and the `bp_nm` / `bp_npmcache` volumes.
- It masks the ignored `backend/.env` with an empty read-only file and starts the test process with
  no application environment. **Never add `--env-file`**: R96's live environment changed guard
  paths and made a stale spec report green.
- PASS = real exit 0 **and** 0 FAIL suites **and** coverage ≥ **99/99/99/80**.
- A PASS receipt is bound to the exact HEAD, staged/unstaged tracked state, and non-ignored
  untracked files under `backend/` (Jest can discover or import them). Any later change to those
  inputs requires a fresh run. Untracked files outside `backend/` are ignored, including the
  required Android `google-services.json`; ignored `backend/.env` is masked by the runner.
- `test:cov` **excludes** `*.integration.spec.ts` (hard-coded in
  `backend/scripts/test-with-coverage.js:21`). Run them separately: `npm run test:integration`.

### Gates

```bash
bash scripts/ci-local-gates.sh   # 29 gates. PASS = the literal line "GATES: ALL PASS"
```

The suite now includes credential/migration guards, Deno tests, migration semantics, offline-SW and
loop-graph policy tests, portal test discovery, Flutter workflow/codegen guards, and isolated
`packages/shared` typechecking. The count is part of the contract; update this handoff when gates
are added or removed.

### Flutter

```bash
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test
```

The env var is mandatory — the CLI hangs without it. R96 result: **2,242 tests**.

### Portal

```bash
cd apps/portal && ./node_modules/.bin/vitest run
```

Never run `pnpm install` merely to execute this suite; use the checked-out dependencies. R96 result:
**2,258 files, 20,769 tests**. Gate 21 independently proves Vitest discovers every source test file.

### Edge functions

```bash
bash scripts/test-edge-functions.sh supabase/functions/
```

`--no-check` is required: `deno check` fails on a pre-existing `npm:@types/node` resolution issue
unrelated to any change. R96 result: **666 tests**.

### Artifacts — MANDATORY, and the reason the loop exists in this form

Tests prove code behaves. They never prove the product can be **produced**. On 2026-07-27 this repo
passed 17,683 backend tests, 15/15 gates, 626 Deno tests and 2,218 Flutter tests while being
unshippable in four independent ways — including `bundleRelease` being broken outright, so the only
format Google Play accepts could not be built at all. `flutter build apk` kept succeeding, so
nothing went red.

```bash
# Stamp BEFORE building, then require the artifact to be NEWER than the stamp.
STAMP=$(mktemp) && touch "$STAMP"
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter build appbundle --release
AAB=build/app/outputs/bundle/release/app-release.aab
[ -s "$AAB" ] && [ "$AAB" -nt "$STAMP" ] && echo "PASS fresh AAB" || echo "FAIL stale or missing"

FLUTTER_SUPPRESS_ANALYTICS=true flutter build ios --release --no-codesign
cd ../../backend && npm run build
cd ../apps/portal && npx vite build
```

**Existence is not freshness.** An earlier version of this check passed against a 10-hour-old AAB
while the build exited 1. Always stamp first.

Never accept `--debug` as evidence about the release path (debug disables R8 and the resource
shrinker). Never accept `--noEmit` as evidence anything compiles into an artifact. R96 produced a
fresh 69,152,689-byte AAB and a fresh unsigned 30 MB `Runner.app`; Android used the repository's
documented debug-key fallback because `android/key.properties` was absent. This proves the release
build path, not production signing readiness.

---

## 4. The loop protocol

### Phase 1 — Detect

First read the mode from `scripts/masterpiece/state.json`. A complete fresh
anchor freezes its angle briefs, scopes, detector configuration, hostile
self-review, coverage manifest, and verification contract. A qualifying
`repeat_sweep` must re-run that matrix exactly. Do not add, retire, or rotate an
angle during a repeat; a changed matrix is a fresh, non-counting coverage run.

1. `python3 scripts/audit-candidates.py all` — deterministic candidates, seconds, no tokens.
   **Know its blind spot:** it globs only `supabase/functions/**` and `backend/src/**`. Everything
   else — `apps/flutter/**`, `apps/portal/**`, `apps/marketing/**`, `supabase/migrations/**`,
   `.github/workflows/**`, `packages/**` — has NO candidate generator. All semgrep rules are
   `languages: [ts]`, and `.claude/hooks/guard-invariants.mjs` classifies `.sql` as a doc.

2. **Three PINNED angles every round.** Not optional, not subject to "we did that last round":

   - **a. Self-review of the previous round's own fixes.** Read `git show HEAD` as hostile
     third-party code. Historically the highest-yield angle here: in one round 8 of 12 findings were
     regressions from the previous round's fixes, and R94 found 3 HIGH regressions introduced by
     R93. Ask of every hunk: what did this break that its own tests would not notice? Is the fix
     COMPLETE or half of one?
   - **b. Verification wired to nothing.** NINE confirmed instances so far (see §7). Enumerate every
     named check in `.github/workflows/**`, `scripts/**`, `.claude/hooks/**`, and the `package.json`
     scripts of `backend/`, `apps/portal/`, `apps/marketing/`. For EACH prove (i) something invokes
     it and (ii) it CAN GO RED — by mutation, not by reading.
   - **c. Contract fiction.** A TS/Dart type describing a payload the backend never sends. `tsc`
     cannot catch this — the interface IS the fiction. Diff client types against the backend
     handler's literal `return` / `.map()` projection. **Not** against `backend/openapi.json`, which
     regenerates from the same wrong DTO.

3. **Fresh coverage + a surface ledger.** Track, per surface, the round it was last examined. Any
   cold surface must be added while building the complete anchor.
   `apps/marketing` was never audited until R94. Adding territory makes that run
   fresh: its zero cannot advance the streak, though any finding resets it.

4. **False-zero law.** A detection result counts ONLY when every agent completed and produced real
   output. A stalled, killed, or errored run is a FALSE ZERO — re-run the failed subset. Never close
   a round on it. This has caught operator error more than once.

5. **Power rule.** Completion is not sensitivity. Before accepting any angle's ZERO, seed 2 defects
   of that angle's own class and confirm the angle surfaces them. An angle that cannot find a
   planted defect reports UNPROVEN, not zero. **This is the only self-check that runs on a clean
   round** — without it, the two rounds that STOP the loop are the only two with no validation.

### Phase 2 — Adjudicate, CLASSIFY, and SPECIFY, refute-by-default

Every candidate gets an independent verification whose **default verdict is REFUTED**. CONFIRMED
requires quoting the actual code and naming a concrete trigger and concrete wrong outcome. This is
not ceremony: R93 refuted 15 of 61, R94 refuted 1 of 13. A fixer that "fixes" a non-bug does harm.

Every confirmed finding names the invariant clause it violates. If none fits,
record `NEW-CLAUSE` and write a general, normative, falsifiable clause before or
in the same commit as its fix. Cite only real enforcement or admit
`UNENFORCED`, then sweep every applicable surface for sibling violations before
fixing the class (INV-VERIFY-013).

**Reasoning rule, learned the hard way:** absence of corroboration is NOT evidence of a defect. A
round once concluded a committed `google-services.json` was fabricated because its values appeared
nowhere in the repo or git history — but the path is gitignored at root, so absence from git was the
*expected* state, and the values matched the genuine Firebase download exactly. The real file was
deleted over that inference. Before claiming something is missing, wrong, or invented, name the
innocent explanation you ruled out and how.

### Phase 3 — Fix all confirmed

- Critical → low in the same round. Defer nothing except owner-gated items and product decisions.
- **Every fix needs a regression test PROVEN to fail against the pre-fix code:** swap the old code
  back (`git show HEAD:<file>`), watch it go RED, restore, watch it go GREEN. A test you never saw
  fail proves nothing.
- A test that only asserts a file EXISTS is not a test of that file's correctness.
- **Never invent a credential, key, ID, endpoint, or config value.** If a real value is required and
  cannot be derived from the repo, the finding is OWNER-GATED. An honest "blocked" is worth far more
  than a plausible fake. (An agent once invented a `google-services.json`; the build then succeeded
  while push silently never worked — strictly worse than the bug.)
- **Migrations are FORWARD-ONLY.** Never edit or delete an already-applied migration; add a new one.
  Check what is applied before assuming.

### Phase 4 / 4b — Central verify + build artifacts

Stop every writer, fingerprint each leg's complete source input, run the full
battery in §3 including artifact builds, and confirm the same fingerprint and
zero writers afterward. Do not skip 4b. A moving-tree pass is INVALIDATED.

### Phase 5 — Close

- Commit with the round number and per-finding summary. Push to the branch, **never to `main`**.
- Production deploys remain owner-gated and outside code convergence. A finding
  touching `supabase/functions/**` or `supabase/migrations/**` is
  `FIXED-NOT-LIVE` until the owner acts; never call it deployed or `CLOSED`.
- A trustworthy zero requires valid detection, power-proven angles, the complete
  matrix, central verification on one unchanged source identity, fresh
  artifacts, and zero confirmed findings. It advances the streak only for an
  exact repeat. Fresh zeros do not advance; any finding or INDETERMINATE run
  resets the streak.
- **A round is NOT clean because nothing was found where nothing looked.** State which surfaces the
  clean rounds actually examined.

---

## 5. R96 verified candidate state — PR #218

R96 is **not a clean round**: it found and fixed actionable defects, so the consecutive-clean counter
remains zero. The source candidate passed the full local battery; migration and edge-function changes
are not live until an owner deploys them.

| Surface | R96 result |
|---|---|
| Backend (Docker) | 1,128 suites · **17,875 tests** · 0 fail · 99.32/99.03/99.15/82.06 |
| Backend integration | 7 suites · **85 tests** · 0 fail |
| Portal | 2,258 files · **20,769 tests** · 0 fail; fresh production PWA bundle |
| Flutter | **2,242 tests** · 0 fail |
| Edge (Deno) | **666 tests** · 0 fail |
| Gates | **23/23 ALL PASS** — literal `GATES: ALL PASS` |
| Marketing | 7/7 contracts · 16/16 Playwright · lint/typecheck/build pass |
| Offline PWA | required-SW E2E 1/1 · repeated stress run 10/10 |
| Android AAB | ✅ fresh 69,152,689 bytes, stamp-checked; debug-key fallback only |
| iOS device | ✅ fresh unsigned 30 MB `Runner.app`, stamp-checked |

**Uncommitted and intentionally so:** `apps/flutter/android/app/google-services.json`. It is REAL
(from the owner's Firebase download) and REQUIRED — the Google Services Gradle plugin fails the
release build without it. `.husky/pre-commit` blocks it alongside `.jks` and `key.properties`.
**Do not stage it or bypass that hook.** Exempting it is the owner's security-policy call (§8). The
R96 worktree used the byte-identical real file from the main checkout; never generate a substitute.

### Historical branch / PR state at the R96 handoff

- R96 started from `main` @ `9206835a5`; PR #218 is the integration record for `audit/r96`.
- Dependabot PR #217's only remaining change (`react-router-dom` 7.18.2) is already included in R96
  commit `481daecc5`. Treat #217 as superseded; do not merge it separately.
- The historical next step was to resolve remote `main` before R97. Do not
  execute that instruction during R122 recovery.

### CI reality

GitHub Actions did not execute PR #218's jobs. Representative required checks had `runner_id: 0`,
an empty runner name, `steps: []`, and the GitHub annotation: account payment failed or the spending
limit must be increased. That is billing infrastructure, not a test result. Do not call those checks
green, but do not change product code to chase a job where no runner executed a step; the complete
local battery above is the available evidence. That runnerless historical CI
state is not current deployment evidence. The canonical backend host is Vercel
serverless under `ADR-002-BACKEND-HOSTING-VERCEL.md`; Render is retired.

---

## 6. R96 outcome

R96 recovered 206 uncommitted files left by two interrupted runs, re-triaged every requested item,
and committed/pushed each coherent fix separately. It is not a clean round.

### Confirmed defects closed in source

- The Stripe webhook source-regex test was replaced with behavioral duplicate-settlement coverage;
  the order-dependent AuthContext leak was fixed at the component cleanup source; offline E2E now
  builds and serves the service worker it requires.
- Contact returns success once the lead is durably stored instead of returning a retryable failure
  that causes duplicate submissions. Flutter grade resolution now includes assessment term and
  handles rosters larger than 100 without guessing an enrolment.
- Portal offline synchronization uses a cross-tab lease, not a tab-local lock. Assessment lookups
  filter before limiting, and roster/grade writes page or chunk at the API's 100-row boundary.
- MTN and Airtel callbacks now share atomic/idempotent settlement semantics. Usage snapshots fail
  closed when persistence fails. Reconciliation claims, invoice credits, and split allocation
  metadata are transactionally consistent.
- Audit-log pagination filters before the cap; usernames, device tokens, onboarding events,
  assignments, OTP/WebAuthn challenges, staff provisioning, and invitation redemption are bound to
  the caller, tenant, or identity lifecycle they mutate.
- Dead/fictitious onboarding, invitation, report-generator, and custom-user contracts were removed.
  The marketing site now labels unreleased native/offline features accurately, makes no unsupported
  SLA/customer/testimonial claims, and validates its portal contract.

All changes under `supabase/functions/**` and `supabase/migrations/**` are **FIXED-NOT-LIVE** until
the owner independently deploys them. Source changes alone are not evidence of production state.

### Detection and power-rule evidence

The three pinned angles all found defects, so none was accepted as a zero: hostile R95 self-review,
verification wired to nothing, and contract fiction. Fresh `apps/marketing` and `packages/` audits
ran. The marketing route detector caught 2/2 seeded broken legal routes and its contract detector
caught 2/2 seeded endpoint/field drifts. Package mutation checks caught both seeded generated-Dart
contract drifts, both role/hierarchy drifts, and seeded dependency/import consumers. R96 therefore
has valid detection evidence but resets the clean-round counter to zero because it found real bugs.

### Migration history blocker — OWNER-GATED

Plain PostgreSQL 16 replay in filename order aborts after 27 migrations at
`20260207000007_create_feature_flags_and_fix_platform_rls.sql`. R95 neutralised the already-applied
`20260207000003_assign_role_to_test_user.sql`; the later historical migration still inserts that
user's platform-admin role and hits its foreign key. R95 also renamed applied migrations, so the
repository no longer describes the ledger production actually applied.

A later forward migration cannot repair a chain that aborts before reaching it. R96 adds only a
forward repair for states that can reach it; reconciliation/reset/squash of historical files and the
production migration ledger is an owner decision. Never edit either applied migration again, never
write production during audit verification, and never use the Supabase CLI unattended on this Mac.
Use plain PostgreSQL Docker for replay; any real `db push` remains owner-gated.

### Package architecture debt — not a live runtime defect

- `packages/shared` now typechecks in isolation under gate 23, but no application consumes it. It
  contains roles/tokens, not the documented shared API client. Portal's manual RBAC copy currently
  matches byte-for-byte; adoption or documentation correction remains architecture work.
- Flutter consumes and mutation-verifies the generated `packages/dart-sdk/mobile` grades slice.
  Its Flutter/codegen toolchain and lockfile are pinned and CI-wired.
- The legacy root `packages/dart-sdk/` remains a large orphan with stale generated contracts and no
  consumers. Do not hand-edit generated files or claim Flutter consumes the whole SDK; explicitly
  adopt, regenerate, or retire it in a future architecture decision.

## 6A. R95/R94 historical context

**Do not re-fix these from the historical description.** R96 already read R95's diff as hostile
code and found incomplete/unsafe repairs. Use the R96 outcome above and current literal code when
checking for regressions.

R95 outcome: **13 FIXED · 5 OUT-OF-SCOPE · 2 OWNER-GATED · 1 PRODUCT-DECISION · 0 refuted.**

The five that were blocking release, including where R96 had to complete or correct R95:

1. **Teacher grade save 403'd on every save.** `assessments.class_section_id` is a misleadingly-named
   FK to `classes(id)`, so Flutter shipped a `classes.id` where `grades-tenant-guard.ts` resolves
   against `class_sections`. New `grade_section_resolver.dart` resolves the genuine section id PER
   STUDENT from their active enrolment and deliberately omits zero-or-multiple matches rather than
   guessing (guessing files a grade against the wrong enrolment). R96 proved that class+student was
   still ambiguous across terms and completed the resolver with the assessment term. Field renamed
   `parentClassId` so the name stops lying. ⚠️ Commit `3089f90b2` had previously "fixed" this by
   swapping one wrong id for another — verify against the literal enrolment projection and term.
2. **Username-only invitations were unredeemable** — `signUp({email: null})` → 422 before the role
   grant ran, so no identity, no profile, no role, while the admin saw success.
3. **Portal offline queue never drained** — reconnect fired a stale closure, mount never synced.
4. **Duplicate migration version `20260611010000`** was real, but R95's repair renamed applied
   history and was not forward-only. R96 did not rewrite it again; see the owner-gated replay
   blocker above.
5. **Blocking offline E2E** awaited `navigator.serviceWorker.ready` where no SW was registered.

Also addressed in R95: `POST /contact` acknowledging leads it never stored or delivered (R96 then
fixed the retry-after-durable-store duplicate path); the dangerous-bash
guard stripping SQL before scanning (a real `DROP TABLE` passed the safety rail — dead-check #9);
offline rows stuck in `syncing` never recovered; iOS background sync no-op'ing while locked and
reporting success; the service worker never activating its update; and R93's six migration tests,
which no job executed, now wired into `ci-local-gates` (gates 16 → 18).

### Historical detail — R94's original findings

12 confirmed, 1 refuted. **Fix the blockers first.** Each was traced to file:line with innocent
explanations ruled out; the reasoning is in `git log` and the notes below.

### Hard blockers (5)

1. **Flutter grade save is 100% broken — every teacher grade save 403s.** `HIGH / medium effort`
   `assessments.class_section_id` is a misleadingly-named FK to `classes(id)`. Flutter reads it
   verbatim (`grade_entry.dart:48`), passes it as `classSectionId`
   (`grade_entry_provider.dart:154`), and `grade_save_service.dart:96` emits it as
   `class_id`. Backend `grades-tenant-guard.ts:164-174` looks that id up in `prisma.class_sections`
   and throws `AUTH_TENANT_MISMATCH`. Offline replay fails identically via
   `sync-upsert.helpers.ts:145-150`, burning all 5 retries then dead-lettering.
   The fallback branch is equally wrong (`selectedClassId` also comes from `GET /classes`).
   The portal is NOT affected — it sources `class_id` from `timetable_entries.class_section_id`.
   ⚠️ Commit `3089f90b2` already attempted this fix and merely swapped one `classes.id` for another.

2. **Username-only invitations cannot be redeemed.** `HIGH / small`
   `AcceptInvitation.tsx:68` passes `invitation!.email!` (typed `string | null`) into
   `supabase.auth.signUp({ email })`. auth-js branches on `'email' in credentials`, true for a
   present-but-null key, so it POSTs `{email: null}` and gets 422 — no auth identity, no profile, no
   role grant, while the admin sees success. Username+temp-password login also fails because the
   generated temp password is never stored as a credential. This is staff onboarding, the launch-day
   funnel, and the no-email case the product markets.

3. **Portal offline queue never drains.** `HIGH / small`
   `apps/portal/src/hooks/useOfflineSync/useOfflineSync.ts:169` — reconnect sync fires a stale
   closure and mount never syncs. Attendance and grades stay in IndexedDB, absent from authoritative
   reports, while the UI says saved.

4. **Duplicate migration version `20260611010000`.** `HIGH / trivial`
   `20260611010000_file_records.sql` and `20260611010000_tenant_admin_settings.sql` share a version.
   `schema_migrations.version` is a PK and the apply path has no `ON CONFLICT`, so the second
   **hard-errors and aborts the whole run** — every later migration (~50 files) never applies, and
   the forward repair `20260728080000_…` is inert on the exact scenario it targets.
   This blocks clean-env provisioning, DR rebuild, local bootstrap and the migration CI gate. R95
   treated the files as unapplied and renamed history; R96 established that this premise was false.
   Do not rename them again. The owner must reconcile the recorded production ledger and repository
   history; see the R96 migration blocker above.

5. **Blocking offline E2E cannot pass in clean CI.** `HIGH / trivial`
   `apps/portal/e2e/offline.spec.ts:12` awaits `navigator.serviceWorker.ready` in a run where no SW
   is ever registered. The job times out and halts the release while verifying nothing.

### Confirmed, does not block a first release (7)

- `POST /contact` returns `{success:true}` with the lead neither stored nor delivery-checked —
  inbound leads are silently lost. `backend/src/app.controller.ts:54` `HIGH / small`
- **Dangerous-bash guard strips quoted/heredoc SQL before scanning**, so a real `DROP TABLE` on prod
  passes the guard. `.claude/hooks/guard-dangerous-bash.mjs:26` `HIGH / small`
- Offline rows flipped to `syncing` are never recovered — page close mid-sync loses the mutation.
  `apps/portal/src/hooks/useOfflineSync/helpers.ts:76` `HIGH / small`
- iOS background sync no-ops while the device is locked (keychain `kSecAttrAccessibleWhenUnlocked`);
  the catch reports success without syncing. `apps/flutter/lib/core/offline/background_sync.dart:99-116`
  (note: the original finding's file anchor was wrong) `MEDIUM / trivial`
- Portal service worker never activates its update — open sessions stay pinned to the previous
  bundle after deploy. `apps/portal/vite.config.ts:85` `MEDIUM / small`
- R93's six migration regression tests have no runner — `supabase/migrations/tests/r93_migrations.test.mjs`
  is executed by no CI job or local gate. `LOW / small`
- One of those assertions is vacuous — it survives mutation without the revoke it claims to test.
  `LOW / trivial`

### Refuted — do NOT re-report

- "tenant_admin_settings RLS policy is tenant-wide" — anon/authenticated cannot evaluate the policy
  at all, so there is no exposure.

---

## 7. At least fifteen confirmed "verification wired to nothing" instances

This repo's signature failure mode. A green board proves nothing about a check that never runs.

1. Portal vitest suite (env-blocked, then the instruction went stale)
2. `--frozen-lockfile`
3. A semgrep gate that ended in `|| true`
4. The **entire** Deno suite — nothing ran it
5. `.husky/pre-commit` missing its `+x` bit
6. Backend lint (412 problems accumulated unseen)
7. An AAB CI step built with `--debug`, so it could never reach the shrinker whose error it targeted
8. An artifact check asserting a file EXISTED — passed against a 10-hour-old stale AAB while the
   build exited 1
9. The dangerous-bash guard stripping SQL before scanning it (fixed in R95, target-bound in R96)
10. A Stripe webhook source-shape regex that could pass while duplicate settlement double-credited
11. Offline service-worker policy tests that no required gate invoked
12. Loop-graph orchestration tests that no required gate invoked
13. Portal Vitest configuration silently excluding colocated source tests
14. Flutter/mobile-SDK workflows with incomplete triggers and swallowed failure propagation
15. `packages/shared` typechecking that was neither green nor required by any consumer/CI gate

**Every new check you add must be mutation-proven before you believe it.**

---

## 8. Owner-gated — only Milton can do these. Do not attempt or fake them.

1. **`ios/Runner/GoogleService-Info.plist` is ABSENT** → iOS Firebase init fails, no APNs token, no
   iOS push. Must be downloaded from Firebase project `brghtpath-e1f46` and added **through Xcode**
   so it joins the Runner target's Resources build phase — copying the file into the folder is not
   enough.
2. **Firebase Android API key restrictions are UNVERIFIED.** No restriction config, SHA-1, Security
   Rules or App Check exists anywhere in the repo. Owner must confirm at
   https://console.cloud.google.com/apis/credentials that the key is restricted to Firebase APIs and
   to package `school.brightpath.brightpath` + the release signing SHA-1.
3. **Committing `apps/flutter/android/app/google-services.json`.** It is a real, needed file — the
   Google Services Gradle plugin fails the release build without it — and it contains only public
   client identifiers (all of them extractable from the shipped AAB's `base/resources.pb`; verified).
   But `.husky/pre-commit` blocks it alongside `.jks` and `key.properties`. Exempting it is a
   security-policy decision for the owner, following the precedent already in that hook for
   `apps/portal/.env.production`. **Do not bypass the hook.**
4. **Play App Signing** at first upload, and **backing up `brightpath-release.jks`** off-machine —
   without Play App Signing, losing that keystore permanently ends updates to the listing.
5. **Edge function deploys** (`supabase functions deploy`) and any `supabase db push`.
6. **Migration-history reconciliation.** Clean replay currently aborts before the R96 forward repair;
   deciding whether to reset/squash history and reconciling the real production ledger requires the
   owner. Do not edit applied files or use `supabase db push` as an audit experiment.
7. **App Store / Play submission.**

---

## 9. Hard rules for you specifically

- **Never `git push` to `main`.** Continue R122 only on its audit branch; the
  historical instruction to cut `audit/r97` is superseded.
- **Never bypass `.husky/pre-commit`.** If it blocks you, that is a decision for the owner.
- **Never modify an applied migration**, including `20260208001000` and `20260207000003`; R96 proved
  that rewriting the latter already desynchronised replay history. Repair forward or owner-gate it.
- **Never write to the production database** without being explicitly asked. Reading to verify a
  finding is fine and encouraged.
- **Never run the Supabase CLI unattended on this Mac.** Its keychain dialog cannot be answered by a
  background process and silently stalls the round. Use plain PostgreSQL Docker for clean replay;
  anything genuinely requiring the CLI is owner-gated.
- **Never invent a value.** See §4 Phase 3.
- **Do not edit** `apps/portal/src/integrations/supabase/types.ts`, `…/client.ts`,
  `supabase/config.toml`, or generated OpenAPI client code.
- If a CI gate change touches `.github/workflows/**`, remember GitHub Actions quota has repeatedly
  been exhausted on this repo; local gates are the reliable signal.
- Report honestly. If you could not run something, say so. A stated failure is far more useful than
  a fabricated pass, and this loop has already lost cycles to both.

---

## 10. Historical R97 handoff — superseded; do not execute as the current plan

This section is retained to preserve the R96→R97 history. The current campaign
is the R122 recovery described at the top of this file and in
`scripts/masterpiece/state.json`.

1. Confirm PR #218 is merged, resolve the current remote `main` SHA, and cut `audit/r97`. If #218 is
   not merged, finish that integration rather than branching around it.
2. Read `CLAUDE.md`, then `.claude/skills/masterpiece-round/SKILL.md` in full.
3. Run the battery in §3 to establish the R97 start state. Explain every drift before changing code.
4. Run all three pinned angles. Hostile-review **R96's** diff, enumerate every verification path,
   and compare client contracts with literal backend handlers rather than generated descriptions.
5. Power-prove any angle before accepting its zero. `apps/marketing` and `packages/` were freshly
   audited in R96, so the historical R97 plan chose fresh surfaces for coverage.
   Under the current rule, a fresh sweep never advances the convergence streak.
6. Preserve the migration-history owner gate. Separately verify whether R96's edge functions and
   migrations have been deployed; until then they remain FIXED-NOT-LIVE.
7. Treat PR #217 as superseded by R96 commit `481daecc5`; do not merge its duplicate router change.
8. Verify refute-by-default, fix every confirmed defect, and rerun the full battery including
   stamp-checked release artifacts before opening the next PR.

### Historical R96 status (superseded by the current-status override)

**0 consecutive clean rounds.** R92 through R96 all found real defects. R96 itself found incomplete
R95 fixes, payment-integrity defects, cross-tab/offline failures, dead verification, and fictional
contracts. The loop is nowhere near converged.

The single most damaging thing you can do is declare a round clean when it was not. A round where an
agent died, a gate did not run, an angle was not power-proven, or no fresh artifact was produced is
**INDETERMINATE** — not clean. Under the current rule, only two consecutive
qualifying exact-repeat zeros satisfy the stopping condition.

The loop ends at two consecutive qualifying exact-repeat zeros. The counter at
this historical handoff was 0/2; read its current value from the state ledger.
Do not declare victory on a fresh sweep, or on a round where an agent died, a
gate did not run, the source moved, or no artifact was produced — that round is
INDETERMINATE, resets the streak, and is not clean.
