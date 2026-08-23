---
name: masterpiece-round
description: Run ONE spec-driven round of the BrightPath masterpiece audit loop — DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD. Use when the /loop directive fires, when asked to "run a round", or when resuming the loop after a break. Encodes every hard-won validity rule (false-zero detection, schema verification, per-surface verification) so a fresh session runs the loop optimally without re-learning.
---

# masterpiece-round — one loop iteration, done right

The standing directive: the loop STOPS only after **two consecutive qualifying
exact-repeat sweeps each find ZERO actionable findings**, empirically verified
on one unchanged source tree — never assumed. A fresh sweep never advances the
streak. Any finding from any mode, or any INDETERMINATE execution, resets it to
zero. One invocation = one round.

## Mode law — decide this before Phase 1

1. `repeat_sweep` is the only stop test. Re-run the immediately preceding
   complete anchor/repeat matrix with identical angle briefs, scopes, detector
   configuration, required hostile self-review, coverage contract, and central
   verification contract. Do not add, retire, or rotate an angle.
2. `fresh_sweep` or a changed matrix expands coverage and can create the next
   complete anchor. Its zero does not increment the streak. Any actionable
   finding still resets the streak.
3. A killed, stalled, timed-out, partial, uncalibrated, uncovered,
   artifact-less, or moving-tree result is `INDETERMINATE`, not zero, and resets
   the streak. Re-run the missing work; never infer its result.
4. If the previous sweep omitted a mandatory pinned angle or surface, it is not
   a complete anchor. Run a non-counting complete anchor before attempting the
   two exact repeats.

## Phase 1 — Detect (candidate-first; never broad-discovery agents)

1. Run `python3 scripts/audit-candidates.py all` — deterministic candidate
   lists for the recurring classes (edge-unchecked, counters, jsonb-set,
   raw-sql-tenant, dto-max). Seconds, reproducible, no tokens.
   **Know its blind spot:** it globs ONLY `supabase/functions/**` and
   `backend/src/**`. `apps/flutter/**` (which CLAUDE.md calls the PRIMARY
   installable product), `apps/flutter/android|ios`, `supabase/migrations/**`,
   `.github/workflows/**`, `packages/**` and the root config files have NO
   candidate generator. All semgrep invariants are `languages: [ts]`, and
   `guard-invariants.mjs` classifies `.sql` as a doc. Those trees are examined
   only if a round spends an angle on them.

