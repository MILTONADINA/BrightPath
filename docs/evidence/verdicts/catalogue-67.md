VERDICT: FIX — the guard-bound classification idea is right, but the branch turns a backend spec red (G2.5 public-surface census) and its `inert` check accepts entrypoints that load other modules.

Branch `feature/b80-cloud8-cat-20261218` at abe1eea39, BASE 3cb2ce2e9d (ancestor: yes). 2 commits, 7 files, +747/-129. Independent verifier, cloud session 2026-12-18.

## Findings

1. **blocker**: `backend/src/auth/public-surface-census.G25.spec.ts:74` ("preserves the complete conservative selection, including unresolved auth") fails on the branch. It selects `public_marker || auth_class !== 'supabase-session'` from `backend/operation-catalogue.json` and requires `backend/src/auth/public-surface-enumeration.json` to equal that selection. The enumeration still lists all 67 `edge:` ops as `unclassified`, but 34 of them are now `supabase-session`, so they drop out. The branch never ran or updated this consumer.
   Evidence: `npx jest src/auth/public-surface-census.G25.spec.ts src/academic/assessment-operation-catalogue.spec.ts` gives `Tests: 1 failed, 6 passed, 7 total`. The same spec run against the BASE catalogue (copied in temporarily, then restored with cp) gives `Tests: 4 passed, 4 total`.
   This needs a design decision first, not just a regenerated enumeration: that census is the conservative list of public or unresolved surfaces. An Edge `supabase-session` class proven only by "a function named X is called somewhere" (finding 5) is weaker than the backend's `SupabaseGuard`. Regenerating the enumeration would remove 34 Edge Functions from the census.
2. **should-fix**: `scripts/generate-operation-catalogue.mjs:438-441`. `isInertEntrypoint` only looks at `ImportDeclaration`s. A re-export (`export { db } from "../_shared/supabase-client.ts"`) also loads a module, but it is emitted `inert`. That falsifies the clause's own "Falsified by: … imports another module yet is emitted `inert`". Probe (scratch fixture root, no repo change) prints `edge:reexport inert []`.
3. **should-fix**: same function. Computed global access gets past the identifier blocklist: `globalThis["De"+"no"].env.get("K")` gives `edge:globalIndex inert []`. A closed allowlist would close this (only `serve(...)`, `Response`, the imported names and literals); the current open blocklist does not.
4. **should-fix**: `scripts/generate-operation-catalogue.mjs:438-439`, the leading-throw rule. ES module imports are evaluated before the body's first statement, so `import "../_shared/side-effect.ts"; throw …` runs the imported module's top-level code before the throw, yet it is emitted `inert` (probe: `edge:importThenThrow inert []`). The INV-VERIFY-367 Normative text allows this, so the clause overstates "structurally unable to reach data". Live instance: `supabase/functions/seed-production-test-data/index.ts` imports `npm:@supabase/supabase-js` (harmless today). The clause and the check should require the throw path to have no imports, or only the inert allowlist.
5. **note**: `callsGuard` (line 456) proves only that some call named `<guard>` exists anywhere in the entrypoint. That includes an unreachable function, or any object's method of that name. Probes: `edge:deadGuard supabase-session ["resolveCallerTenant"]` (guard called only inside a never-called function); `edge:otherObjGuard supabase-session ["getUser"]` (a `getUser` on an unrelated literal object). 8 functions rely on the generic `getUser` and 2 on `timingSafeEqual`. The field name `deciding_guard` and the clause title ("declared deciding guard") claim more than the check proves; the clause body ("calls") is accurate.
6. **note**: `health` and `webauthn-authenticate` are `none-declared`, which makes `unclassified_count` 0. That is honest. However, `webauthn-authenticate` (pre-existing, not this branch) uses the service-role key for an unauthenticated caller and returns `allowCredentials` (credential ids) for any active email. Worth a separate security look.
7. **note**: the re-targeted assertion in `scripts/operation-catalogue.test.mjs` (Known gap test) is sound. The old `unclassified.length > 0` precondition became "every Edge entrypoint in source is catalogued" plus listed == unclassified.
8. **note (merge)**: `feature/b80-cloud8-draft-prs-891-20261218` also regenerates `backend/operation-catalogue.json` (one guard change plus the digest), so the two branches conflict on the digest line. Regenerate after merging the second one.

## Commands (last lines)
- `node --test scripts/operation-catalogue.test.mjs`: exit 0, `# tests 29`, `# pass 29`, `# fail 0`. Floor 29 in `scripts/ci-local-gates.sh` equals the real count, and its line is followed by `[ $? -ne 0 ] && fail=1`.
- `node scripts/generate-operation-catalogue.mjs --check`: exit 0, `… count=3324 unclassified=0 check`.
- `npm run build` (backend): `build exit 0`, `PASS: operation catalogue matches the built artifact (sha256:998e7789… count=3324 …)`.
- `node --test scripts/backend-build-catalogue.test.mjs`: exit 0, `# pass 12 # fail 0` (after the build).
- `node --test scripts/backend-build-receipt.test.mjs`: exit 0, `# pass 27 # fail 0`. `checker-removal-wiring.test.mjs`: exit 0, `# pass 45 # fail 0`.
- `node --test scripts/edge-control-plane-rows.test.mjs`: exit 0, `# pass 18 # fail 0`. `node scripts/check-edge-control-plane-rows.mjs`: `checked=74 failures=0` (needs `origin/dev` fetched).
- `node scripts/check-release-catalogue.mjs`: exit 0, `entries=157 failures=0 … unmapped_new=0`.
- `bash -n scripts/ci-local-gates.sh`: exit 0. `node scripts/check-spec-traceability.mjs`: exit 0, `PASS`.
- Backend jest, G2.5 plus assessment catalogue: exit 1, `Tests: 1 failed, 6 passed, 7 total` (finding 1).

## Mutation proofs (generator saved to scratch and restored with cp; cmp matched, then 29/29 pass)
- M1 `callsGuard` always returns true: `not ok 7 - … a declared guard that is never called fails generation` (28/1).
- M2 `'Deno'` removed from the forbidden identifiers: `not ok 9 - … inert is derived only for an I/O-free entrypoint …` (28/1).
- M3 stale-declaration check disabled: `not ok 10 - … malformed, stale and shadowing declarations fail generation` (28/1).
- Probes for findings 2–5: `node <scratch>/probe.mjs scripts/generate-operation-catalogue.mjs` printed the five lines quoted above (exit 0).

## Hygiene
No baseline, floor or ratchet lowered (floor 13 → 29). No suppression added. No assertion deleted without re-homing. No backend controller or DTO changed, so OpenAPI is not affected.

## Collisions
INV-VERIFY-367 appears only on this branch, among 70 refs (`feature/b80-*` plus `feature/first-school-integration-20261215`). No gate-number change.

## Could not run here
`backend/package-lock.json` at BASE is out of sync with `package.json` (`npm ci` refuses: `Missing: chokidar@4.0.3 from lock file`). Backend deps came from the frozen pnpm workspace install instead. The canonical Docker backend battery was not run (no Docker daemon). Edge Function Deno tests were not run because no Edge source changed.
