REPAIR catalogue-67: 1 blocker fixed, 3 should-fix fixed, 0 left; notes 5 (wording) fixed, 6/8 listed; decisions needed: (1) may a call-proven Edge session class ever leave the G2.5 census? (safe default kept: no)

DELIVER `feature/b80-cloud7-repair-catalogue-67-20261218`, BASE abe1eea39e7f (tip of `feature/b80-cloud8-cat-20261218`, matches). Cloud R run 2026-12-18.
Verdict: `feature/b80-cloud3-verdict-catalogue-67-20261217:docs/evidence/verdicts/catalogue-67.md`.

## Findings and repairs
- F1 blocker (G2.5 census red). Reproduced: `jest public-surface-census.G25 assessment-operation-catalogue` -> `1 failed, 6 passed`.
  Cause: the Edge class reused the backend label `supabase-session`, which the census reads as "SupabaseGuard decides". Safe default
  (stricter outcome): the Edge vocabulary now says `edge-supabase-session`, and declaring `supabase-session` fails generation. All 67
  Edge Functions stay in the census (281 entries, membership unchanged). Only the 67 `auth_class` values in `public-surface-enumeration.json`
  changed, from `unclassified` to the generated class. Its CTO-reviewed status line (the 43 public ops) is untouched.
- F2 should-fix (re-export emitted inert). `loadedModules` counts `export ... from` and side-effect imports as loads. `import = require`
  is opaque, so not inert.
- F3 should-fix (open blocklist). `inert` now needs a closed allowlist: names the entrypoint binds itself plus `Response`, `JSON`, `Error`,
  `undefined`, `console`. Computed member access, `constructor`/`prototype`/`__proto__`, `this` and dynamic `import()` are refused. I/O
  globals are refused even when shadowed. `import.meta` is allowed (2 live retired handlers use `import.meta.main`).
- F4 should-fix (import before a leading throw). The module allowlist applies on both inert paths. The throw expression must also name only
  the closed set. Live effect: `seed-production-test-data` (imports `npm:@supabase/supabase-js` before its throw) is no longer inert. I
  declared it `none-declared`, which is honest: its dormant body authenticates by header presence only (CAT report F33).
  Result: inert 15, declared 52 (49 with a guard), unclassified 0.
- F5 note: INV-VERIFY-367 Normative now says that only the existence of a named call is proven, not its reachability or receiver.
- F6 note (webauthn-authenticate returns credential ids pre-auth, pre-existing): not repaired. Needs a separate security look (CAT F32).
- F7 note: no action. F8 merge note: `feature/b80-cloud8-draft-prs-891-20261218` also regenerates the catalogue digest. Regenerate after merging both.

## Commands (last lines)
- `node --test scripts/operation-catalogue.test.mjs` -> EXIT 0, `# tests 29 # pass 29 # fail 0` (floor 29 unchanged = real count, followed by its status line)
- `node scripts/generate-operation-catalogue.mjs --check` -> EXIT 0, `sha256:b91a7a03... count=3324 unclassified=0 check`
- `npx jest src/auth/public-surface src/academic/assessment-operation-catalogue.spec.ts src/release-catalogue` -> EXIT 0, `Tests: 521 passed, 521 total` (47 suites)
- `npm run build` (backend, its own 6656 heap) -> EXIT 0, `PASS: operation catalogue matches the built artifact (sha256:b91a7a03... count=3324 ...)`
- `node --test scripts/backend-build-catalogue.test.mjs` -> `# pass 12 # fail 0`; `backend-build-receipt` -> `# pass 27`; `checker-removal-wiring` -> `# pass 45`
- `node --test scripts/edge-control-plane-rows.test.mjs` -> `# pass 18 # fail 0`; `node scripts/check-edge-control-plane-rows.mjs` -> `checked=74 failures=0`
- `node scripts/check-release-catalogue.mjs` -> EXIT 0, `entries=157 failures=0 ... unmapped_new=0`
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> EXIT 0; `node --check` on both changed .mjs -> 0

## Mutation proofs (generator/catalogue saved to scratch, mutated, restored by cp; cmp matched; final 29/29 and 4/4)
- M1 re-exports not counted as loads -> `not ok 9 ... inert is derived only for ...` (28/1)
- M2 computed member access allowed -> `not ok 9` (28/1)
- M3 module allowlist applied only after the throw path -> 4 fail (live catalogue drifts: seed would be inert again, and fixture 9)
- M4 allowlist removed, open blocklist only -> `not ok 9` (28/1, `unlisted` Bun.env)
- M5 committed Edge classes relabelled `supabase-session` -> G2.5 census `1 failed, 3 passed`
- Verdict probes are now fixtures in test 9 (reexport, globalIndex, importThenThrow), plus computed, ctorEscape, unlisted, throwWithIo. Each must be `unclassified`.

## Not run in the cloud
Docker backend battery; full `ci-local-gates.sh`; Deno Edge tests (no Edge source changed).

## Decisions for the CTO
1. Should an Edge Function proven only by a named call ever count as `supabase-session` and leave the G2.5 census? Kept: no (`edge-supabase-session`).
2. Re-acknowledge the 67 `auth_class` value changes in the CTO-reviewed `public-surface-enumeration.json`? Membership and public entries are unchanged.
3. webauthn-authenticate pre-auth credential-id disclosure (F6 / CAT F32): it needs its own task.

## LESSONS
- regenerated catalogue left a backend consumer red | enumeration aligned, membership kept | the generator change ran only node tests, never the backend
  specs that read `operation-catalogue.json` | the label collision now fails generation (unknown auth_class "supabase-session") and the census spec is
  cited in INV-VERIFY-367's Enforced by | M5 + malformed-declaration fixture
- `inert` was proven by an open blocklist | closed allowlist | generate-operation-catalogue.mjs isInertEntrypoint (BASE :433-450) | 7 new fixtures in test 9 | M1-M4
- the CAT report saw tsc OOM at 6656 | `npm run build` (nest build, 6656) passed here; tsc --noEmit not re-run | heap need differs between tsc and nest build | none | build EXIT 0
