# V1 preflight group G2: record (2026-11-29)

Base `eedea50da1`. Source: `preflight-v1-rows-20261129.json`. Inventory updated: `docs/release/V1_PREFLIGHT_EVIDENCE.md` (rows G2.1, G2.2, G2.5).

Reading taken: INV-AUTHZ-028 (PLATFORM_INVARIANTS_SPEC.md:3897) says every Gate 2 item MUST remain unclaimed until ADR-007 is accepted and the runtime envelope exists. So no G2 row is recorded MET, even where its check ran green; the verdict below says whether the row text is covered by an executed check.

## G2.1 total operation mappings: PARTIAL (was PARTIAL)
- Clause: INV-VERIFY-090, INV-AUTHZ-028.
- Built (commit 5a3b93c753): `scripts/check-release-catalogue.mjs` fails on `UNMAPPED_ROUTE` (unmapped route not in `backend/release-catalogue-unmapped.baseline`) and `STALE_UNMAPPED_BASELINE`; `--tighten` rewrites the baseline only when no new unmapped route exists; a missing baseline is an error. Selftest now 10 cases. Test `scripts/check-release-catalogue-unmapped.test.mjs` (7), floor 7 in gate [6].
- Check now: `release-catalogue: entries=96 failures=0 catalogue_unmapped_binding_total=3122 unmapped_new=0 ...`.
- Still open: 67 unclassified operations (all edge functions; `auth_class: unclassified` in the generator), 24 uncatalogued list A rows, independent graph review. Classifying edge-function authorities needs a per-function review: not guessed.

## G2.2 production build rejects missing/duplicate/orphan, emits hashed catalogue: PARTIAL by INV-AUTHZ-028; row text covered
- Already fixed on this tree: `backend/package.json` build ends with `node scripts/verify-build-catalogue.js` (commit 160d5a6125). No change made.
- Check: `node --test scripts/backend-build-catalogue.test.mjs` 11 pass (missing, orphan, orphan scheduled job, duplicate id, duplicate built binding, forged digest, withheld vs orphan, real built artifact); running the check wrote `backend/dist/operation-catalogue.build.json` (digest `sha256:1efdcea9...`, count 3302).
- Not done: receipt bound to a candidate commit (belongs to the signed manifest, G2.4). `backend/dist` was not rebuilt here (pre-existing build).

## G2.3 ADR-007 owner choices: PARTIAL, unchanged
Owner acts (custody, promotion, revocation ceremonies, status change). Nothing a worker may do; never edit or sign an ADR.

## G2.4 signed candidate manifest: NOT_MET, unchanged
Needs ADR-007 accepted, PROFILE-R2 signed, key custody. Negative binding/compatibility tests need the manifest schema, which is owned by those decisions.

## G2.5 public/pre-auth enumeration, no tenant effects: PARTIAL (was PARTIAL)
- Built (commit 85c901ad09): `backend/src/auth/public-surface-callers.G25.spec.ts`, 41 tests. Covers the sentence "no tenant effects" for the 29 ceremony/machine routes at the boundary that matters: the exact inputs a caller may use to name a tenant (ledger), the rule that such a route is machine-credentialed or a 410 refusal, and the exact machine bearer. Finding: four machine routes accept `tenant_id` in the body by design (behind ServiceRoleBearerGuard).
- Mutation: removing `ServiceRoleBearerGuard` from `POST /internal/mobile-money/settle` gives `Tests: 1 failed, 40 passed`; restored, 4 G25 specs `Tests: 70 passed`.
- Open: no owner-approved public enumeration (the pin is observed), effects of ceremonies beyond tenant selection, no HTTP ingress test, trusted meta-control operations.

## G2.6 suspension/revocation fences: PARTIAL, unchanged
- Needs (CTO, staging stack, not run here): the fences against real concurrent multi-instance PostgreSQL, e.g. `cd backend && npx jest --maxWorkers=2 src/tenancy-lifecycle/v1-effect-fence.G2-6.spec.ts` against a staging database once a real-PG harness exists (none in this module today; pglite is single-connection).
- Product question (no document answers it): which roles may read committed outcomes under restriction? (a) keep every retained class deny-by-default until an owner policy source exists (today; cost: none, row stays PARTIAL); (b) approve a policy source for `reconciliation` only (cost: owner decision plus one grant type); (c) approve all four retained classes (cost: larger review).
