REPAIR catalogue-67-repair: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: none

DELIVER: feature/b80-cloud7-repair-catalogue-67-repair-20261218, BASE 194f4cdda (tip of feature/b80-cloud7-repair-catalogue-67-20261218; matches the verdict). Head SHA: the commit that adds this file.

## What changed
- Finding A (hoisted function called by the leading throw emitted `inert`): `scripts/generate-operation-catalogue.mjs` `isInertEntrypoint`
  now checks the throw statement together with every top-level function declaration (hoisted, so the throw can call it). Code after the throw
  still never runs, so the existing `thrown` fixture (dead `serve(() => fetch(...))` after the throw) stays inert; checking the whole body
  would over-refuse it (mutation MC below).
- Finding B (`const { constructor } = () => 0` binds the Function constructor as a local): `namesOnlyClosedSet` refuses a binding element
  whose key is in INERT_FORBIDDEN_PROPERTIES (shorthand, renamed, or quoted `"constructor"`) and any computed binding key
  (`{ ["constr"+"uctor"]: c }`). Class sweep: the renamed form `{ constructor: c }` was already refused (key identifier is not bound).
- Fixtures added to INV-VERIFY-367 test 9: `hoistedThrow`, `shorthandCtor`, `stringCtor`, `computedCtor` -> `unclassified`; `hoistedPure`
  (throw calling a pure hoisted function) -> `inert` (positive control). Test count unchanged (29), so the floor at ci-local-gates.sh:448 stays 29.
- Note C: `backend/src/auth/public-surface-enumeration.json` 67 edge `review_obligation` texts reworded from "Unclassified edge operation; ..."
  to "Edge operation (auth class per backend/operation-catalogue.json); ..." — the review obligation itself is kept verbatim.
- INV-VERIFY-367 Normative / Falsified by / Enforced by state the hoisted-function rule and the destructuring-key refusal. No new clause or gate.
- Note D: unchanged (re-homed assertion as before). Note 8 of the first verdict still applies: regenerate the catalogue after whichever of this
  and feature/b80-cloud8-draft-prs-891-20261218 merges second.

## Commands (worktree of this branch; deps via `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `Done in 49.8s`, EXIT 0)
- `node --test scripts/operation-catalogue.test.mjs` -> EXIT 0, `# tests 29`, `# pass 29`, `# fail 0`
- `node scripts/generate-operation-catalogue.mjs --check` -> EXIT 0, `sha256:b91a7a03... count=3324 unclassified=0 check` (committed catalogue unchanged: no live entrypoint changes class)
- backend `npx jest src/auth/public-surface-census.G25.spec.ts src/academic/assessment-operation-catalogue.spec.ts` -> `Tests: 7 passed, 7 total`
- backend jest over every spec naming operation-catalogue or public-surface-enumeration -> EXIT 0, `Tests: 1029 passed, 1029 total`
- backend `npm run build` -> EXIT 0, `PASS: operation catalogue matches the built artifact (sha256:b91a7a03... count=3324 built_routes=2914 withheld=326)`
- `node --test scripts/backend-build-catalogue.test.mjs` -> EXIT 0 `# pass 12 # fail 0` (first run before the build: 11/1, "the backend is not built")
- `backend-build-receipt.test.mjs` -> `# pass 27 # fail 0`; `checker-removal-wiring.test.mjs` -> `# pass 45 # fail 0`;
  `edge-control-plane-rows.test.mjs` -> `# pass 18 # fail 0` (after fetching origin/dev)
- `node scripts/check-release-catalogue.mjs` -> EXIT 0, `entries=157 failures=0 ... unmapped_new=0`
- `node scripts/check-spec-traceability.mjs` -> EXIT 0, `PASS`; `bash -n scripts/ci-local-gates.sh` -> EXIT 0; `node --check` both scripts -> OK
- suppression grep over added lines -> exit 1 (none). No assertion removed; no floor, baseline or ratchet changed; no controller/DTO (OpenAPI unaffected).

## Mutation proofs (generator saved to scratch, restored with cp, cmp equal, 29/29 after)
- MA: throw path checks only `[body[0]]` (the old code) -> `not ok 9`, failing name `hoistedThrow`, 28/1
- MB: binding-element check disabled -> `not ok 9`, failing name `shorthandCtor`, 28/1 (stringCtor and computedCtor are also inert under MB)
- MC: throw path checks the whole body (over-strict alternative) -> `not ok 9` (the `thrown` dead-code fixture leaves inert), 28/1

## Not run in the cloud
Docker canonical backend battery and coverage floor (no Docker); full `scripts/ci-local-gates.sh`; Edge Deno tests (no Edge source changed).

## LESSONS
- hoisted declaration escaped the leading-throw proof | throw + hoisted functions checked | generate-operation-catalogue.mjs:532 at BASE checked one statement | hoistedThrow + hoistedPure fixtures fail both ways (too loose MA, too strict MC) | MA, MC
- forbidden property bound as a local by destructuring | binding-key refusal incl. quoted/computed | boundNames + namesOnlyClosedSet treated a shorthand binding name as a plain local | shorthandCtor/stringCtor/computedCtor fixtures | MB
- build-dependent test red on a fresh worktree | ran `npm run build` | backend-build-catalogue.test.mjs:216 needs dist/ | already fails closed with an explicit message; no change | n/a
