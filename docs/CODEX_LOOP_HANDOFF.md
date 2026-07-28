# BrightPath — Masterpiece Loop Handoff for Codex

**Read this file completely before touching anything.** It is the operating manual for continuing
an audit loop that has run ~94 rounds. It exists because the previous operator (Claude Code) is out
of budget mid-loop. Everything here is verified fact unless explicitly marked otherwise.

Handoff written: 2026-07-28 · Branch `audit/r92-mobile-only` · HEAD `0bfd4474b` · pushed.

---

## 0. Your prime directive

Run the masterpiece audit loop. It stops **only** after **two consecutive rounds each find ZERO new
actionable findings**, empirically verified — never assumed. The counter is currently **0**.

One round = detect → verify → fix → central-verify → **build artifacts** → close.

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

### Backend (authoritative)

```bash
docker info                      # FIRST. A dead daemon exits 0 with an empty log = false green.
open -a Docker                   # if down; wait for it

docker run --rm -v "$PWD/backend":/app -v bp_nm:/app/node_modules -v bp_npmcache:/root/.npm \
  -w /app node:24 bash -c "npm run test:cov -- --maxWorkers=2"
```

- Mount `backend/`, **not** the repo root — `test:cov` lives in `backend/package.json`.
- The named volumes `bp_nm` / `bp_npmcache` are required; the npm registry is flaky from this VM.
- PASS = real exit 0 **and** 0 FAIL suites **and** coverage ≥ **99/99/99/80**.
- Current baseline: **1117 suites, 17,696 tests, 99.34 / 99.05 / 99.15 / 81.99**.
- `test:cov` **excludes** `*.integration.spec.ts` (hard-coded in
  `backend/scripts/test-with-coverage.js:21`). Run them separately: `npm run test:integration`.

### Gates

```bash
bash scripts/ci-local-gates.sh   # 16 gates. PASS = the literal line "GATES: ALL PASS"
```

Gate 16 (added 2026-07-27) fails on any credential literal or direct `auth.users` write under
`supabase/migrations/`. It exists because a migration once shipped 56 shared-password accounts into
production.

### Flutter

```bash
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter test
```

The env var is mandatory — the CLI hangs without it. Baseline: **2,225 tests**.

### Edge functions

```bash
deno test --no-lock --no-check --allow-all supabase/functions/
```

`--no-check` is required: `deno check` fails on a pre-existing `npm:@types/node` resolution issue
unrelated to any change. Baseline: **626 tests**.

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

