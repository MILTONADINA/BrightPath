# Independent verification: preflight section A (2026-11-28)

Verifier clone: `w-verify-preflight-section-a-1128`, branch
`feature/preflight-section-a-20261127`, builder HEAD `384315f7c7` (origin/dev
merged). Builder commits checked (`git log --oneline --no-merges origin/dev..HEAD`):
416638730d (G5.8), c9fd44a0ba (G4.3), b6249cb0aa (G4.4), b2755f7f4e (G7.3),
b2a9d7629e (G2.1), c8ecae3d4a and 384315f7c7 (records). Host load average was
about 70 to 87 during every run below. Every quoted line was printed by a command
run in this verification; mutations were made on backed-up files and restored by
copying the backup back (git status checked after each).

## Verdicts

| Item | Verdict |
| --- | --- |
| G5.8 sign-out retires the legacy worker | ACCEPT (verifier added failure-path tests) |
| G4.3 unique `revoke_intent_id` | ACCEPT (verifier added partiality, duplicate-INSERT and pre-existing-duplicate tests; formatted the new test file) |
| G4.4 ledger-headroom spec pinned, floor 8 | ACCEPT_WITH_CHANGES (record wording only, see below) |
| G7.3 recovery receipt | ACCEPT |
| G2.1 check-release-catalogue in gate [6] | ACCEPT |
| G6.5 decision | ACCEPT_WITH_CHANGES (cause for portal/marketing is inference, not a quoted line) |
| G5.3 record | ACCEPT as a record; it does NOT support "load, not defect" |
| Evidence table | ACCEPT_WITH_CHANGES (counts correct; superseded sentences should be marked) |

## G5.8

