VERDICT: FIX — every finding of the catalogue-67 FIX verdict is repaired (the G2.5 census is green again and keeps all 67 Edge Functions), but the new "closed allowlist" for `inert` still admits two entrypoints that reach the environment or the Function constructor.

Branch `feature/b80-cloud7-repair-catalogue-67-20261218` at 194f4cdda, BASE 3cb2ce2e9d (ancestor: yes). Range: 3 commits, 9 files, +974/-196. Repair commit `abe1eea39..194f4cdda`. Independent verifier, cloud V run, 2026-12-18. I changed no product, test, gate or spec file.

## Old findings (docs/evidence/verdicts/catalogue-67.md on origin feature/b80-cloud3-verdict-catalogue-67-20261217)
1. blocker, G2.5 census red: REPAIRED. The Edge session class is now `edge-supabase-session` (`scripts/generate-operation-catalogue.mjs:388-397`), so the census's `auth_class !== 'supabase-session'` selection keeps every Edge op. `public-surface-enumeration.json` lists 67 `edge:` ids at BASE and at the tip. G2.5 + assessment catalogue: EXIT 0, `Tests: 7 passed, 7 total`. A declaration using the backend label fails generation (M4).
2. re-export emitted `inert`: REPAIRED. `loadedModules` (`:449-463`) counts `export ... from`; my old probe now prints `edge:reexport unclassified []`; M1.
3. computed global `globalThis["De"+"no"]`: REPAIRED. Element access is refused and names must be bound or in `INERT_GLOBALS` (`:489-520`); probe `edge:globalIndex unclassified []`; M2, M5.
4. import before a leading throw: REPAIRED. The INERT_IMPORTS check now precedes both inert paths (`:526-534`); probe `edge:importThenThrow unclassified []`; M3. `seed-production-test-data` is no longer inert (catalogue: 15 inert, 0 unclassified).
5. note, `callsGuard` proves only that a call of that name exists: ACKNOWLEDGED. The Normative now states that limit; probe `edge:deadGuard edge-supabase-session ["resolveCallerTenant"]` still holds, as the clause now admits.
6-8. notes: unchanged and still true. Finding 8 still applies: `feature/b80-cloud8-draft-prs-891-20261218` changes 2 lines of `backend/operation-catalogue.json` (digest), so regenerate after whichever merges second.

## New findings
A. should-fix: `scripts/generate-operation-catalogue.mjs:532`. On the leading-throw path only the throw statement is checked, but function declarations are hoisted. `throw new Error(f());\nfunction f() { return Deno.env.get("K"); }` (with only the release-contained-serve import) is emitted `inert`: probe prints `edge:hoistedThrow inert []`. That falsifies the clause's "reads the environment ... yet is emitted inert". Fix: check the whole body on the throw path too, or refuse any call in the throw expression.
B. should-fix: same file, `boundNames` (`:467-481`) plus `namesOnlyClosedSet`. `constructor` is refused only as a member name. A shorthand destructuring binds it as a local: `const { constructor } = () => 0; constructor("return fetch(\"https://x\")")();` before `serve(...)` is emitted `inert` (probe `edge:shorthandCtor inert []`). That reaches the Function constructor, which the clause says MUST be refused. Fix: refuse a binding element whose property name is in INERT_FORBIDDEN_PROPERTIES (or add those names to INERT_FORBIDDEN_IDENTIFIERS), and add both probes as fixtures.
Neither shape exists in the tree today (generation `--check` is clean and all 15 inert entrypoints are the plain retired/throw shapes), so no live mis-classification; the defect is in the structural proof the clause claims.
C. note: `backend/src/auth/public-surface-enumeration.json` keeps `review_obligation: "Unclassified edge operation; ..."` on entries whose `auth_class` is now `inert` or a declared class (e.g. `edge:accept-invitation`). The census spec does not compare that text; the wording is now stale.
D. note: the only deleted assertion (`assert.ok(unclassified.length > 0, ...)` in `scripts/operation-catalogue.test.mjs`) stays re-homed as in the old verdict (finding 7).

## Commands (worktree at 194f4cdda; deps via `CI=true pnpm install --frozen-lockfile --prefer-offline`, EXIT 0)
- `node --test scripts/operation-catalogue.test.mjs` -> EXIT 0, `# tests 29`, `# pass 29`, `# fail 0`. Floor 29 at `scripts/ci-local-gates.sh:448` equals the real count; line 449 is its own `[ $? -ne 0 ] && fail=1`. Floor raised 13 -> 29, never lowered.
- `node scripts/generate-operation-catalogue.mjs --check` -> EXIT 0, `sha256:b91a7a03... count=3324 unclassified=0 check`
- backend `npx jest src/auth/public-surface-census.G25.spec.ts src/academic/assessment-operation-catalogue.spec.ts` -> EXIT 0, `Tests: 7 passed, 7 total`
- backend jest over every spec naming operation-catalogue or public-surface-enumeration (release-catalogue rows, G2.5, assessment) -> EXIT 0, `Tests: 1029 passed, 1029 total`
- backend `npm run build` -> EXIT 0, `PASS: operation catalogue matches the built artifact (sha256:b91a7a03... count=3324 built_routes=2914 withheld=326)`
- `node --test scripts/backend-build-catalogue.test.mjs` -> EXIT 0, `# pass 12 # fail 0`; `backend-build-receipt.test.mjs` -> `# pass 27 # fail 0`; `checker-removal-wiring.test.mjs` -> `# pass 45 # fail 0`
- `node --test scripts/edge-control-plane-rows.test.mjs` -> EXIT 0, `# pass 18 # fail 0` (first run failed 1 only because `origin/dev` was not fetched: `fatal: Not a valid object name origin/dev`)
- `node scripts/check-release-catalogue.mjs` -> EXIT 0, `entries=157 failures=0 ... unmapped_new=0`
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> EXIT 0
- No suppression added (grep of added lines: none); no baseline or ratchet changed; no controller or DTO changed (OpenAPI unaffected).

## Mutation proofs (generator saved to scratch, restored with cp, cmp identical; 29/29 after each)
- M1 `export ... from` dropped from `loadedModules` -> EXIT 1, `not ok 9 - ... inert is derived only for an I/O-free entrypoint ...` (28/1)
- M2 element access allowed -> EXIT 1, `not ok 9` (28/1)
- M3 leading throw returns inert before the import check -> EXIT 1, 25/4 (`not ok 1 - committed catalogue lists every source route ...`)
- M4 `supabase-session` re-added to the Edge vocabulary -> EXIT 1, `not ok 10 - ... malformed, stale and shadowing declarations fail generation` (28/1)
- M5 allowlist reopened to the blocklist only -> EXIT 1, `not ok 9` (28/1)
- Probes (scratch fixture root, no repo change): `node <scratch>/probe.mjs scripts/generate-operation-catalogue.mjs` EXIT 0 printed the six lines quoted above.

## Collisions
INV-VERIFY-367 appears only on this branch's lineage (cloud8-cat, its verdict, this repair) among all `origin/feature/b80-*` refs and `feature/first-school-integration-20261215`. No gate-number change.

## Could not run here
The canonical Docker backend battery (no Docker daemon). Edge Function Deno tests (no Edge source changed).

## Process note
The V brief's "exactly one new file" wins over the RULES.md report-file addendum: this verdict is the report.