2. **Three PINNED angles belong in every complete anchor.** They are not
   optional, so an anchor that omitted one cannot qualify for repetition. Once
   the complete matrix is frozen, an exact-repeat sweep reuses these same briefs
   unchanged; "we did that last round" is not a reason to skip them.

   a. **Self-review of the previous round's own fixes.** Read `git diff HEAD~1`
      and `git show HEAD` as hostile third-party code. In one round 8 of 12
      findings were regressions introduced by the PREVIOUS round's fixes.
      In-repo precedent: `215828c50` ("the R91 invoices.balance fix was HALF a
      fix"), `b8dc67e4b` (a transaction fix that became a lock-holding timeout),
      `729a52439` (an MTN overcharge recreated by the fixer's own mapper). On
      2026-07-27 a test double added to fix a hang caused a worse hang (9 → 38).
      Ask of every hunk: what did this break, and is it COMPLETE — a fix that
      passes its own new test can still be half a fix.

   b. **Verification-wired-to-nothing.** SEVEN documented instances (portal
      vitest, `--frozen-lockfile`, the semgrep gate, the entire Deno suite, a
      non-executable git hook, backend lint, and an AAB CI gate that built
      `--debug` when the error it targeted can only come from the release
      shrinker). Mechanical procedure: enumerate every named check in
      `.github/workflows/**`, `scripts/**`, `.claude/hooks/**` and `package.json`
      scripts; for EACH prove (i) something invokes it and (ii) it can go RED —
      by mutation, not by reading. Include "does any job build the artifact the
      store actually accepts?" Note `flutter-release.yml` triggers only on
      `v[0-9]+.[0-9]+.[0-9]+` tags and ZERO version tags exist — it has never
      executed.

   c. **Contract fiction.** A TypeScript/Dart type describing a payload the
      backend never sends. `tsc` structurally cannot catch this: the interface
      IS the fiction, so the client validates against it happily. Diff portal
      response interfaces and Dart models against the literal keys in the
      backend handler's `return`/`.map()` projection — NOT against
      `openapi.json`, which regenerates from the same wrong DTO.

3. **SATURATE THE WHOLE PLATFORM TO CREATE THE COMPLETE ANCHOR, THEN REPEAT THAT
   EXACT MATRIX. This replaces the old "2-4 fresh angles" rotation, which was
   the reason this loop never converged.**

   For ~97 rounds across two months this skill sampled a handful of angles per
   round and rotated a surface ledger. That CANNOT converge: sampling a slice
   means every round discovers territory the previous rounds never looked at, so
   findings never run out and the clean-round counter stayed at 0 forever. The
   ledger made the sampling orderly; it did not make it finite.

   A fresh anchor run dispatches ONE DETECTOR PER ANGLE BELOW. A qualifying
   repeat dispatches the exact frozen version of that same complete set. Not a
   subset. Not a rotation:

   | # | Angle | Scope |
   |---|-------|-------|
   | 1 | Self-review of the previous round's own diff | `git show HEAD` |
   | 2 | Verification wired to nothing | workflows, scripts, hooks, package scripts |
   | 3 | Contract fiction | client types vs literal server projections |
   | 4 | Money correctness end to end | invoices, payments, refunds, plans, gateways |
   | 5 | Multi-tenant isolation | every prisma query reachable from a handler |
   | 6 | Auth, roles, entitlements | guards, tokens, quotas |
   | 7 | Edge functions | unchecked `{ error }`, idempotency, rollback |
   | 8 | Flutter offline correctness | queue, replay, fences, cache |
   | 9 | Portal user-visible correctness | pages, forms, state, pagination |
   | 10 | Migrations | safety, replay, drift vs schema.prisma |
   | 11 | Marketing + public attack surface | anon reach, rate limits, leaks |
   | 12 | Native build / release / store readiness | R8, manifest, plist, signing |
   | 13 | packages/** contract bridge | dart-sdk, shared types |
   | 14 | Concurrency, transactions, races | interleavings that corrupt state |

   Add angles when a new class of defect is discovered; never remove one. Each
   detector goes DEEP in its slice — depth within scope, breadth across the
   fleet. Empirically this yields ~285 raw candidates in one round versus the
   10-15 the old rule produced, which is the whole point: you cannot drain a
   well you only dip into.

   Convergence is then measurable rather than hoped for: if a saturating round
   finds materially LESS than the previous saturating round, the space is
   draining. If it finds the same volume, it is not — and the loop is nowhere
   near done, whatever the surface ledger says.

   When angle 12 runs, dispatch the `flutter-native-auditor` agent — it already
   owns "release config (versionCode, signing refs, R8, ABI splits)".

   Volume forces discipline downstream: at ~285 candidates a saturating round
   only works if Phase 2 refutes hard (expect 50-75% noise) and Phase 3 fixes in
   disjoint parallel scopes. A saturating round with a lazy verify stage is
   worse than sampling, because it floods the fix stage with fiction.

4. Dispatch SHORT agents (sonnet, ≤30 tool calls each, batch ≤5 concurrent)
   whose prompts CONTAIN the pre-computed candidates to adjudicate — never
   open-ended "hunt the repo" prompts. R75's 9 broad agents all died at 113min
   ("Connection closed") and their catches swallowed errors into `findings:[]`.

5. **Validity rule (the false-zero law):** a detection result counts ONLY when
   every agent completed (`agents_done == dispatched`, `agents_error == 0`).
   A stalled/killed/errored run is a FALSE ZERO — re-run the failed subset;
   never close a round on it.

6. **Power rule (the mis-aimed-detector law).** Completion is not sensitivity.
   An agent grepping a renamed symbol returns `findings: []` cleanly and passes
   rule 5. Before any angle's ZERO is admitted as evidence, seed 2 defects of
   that angle's own class into a scratch copy and confirm the angle surfaces
   them. An angle that cannot find a planted defect reports UNPROVEN, not zero.
   **This is the only self-validation that runs on a CLEAN round** — Phase 3's
   mutation-proof does not execute when there is nothing to fix, so without this
   the two rounds that STOP the loop are the only two with no self-check at all.
   Related live trap: `semgrep-invariants-ratchet.sh` treats `COUNT < BASELINE`
   as "PASS (improved)", so a rule gone stale against a renamed symbol drops to
   0 and invites you to lock the blindness into the baseline.

## Phase 2 — Adjudicate, CLASSIFY, and SPECIFY (refute-by-default)

- Every candidate finding gets an independent verification whose default
  verdict is REFUTED; CONFIRMED requires quoting the trigger and the corrupted
  state from the actual code.
- Every confirmed finding MUST name the existing invariant clause it violates.
  If none fits, record `NEW-CLAUSE` and write a general, normative, falsifiable
  clause before or in the same commit as the fix. Name its real enforcement or
  admit `UNENFORCED`; never cite a file merely because it exists.
- A new or repeatedly violated clause triggers a sibling sweep across every
  applicable surface before the fix wave. Satisfy the class, not just the
  reported instance (INV-VERIFY-013).
- Any claim touching a DB column type/existence goes through the
  `prisma-schema-verifier` agent FIRST (R52 shipped two regressions off a
  wrong-model citation). Any claim about soft-delete visibility is checked
  against `student-soft-delete.helper.ts`'s documented intent — financial and
  academic history is retained BY DESIGN (R75 refuted 5 "leaks" whose fix
  would have understated revenue).
- Edge-function findings: use the `edge-function-auditor` agent's invariants;
  fixes must match the gateway's retry semantics.
- **Cross-surface wire claims: neither side's tests are evidence.** Backend and
  Flutter are each tested against their own mocks, so a wire mismatch is
  double-mocked into invisibility. Adjudicate against the backend handler's
  actual DTO and literal response projection vs the client's literal path and
  params. Note `packages/dart-sdk` (535 .dart files) is an ORPHAN —
  `apps/flutter/pubspec.yaml` has no path dependency on it and nothing imports
  `package:brightpath_api`, so CLAUDE.md rule 10's "OpenAPI contract bridge" is
  NOT connected on the Dart side, and the `openapi-freshness` gate only checks
  that the spec file was touched. Blast radius is not silent: `app-setup.ts`
  sets `forbidNonWhitelisted: true`, so a stale client param is a hard 400.

## Phase 3 — Fix ALL confirmed

- Critical→low in the same round; defer NOTHING except owner-gated items
  (migrations, edge redeploys) and product decisions — surface those to Milton
  explicitly instead of silently choosing.
- Never invent DB columns or joins — no schema path means it's a product
  decision, not a fix (R75 HOD case).
- God-file caps: services ≤200 / controllers ≤150 / portal ≤300 / flutter
  ≤200; extract to `-helper.ts` when at the cap.
- New regression tests must be PROVEN to fail against pre-fix code
  (`git show HEAD:<file>` swap) — a locking test that never failed proves
  nothing.

### Phase 3b — the FIX-INJECTS-DEFECTS controls (R101; non-optional)

R101 measured the loop's real blocker: R100 landed ~150 fixes and an
independent angle then found **12 regressions caused by those fixes** — while
the fixing agents' own self-review found ~0. A fixer cannot certify its own
blast radius. The four repeating shapes, and the control that kills each:

1. **Guard over-reach** (5 of 12) — the new condition blocks a LEGITIMATE path.
   Real cases: a replay guard turned "Keep my changes" into a silent no-op;
   relay hardening broke the live portal SMS/WhatsApp reminder; a revoked-session
   fix signed valid users out on a backend outage.
   → **PRESERVATION TESTS.** Enumerate the legitimate paths through the code you
   guarded and add a PASSING test for each. Then MUTATION-PROVE THEM: make the
   guard maximally strict (`if (true) return;`). If a preservation test still
   passes under an over-strict guard, it asserts nothing.

2. **Incomplete guard** — a variant still reaches the bug. Real case: comparing
   a selection *id* after an await cannot tell THIS load from an OLDER load for
   the SAME id (tap A→B→A), so the stale response still won. The primitive was
   wrong, not the placement — a monotonic token was needed.
   → Ask what OTHER sequence reaches the same line.

3. **Inverse-case blindness** — the fix creates the opposite bug. Real cases:
   append-only caches added for offline reads **resurrected soft-deleted**
   clinic visits and messages.
   → Standing invariant: **an authoritative empty/absent response beats cache.**
   Any cache/merge/append change MUST test delete/absent/empty.

4. **Durability shifted, not gained** — real case: a durable outbox that DELETED
   the entry on a transient 500.
   → Any retry/durability fix must test each failure class separately
   (connectivity · 4xx · 5xx · timeout) and state the intended behaviour per class.

**MUTATION IN BOTH DIRECTIONS is the rule, not just the under-fix direction:**
  (a) revert the fix → the regression test MUST fail;
  (b) make the fix maximally aggressive → a preservation test MUST fail.

**VERIFY AT THE LAYER THE USER HITS.** R100 "fixed" five portal truncations by
making the CLIENT loop pages — correct code, imported and called — but the
BACKEND never paginated (`take: 2000`, no skip/page, no `meta.hasMore`), so the
loop broke after page 1 and every cap remained. Imports being wired is NOT
evidence of behaviour. A cross-surface fix is not a fix until proven end-to-end
against the real server/route. The CTO refuted this finding on an import check
and was wrong; only reading the service proved it.

**ADVERSARIAL REVIEW IS EXTERNAL.** The agent that wrote the fix never certifies
it. Run a separate regression-hunter over the fix diff before the round closes.

## Phase 4 — Central verify (never trust agents' green claims)

Before starting any leg, stop every working-tree writer and capture the complete
source identity for the inputs that leg can read. Keep writers at zero through
the entire battery, compare the source identity afterward, and retain a receipt
bound to that exact source. A passing child process on a moving tree is
INVALIDATED, not green (INV-VERIFY-006). Today the canonical backend runner
implements this binding for its own input tree; do not pretend the other legs
have equivalent mechanical receipts until they actually do.

Invoke the `docker-verify` skill and follow it exactly. Key laws it encodes:
`docker info` first (dead daemon = exit-0 false green); mount `backend/` with
the bp_nm/bp_npmcache volumes; PASS = 0 FAIL suites AND coverage ≥ 99/99/99/80;
`bash scripts/ci-local-gates.sh` = ALL PASS; edge tests via
`deno test --no-lock --no-check --allow-all`. Additional law learned 2026-07-23:
**never pipe a long test run through `tail` in a background command** — the
summary gets eaten and exit codes lie; write the FULL log + an explicit
`EXIT=$?` marker, then grep the log for the real summary line.

## Phase 4b — BUILD THE ARTIFACT (mandatory; a test run is not a build)

Tests prove code behaves. They never prove the product can be PRODUCED.
On 2026-07-27 this repo passed 17,683 backend tests at 99.34/99.06/99.15/81.99,
15/15 ci-local-gates, 626 Deno tests, semgrep at baseline, tsc 0 errors and
2,218 Flutter tests while being unshippable in FOUR independent ways: no Android
release signing, iOS target 13.0 against Firebase's 15.0, SPM keychain prompts,
and `bundleRelease` broken outright — so the ONLY format Google Play accepts for
new apps could not be produced at all. `flutter build apk` kept succeeding, so
nothing ever went red. No step in this loop could have caught any of them.

Run EVERY round that touched `apps/**`, `backend/**`, `packages/**`, or any
build/CI config — and unconditionally before any push.

```bash
# ── Android: the RELEASE bundle. --debug is NOT a substitute, ever. ───────
# build.gradle.kts sets debug{isMinifyEnabled=false; isShrinkResources=false},
# so a debug bundle never reaches R8 / resource shrinking — the exact path the
# 2026-07-27 break lived in. A CI step building --debug is decorative here.
# Stamp BEFORE building, then require the artifact to be NEWER than the stamp.
# Testing only that the file EXISTS is itself a false green: on 2026-07-28 the
# bundle task failed with exit 1 while a 10-hour-old 66MB AAB from the previous
# day sat in build/, so an existence check reported the artifact "on disk" and
# passed. An artifact you did not just produce proves nothing.
STAMP=$(mktemp) && touch "$STAMP"
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter build appbundle --release; echo "EXIT=$?"
AAB=apps/flutter/build/app/outputs/bundle/release/app-release.aab
if [ ! -s "$AAB" ]; then echo "FAIL: no AAB on disk"
elif [ ! "$AAB" -nt "$STAMP" ]; then echo "FAIL: STALE AAB — exit code lied, this build produced nothing"
else echo "PASS: fresh AAB"; fi

# ── Android: is release signing real, or silently falling back to debug? ──
# build.gradle.kts falls back to signingConfigs.getByName("debug") when
# android/key.properties is missing — exit 0, and an AAB Play will reject.
# A MISSING keystore is owner-gated; the SILENT FALLBACK is not.
test -f apps/flutter/android/key.properties \
  || echo "OWNER-GATED: release signing is falling back to DEBUG keys"

# ── iOS: force the CocoaPods path. ───────────────────────────────────────
# Flutter defaults to Swift Package Manager, which NEVER reads the Podfile —
# precisely why the 13.0-vs-15.0 mismatch was invisible. Both paths are wired
# here (ios/Podfile.lock AND xcshareddata/swiftpm/Package.resolved), so the
# toolchain choice is MACHINE state, not repo state. Pin it or the Podfile
# stops being exercised on a fresh machine.
flutter config --no-enable-swift-package-manager
cd apps/flutter && FLUTTER_SUPPRESS_ANALYTICS=true flutter build ios --release --no-codesign; echo "EXIT=$?"

# ── Web surfaces: --noEmit proves nothing about bundling/chunking/assets. ─
cd backend && npm run build
cd apps/portal && npx vite build
cd apps/marketing && npx next build
```

PASS = every command exit 0 **AND** the `.aab` exists on disk non-empty. A build
that "succeeded" without emitting the file is a FALSE GREEN — the same class as
the dead-Docker-daemon case in docker-verify.

**Two standing prohibitions:**
- Never accept a `--debug` build as evidence about the release path.
- Never accept `--noEmit` as evidence that anything compiles into an artifact.

## Phase 5 — Close the round

- Commit with the round number and per-finding summary only after the full
  battery is green; push the audit branch, never `main`, and never bypass hooks.
- **Code convergence excludes production owner actions.** Do not run production
  migrations or edge deploys, create credentials or release signing material,
  change billing/accounts, or submit to either store merely to earn the code
  streak. A source repair that still requires one of those actions is
  `FIXED-NOT-LIVE`, is surfaced in the owner-gated backlog, and is never called
  deployed or `CLOSED`. Ground truth: an R92 `process-fee-reminders` money fix
  was committed, Docker-green, mutation-tested and marked CLOSED while the
  DEPLOYED function was still the pre-fix version from 2026-07-13. Production
  closure remains separate from repository code convergence.
- Update the masterpiece-loop handoff memory: round number, find-count,
  severities, refuted list (so future rounds don't re-report), owner-gated
  additions, **the surface ledger from Phase 1.3**, and **which angles were
  power-proven vs UNPROVEN under Phase 1.6**.
- A result is a trustworthy ZERO only if ALL of: Phase 1 was VALID
  (false-zero law), every angle passed the power rule, the complete frozen
  matrix ran, Phase 4 passed on one unchanged source identity, and **Phase 4b
  produced real fresh artifacts** — and it produced zero confirmed findings.
  It increments the streak only in `repeat_sweep` mode. A fresh zero does not
  advance; any finding or INDETERMINATE run resets the streak. Two consecutive
  qualifying exact-repeat zeros = code convergence; then surface the full
  owner-gated production backlog without executing it.
- **A round is NOT clean because nothing was found where nothing looked.**
  Before declaring the loop complete, state explicitly which of the nine
  surfaces in the ledger the two clean rounds actually examined. If the answer
  excludes flutter/android, flutter/ios, migrations or workflows, the loop is
  not complete — it is uninformed.