- Purge order in `purgeLocalPrivateState` (`apps/portal/src/lib/web-session/local-private-state.ts:144-175`):
  custody quarantine, CSRF proof, React Query cache, session/local storage,
  secure-storage `session_*`, app IndexedDB, then `unregisterLegacyServiceWorkers()`
  and only then `purgeAllCacheStorage()` (every cache name, a superset of
  `retireLegacyServiceWorker`'s two legacy names). The session client sets the
  state to anonymous before awaiting the purge (`bff-session-client.ts` `#fence`).
- IndexedDB is deleted before the worker is unregistered. The retired worker's
  only IndexedDB use (its `sync` handler, last version at `0e11059545^`) is
  `indexedDB.open('BrightPathDB', 1)` and reads `pendingOps`; re-opening after
  deletion creates an empty store-less database, so no prior-principal data is
  readable. Not a defect. Residual (already stated in the module header): an
  unregistered worker that still controls an open page keeps running until
  navigation; start-up retirement repeats the pair.
- Unregister failure cannot block sign-out: every browser call is bounded
  (3000 ms) and caught. Verifier tests added: a rejecting `unregister()` still
  gives `revoked`, state `anonymous`, no surviving cache; a rejecting
  `getRegistrations()` still purges every cache.
- `vitest run --maxWorkers=3 src/tests/lib/web-session src/lib/web-session` →
  `Tests  139 passed (139)`, exit 0.
- Mutation, unregister call removed → `Tests  3 failed | 1 passed (4)`, exit 1.
  Mutation, unregister moved after the cache purge → `Tests  2 failed | 2 passed (4)`.
  Restored → `Tests  4 passed (4)`, exit 0.
- eslint `--max-warnings=0 --no-warn-ignored` on both files → exit 0.
- `npx tsc --noEmit -p apps/portal/tsconfig.app.json`: with the default heap it
  died (`FATAL ERROR: Ineffective mark-compacts near heap limit`, exit 134); with
  `NODE_OPTIONS=--max-old-space-size=8192` (the heap the repo's ratchet script
  uses) → `TSC_EXIT=0`, no `error TS` lines.

## G4.3

- Migration `20261128170000_identity_invitations_revoke_intent_unique.sql`:
  `YYYYMMDDHHMMSS_description.sql`, sorts after the newest existing migration
  (`20261127020100_…`); `git diff --name-status origin/dev...HEAD -- supabase/migrations`
  shows only `A` for it, so no applied migration was edited. It creates one index
  and a comment: no policy, grant or RLS statement.
- Index is partial exactly as the row says: `(tenant_id, revoke_intent_id) WHERE
  revoke_intent_id IS NOT NULL`. PGlite `pg_indexes.indexdef` is asserted by a
  verifier test.
- Pre-existing duplicates: verifier test applies the migration to a table that
  already has two rows with the same (tenant, intent): it rejects with
  `could not create unique index`, both rows survive and no index exists. It fails
  loudly and deletes nothing.
- Repo-contract PGlite file → `Tests:       8 passed, 8 total` (5 builder + 3 verifier).
  Mutation, P2002 mapping removed → `Tests:       1 failed, 7 passed, 8 total`
  (the stale-lookup race case). Mutation, `WHERE` clause dropped from the migration
  → `Tests:       1 failed, 7 passed, 8 total` (the partiality case).
- Unit specs `g43-unique.spec.ts` and `g43-idempotency.spec.ts` → `Tests:       6 passed, 6 total`.
- `node scripts/check-migration-rls.mjs` → `PASS: migration RLS lint — 1451 public
  tables in 684 migrations, 121 control-plane exemptions, 0 baselined violations`.
- Gate [73] section → `SECTION [73]: PASS`.
- Finding (fixed here): the builder's new test file failed backend eslint with 18
  prettier errors; `eslint --fix` (format only, assertion count 16 → 24 with the
  verifier's additions) now gives exit 0.
- Note: `CREATE UNIQUE INDEX` (not `CONCURRENTLY`) blocks writes to
  `identity_invitations` while it builds; acceptable for that table size.

## G4.4

- The runner checks the spec file exists before Docker starts. Spec moved away →
  `FAIL: required production-writer PostgreSQL input is missing: backend/src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts`, exit 1.
- `--selftest` → `PASS: PostgreSQL regression runner selftest (25 mutation cases)`;
  `node --test scripts/r122-verification-wiring.test.mjs` → `ℹ pass 48`, `ℹ fail 0`.
- The unmodified runner could not reach the ledger step at this load: the earlier
  writer call-graph proof failed (`Tests:       2 failed, 19 passed, 21 total`,
  Prisma `A commit cannot be executed on an expired transaction … 12286 ms passed`),
  the same failure the builder recorded at load ~108.
- To exercise the floor, a temporary copy of the runner that tolerated only that
  earlier writer failure (deleted afterwards, never committed) was run:
  - one database case removed (7 remain) → `FAIL: ledger headroom PostgreSQL proof (G4.4) (exit 0, 7/7 passed, floor 8)`, exit 1;
  - spec restored → `PASS: ledger headroom PostgreSQL proof (8/8 tests, floor 8)`, exit 0.
- So the runner really executes the spec and fails on deletion and on a count
  below 8. The builder's "full runner … exit 0" was not reproduced here (load);
  gate [17] as a whole was not green in this verification.
- Change requested (wording): the G4.4 row's older text still says the spec "is
  not pinned … so no gate runs it yet"; mark that sentence superseded.

## G7.3

- The receipt's keys are exactly `write_receipt`'s keys in `restore-drill.sh`, in
  order; `scenario` is the drill's own fixed text ("migrations and smoke E2E not
  covered"); `realArtifact: false`; `artifactDigest`/`signalRef` blank;
  effect counts null.
- Numbers agree with each other: serviceRestoredAt − failureAt = 12 s (the
  builder-quoted drill line says `12s`); failureAt − archive-name instant = 22 s.
- Evaluator → `UNAVAILABLE`, reasons `missing_field:artifactDigest`,
  `missing_field:signalRef`, `missing_field:effectsReconciled`,
  `missing_field:effectsReissued`, `missing_context_artifact_digest`,
  `synthetic_artifact`, exit 1. It does not claim more than the drill did.
- Not independently verifiable: the archive and the raw drill log were not
  retained, so the digest and the synthetic origin rest on the builder's record.
  The source was a throwaway seeded container, not the compose staging stack;
  the row says so.

## G2.1

- Gate [6] runs `node scripts/check-release-catalogue.mjs --selftest && node scripts/check-release-catalogue.mjs`; INV-VERIFY-090 cites it.
- Gate section 6 → `release-catalogue selftest: PASS (8 cases)`,
  `release-catalogue: entries=96 failures=0 catalogue_unmapped_binding_total=3116 …`,
  `SECTION [6]: PASS`.
- `check-spec-traceability.mjs` → `spec traceability: 388 clauses, 100 gates, 373 mechanical, 15 PROCESS, 0 UNENFORCED, …` / `PASS`.
- `check-gate-mutation-proofs.mjs` → `PASS: INV-VERIFY-001 — 98 gates, 131 checker invocations, 52 mutation proofs …`.
  The rule requires the selftest first; with `--selftest` removed from a copy of
  the gate script it fails: `gate [6] scripts/check-release-catalogue.mjs: its mutation proof never runs in the gate battery …`.
- Selftest mutation (BOOT_ROUTE_UNCLASSED detector removed) →
  `SELFTEST FAIL: BOOT_ROUTE_UNCLASSED was not detected`; restored → PASS.

## G6.5 decision and G5.3 record (read only)

- G6.5: "a gate [79] defect, not this clone" is supported by the quoted
  fresh-copy lines (`sbom: FAIL generator exited 254` for backend, portal and
  marketing, before and after `npm ci`). The causes are partly inference: the
  backend `once@1.4.0 deduped invalid` line is quoted, but for portal/marketing
  no generator error line from the fresh copy is quoted (only exit 254). Change
  requested: quote the fresh-copy npm error for portal/marketing or call that
  cause unproven. Not re-run here.
- G5.3: gate [19] `PASS (3/3)` is quoted. For gate [21] the record's own
  evidence leaves load-versus-defect OPEN: `FR-004.test.tsx` still timed out
  when run alone. It does not support "load, not defect", and the row does not
  claim it. Gate [21] was not re-run here.

## Evidence table

- Mechanical count of `V1_PREFLIGHT_EVIDENCE.md`: 58 rows, PARTIAL 38, NOT MET 19,
  NOT APPLICABLE 1, MET 0; matches "Inventory totals". No row's status differs
  from origin/dev; none was raised. No row needs lowering.
- Change requested (wording): superseded sentences in older dated text now
  contradict the new lead text: G4.3 "a DB-enforced unique on `revoke_intent_id`"
  as unproven; G4.4 "not pinned … no gate runs it yet"; G7.3 "no real receipt
  under `docs/ops/recovery-rehearsals/`"; G2.1 "invoked by no gate". Mark them
  superseded by the 2026-11-28 entry.