FLUTTER_SUPPRESS_ANALYTICS=true flutter build ios --release --no-codesign --no-pub
cd ../../backend && npm run build
cd ../apps/portal && npx vite build
```

**Existence is not freshness.** An earlier version of this check passed against a 10-hour-old AAB
while the build exited 1. Always stamp first.

Never accept `--debug` as evidence about the release path (debug disables R8 and the resource
shrinker). Never accept `--noEmit` as evidence anything compiles into an artifact.

---

## 4. The loop protocol

### Phase 1 — Detect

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

3. **Fresh angles + a surface ledger.** Track, per surface, the round it was last examined. Any
   surface >5 rounds cold is a mandatory angle. `apps/marketing` was never audited until R94.

4. **False-zero law.** A detection result counts ONLY when every agent completed and produced real
   output. A stalled, killed, or errored run is a FALSE ZERO — re-run the failed subset. Never close
   a round on it. This has caught operator error more than once.

5. **Power rule.** Completion is not sensitivity. Before accepting any angle's ZERO, seed 2 defects
   of that angle's own class and confirm the angle surfaces them. An angle that cannot find a
   planted defect reports UNPROVEN, not zero. **This is the only self-check that runs on a clean
   round** — without it, the two rounds that STOP the loop are the only two with no validation.

### Phase 2 — Verify, refute-by-default

Every candidate gets an independent verification whose **default verdict is REFUTED**. CONFIRMED
requires quoting the actual code and naming a concrete trigger and concrete wrong outcome. This is
not ceremony: R93 refuted 15 of 61, R94 refuted 1 of 13. A fixer that "fixes" a non-bug does harm.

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

Run the full battery in §3, including the artifact builds. Do not skip 4b.

### Phase 5 — Close

- Commit with the round number and per-finding summary. Push to the branch, **never to `main`**.
- **CLOSED requires LIVE, not "the source changed."** A finding touching `supabase/functions/**` or
  `supabase/migrations/**` may not be marked CLOSED on a code diff alone — deploying is owner-gated,
  so mark those `FIXED-NOT-LIVE`.
- A round counts as CLEAN only if: Phase 1 was valid (false-zero law), every angle passed the power
  rule, the three pinned angles ran, Phase 4 passed, **Phase 4b produced a real fresh artifact**, and
  zero findings were confirmed.
- **A round is NOT clean because nothing was found where nothing looked.** State which surfaces the
  clean rounds actually examined.

---

## 5. Current state — what is verified green

| Surface | Result |
|---|---|
| Backend (Docker) | 1117 suites · **17,696 tests** · 0 fail · 99.34/99.05/99.15/81.99 |
| Flutter | **2,225 tests** · 0 fail |
| Edge (Deno) | **626 tests** · 0 fail |
| Gates | **16/16 ALL PASS** |
| Android AAB | ✅ fresh 66 MB, signed |
| Android APK | ✅ signed (universal + arm64 + armeabi-v7a) |
| iOS device | ✅ `Runner.app` 29.7 MB via CocoaPods |
| Production auth | ✅ 0 unscoped platform admins; 105 shared-password test accounts neutralised |

Uncommitted at handoff: `apps/flutter/android/app/google-services.json` (real, from the owner's
Firebase download — `.husky/pre-commit` blocks committing it; see §8) and a doc edit.

---

## 6. OPEN WORK — R94 verified findings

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
   Production is fine (both applied under distinct versions `20260611043456` / `20260611043622`), so
   this blocks clean-env provisioning, DR rebuild, local bootstrap and the migration CI gate — not
   live users. Fix by renumbering the *unapplied* file, forward-only.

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

## 7. Nine confirmed "verification wired to nothing" instances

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
9. The dangerous-bash guard stripping SQL before scanning it (open — see §6)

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
6. **App Store / Play submission.**

---

## 9. Hard rules for you specifically

- **Never `git push` to `main`.** Work on `audit/r92-mobile-only` or a new branch off it.
- **Never bypass `.husky/pre-commit`.** If it blocks you, that is a decision for the owner.
- **Never modify** `supabase/migrations/20260208001000` or `20260207000003` — already remediated
  (they are deliberate no-ops documenting a security incident).
- **Never write to the production database** without being explicitly asked. Reading to verify a
  finding is fine and encouraged.
- **Never invent a value.** See §4 Phase 3.
- **Do not edit** `apps/portal/src/integrations/supabase/types.ts`, `…/client.ts`,
  `supabase/config.toml`, or generated OpenAPI client code.
- If a CI gate change touches `.github/workflows/**`, remember GitHub Actions quota has repeatedly
  been exhausted on this repo; local gates are the reliable signal.
- Report honestly. If you could not run something, say so. A stated failure is far more useful than
  a fabricated pass, and this loop has already lost cycles to both.

---

## 10. Suggested first move

1. Read `CLAUDE.md`, then `.claude/skills/masterpiece-round/SKILL.md` (the full protocol).
2. Run the battery in §3 to confirm you start from the state in §5. If anything differs, find out
   why before changing code.
3. Fix the five hard blockers in §6, each with a mutation-proven regression test.
4. Re-run the full battery **including 4b artifacts**.
5. Commit, push to the branch, then start R95 detection with the three pinned angles plus a fresh
   surface from the ledger (`apps/marketing` and `packages/` are the coldest).

The loop ends at two consecutive genuinely-clean rounds. It is at zero. Do not declare victory on a
round where an agent died, a gate did not run, or no artifact was produced — that round is
INDETERMINATE, not clean, and mislabelling it is the single most damaging thing you can do here.
