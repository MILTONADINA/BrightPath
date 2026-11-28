# Preflight section A (V1_PREFLIGHT_GAPS.md), 2026-11-27/28

Branch `feature/preflight-section-a-20261127`. This job continued an
interrupted one. The earlier worker left no commits beyond the gap list
(a9159090c0), no uncommitted edits and no notes, so every item below was done
in this job. Host load during the runs was 40 to 130 (about 15 jobs on the
host). Every result line below was printed by a command run in this job.

## G4.4: ledger headroom spec pinned in the gate [17] runner

- `scripts/run-r124-finance-postgres-regression.sh` runs
  `ledger-headroom.postgres.integration.spec.ts` on the whole-chain writer
  database, after the writer call-graph proof, with
  `LEDGER_HEADROOM_JEST_TEST_FLOOR=8` (the spec's exact count with a database).
  Two selftest cases were added: a complete suite passes, and the no-database
  admission case alone (1 test) fails. Clauses: INV-MONEY-023 and INV-CONC-001,
  both already cited by gate [17]. `scripts/r122-verification-wiring.test.mjs`
  pins the file, floor, URL and floor label.
- `bash scripts/run-r124-finance-postgres-regression.sh --selftest` →
  `PASS: PostgreSQL regression runner selftest (25 mutation cases)` (after
  merging dev, which added 3 of its own).
- First gated run (pre-merge): `FAIL: ledger headroom PostgreSQL proof (G4.4)
  (exit 1, 0/0 passed, floor 8)`, `Tests: 1 failed, 7 passed, 8 total`. The
  failing case asserted `FINANCE.HEADROOM.EXCEEDED` for whichever writer lost
  the reversal-vs-allocation race. When the allocation wins, the 700.00
  reversal (only 300.00 unallocated, no unwind plan) is refused with
  `FINANCE.REVERSAL.UNWIND_REQUIRED`. The assertion now names the code for
  the winner; the conserved 700.00 total is still asserted.
- Post-merge run (load 29 to 40): `PASS: ledger headroom PostgreSQL proof (8/8 tests, floor 8)` and every other
  proof of the runner passed, `exit=0`. An earlier post-merge run at load ~108 failed
  before reaching it: the writer call-graph proof hit Prisma's 10000 ms interactive
  transaction limit (`10625 ms passed`), `Tests: 2 failed, 19 passed, 21 total`.

## G4.3: revoke intent unique at the database

- New forward migration `20261127120000_identity_invitations_revoke_intent_unique.sql`:
  partial unique index `identity_invitations_revoke_intent_key` on
  `(tenant_id, revoke_intent_id) WHERE revoke_intent_id IS NOT NULL`; Prisma
  `@@unique(..., where: raw("(revoke_intent_id IS NOT NULL)"))`. The revoke
  helper maps the index's P2002 to `IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST`.
- `npx jest -c jest.repo-contract.config.js src/identity/identity-invitation-revoke.g43-unique`
  → `Tests: 5 passed, 5 total` (PGlite, shipped DDL plus the new migration).
  With the P2002 mapping removed → `Tests: 1 failed, 4 passed, 5 total`.
- `npx prisma validate` → `The schema at prisma/schema.prisma is valid 🚀`;
  `node scripts/check-migration-rls.mjs` → `PASS: migration RLS lint — 1451 public
  tables in 676 migrations, 121 control-plane exemptions, 0 baselined violations`.
- `node scripts/check-migration-review.mjs` (pre-merge tree) failed for the
  pre-existing G4.7 reason (`pre-existing migration set changed (count 626 ...
  pinned 264)`); no finding named the new migration.
- Open spec question: whether a REJECTED outcome must be replayed verbatim
  (API-SYNC-003 does not say). A refusal writes no intent row, so a retry is
  re-evaluated against current state. Not implemented.

## G5.8: sign-out purge retires the legacy service worker

- `purgeLocalPrivateState` calls `unregisterLegacyServiceWorkers()` (the
  start-up retirement's first step) before it deletes every cache. Start-up
  (`retire-legacy-sw.ts`) is unchanged.
- `vitest run src/tests/lib/web-session/g5-8-sign-out-retires-legacy-sw.test.ts`
  → `Tests  2 passed (2)`. With the call removed → `Tests  1 failed | 1 passed (2)`.
- `eslint --max-warnings=0` on both files: exit 0. In the batch run of the
  web-session and security tests, `no-api-service-worker-cache.test.ts` exceeded
  its time limit once (`194809ms`) under load; run alone it gave `Tests  25 passed (25)`.
- Still open: `APPROVED_CUSTODY_POLICY` (owner), real-browser legacy runs.

## G2.1: release-catalogue check in gate [6]

- `scripts/check-release-catalogue.mjs --selftest` (new): `release-catalogue
  selftest: PASS (8 cases)`. Removing the DUPLICATE_BINDING detector →
  `SELFTEST FAIL: DUPLICATE_BINDING was not detected`.
- Gate [6] section, extracted from `scripts/ci-local-gates.sh` and run as is:
  `release-catalogue: entries=96 failures=0 catalogue_unmapped_binding_total=3116 ...`,
  `SECTION [6] fail=0`. The checker passes on dev, so no ratchet was needed.
  INV-VERIFY-090 cites the step.
- Not closed by this: 67 unclassified operations, 24 uncatalogued list A rows
  and the reviewed operation→requirement/AC graph (the checker counts unmapped
  routes and does not fail on them).

## G6.5: gate [79] SBOM generator

- In this clone: `npm error code ELSPROBLEMS` (`npm ls --json --long --all` run
  by cyclonedx-npm 7.0.0), with `npm error extraneous: ... node_modules/.pnpm/...`.
- Fresh copy (`git archive HEAD`, no worktree), `pnpm install --frozen-lockfile`
  (dependencies installed, `Packages: +1831`; only the root husky `prepare`
  failed, `fatal: not in a git directory`):
  - gate [79] exactly as `ci-local-gates.sh` runs it: `sbom: FAIL generator
    exited 254 for backend`, `... for portal`, `... for marketing`;
  - after security.yml's `cd backend && npm ci --workspaces=false
    --include-workspace-root=false` (exit 0): still `sbom: FAIL generator exited
    254` for all three.
- Diagnosis: a real gate [79] defect, not an environment artifact of this
  clone. (1) backend: `npm ls` reports satisfied edges as invalid, e.g.
  `once@1.4.0 deduped invalid: "^1.4.0" from
  node_modules/@nestjs/platform-express/node_modules/express`. backend has 35
  `overrides`, which points to npm's override handling. (2) portal and marketing
  are pnpm trees, which cyclonedx-npm cannot read; `--package-lock-only` needs a
  package-lock.json they do not have, and pnpm 9.15.4 has no SBOM command.
- Not fixed: the honest fix is a pnpm-aware pinned generator (O-80-6 pins
  the generator; changing it is a reviewed supply-chain decision) plus a
  decision on the backend override false positives. `--ignore-npm-errors`
  would suppress real missing-dependency errors too, so it was not used.

## G7.3: first real (synthetic, local) restore-drill receipt

- `docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json`,
  written by `restore-drill.sh` with `BP_DRILL_RECEIPT_OUT` set. The archive came
  from `pg-dump-hourly.sh` on a throwaway `supabase/postgres:17.6.1.136`
  container seeded with backup-drill.sh's synthetic plan, encrypted with a
  throwaway key. Both containers were removed; the staging stack and the real
  backup key were not touched.
- `drill PASS: brightpath-20261128T010448Z.tar.enc restored and row counts match
  manifest (12s, container removed on exit)`; RTO 12 s, RPO 22 s.
- `node scripts/evaluate-recovery-rehearsal.mjs ... --rto-target-seconds 14400
  --rpo-target-seconds 86400` → verdict `UNAVAILABLE` (missing artifactDigest,
  signalRef, effect counts; `synthetic_artifact`), exit 1.
- Against runbook 3.3 this is not a passing drill: steps 1 (off-platform
  pull), 3 (migration replay) and 4 (smoke E2E, not yet defined) were not
  run.

## G5.3: gates [19] and [21]

- Run 2026-11-28 after merging dev `63ed790268` (merge `59b08573d3`), each
  gate extracted verbatim from `scripts/ci-local-gates.sh` and run alone. The
  only deviation: gate [21]'s portal Vitest call got `--maxWorkers=3` (host
  rule). Host load average was about 40 to 75 throughout, so this is not the
  unloaded runner the row asks for.
- Gate [19]: `PASS (3/3)`.
- Gate [21]: overall FAIL (`gate21 exit fail=1`). Lines:
  `PASS: Vitest discovers all 3206 portal tests (488 colocated outside src/tests)`;
  `FAIL: portal Vitest (exit 1, 27696 passed across 3 shards, floor 22591):`;
  `PASS: portal production-PWA — 2 contract + 2 browser tests`;
  `PASS: marketing typecheck`; `PASS: marketing zero-warning lint`;
  `PASS: marketing production build`; `PASS: marketing — 60 contract + 24 E2E tests`.
- The portal failures were 13 tests in 6 files (shard 1: 1, shard 2: 11,
  shard 3: 1), all `Test timed out in 30000ms` or a `findBy` that saw only the
  loading spinner. Re-run alone with the gate's environment, 5 of the 6 files
  pass (`Tests  1 failed | 27 passed (28)`); `src/tests/FR-004.test.tsx`
  (50-learner register) still times out at 30000ms at load about 50. None of
  the 6 files is touched by this branch. Not fixed here (no timeout was
  raised); needs a run on an unloaded runner to tell load from defect.
