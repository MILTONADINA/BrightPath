# Generated TypeScript operation projection and the FR-008 rows of features 18, 19, 21, 22, 24 (2026-11-29)

## What was wrong

`packages/shared/src/api` held a hand-written client and guards only. No file
was generated from `backend/openapi.json`, so the FR-008 (BP-GLOBAL-AC-013)
clause "consumed unchanged by the generated TypeScript and Dart projections"
could not hold for the TypeScript side. Five proofs were `NOT_PROVEN` for that
reason.

## The projection

`scripts/shared-ts-projection.mjs --write | --check` emits
`packages/shared/src/api/generated/operations.ts` (exported from
`packages/shared/src/api/index.ts`). `--check` exits 1 and names the drifted
operationIds. An operation without an `operationId` (or a duplicate id) fails
generation. Output is sorted by operationId and is a pure function of the
OpenAPI file.

Per operation: `method` (upper case), `path`, `tags`, and `extensions` holding
every `x-*` key of the operation, unchanged. Extension keys present in
`backend/openapi.json` (read with `node -e` over `paths`; no key invented):

- `x-brightpath-capabilities`, `x-brightpath-effect`, `x-brightpath-operation`
  (progression decisions)
- `x-library-capabilities` (library controllers; `backend/src/library/*.controller.ts`)
- `x-webhook-capabilities` (webhook configuration)
- `x-subscription-guard-exempt`
- `x-brightpath-replay` (sync intents)

Operations: 3181. Operations carrying extensions: 57. Features 18, 19, 21, 22
and 24 declare none in the document today, so for them the table carries
method, path and tags and would carry any extension unchanged once the backend
publishes one.

Typed request/response DTO shapes (from `components.schemas`) are NOT in scope.
Named follow-up: a generated DTO-type projection in `packages/shared`.

Not done: the generated path is not added to a hand-edit-forbidden list,
because none exists for `packages/shared` (`.claude/hooks/god-files-guard.mjs`
only skips two portal files by size, and AGENTS.md rule 4 is outside the
permitted paths). The file header says GENERATED / DO NOT EDIT and gate `[27]`
rejects any hand edit.

## Enforcement

Section `[27]` of `scripts/ci-local-gates.sh` runs `--check` and
`scripts/shared-ts-projection.test.mjs` (floor 5). The one clause citing it for
generated SDKs, `INV-CONTRACT-002` in `PLATFORM_INVARIANTS_SPEC.md`, now names
the TypeScript operation projection and this script. Its heading is unchanged
(it stays in the UNENFORCED/falsifiability baselines, which are untouched).
`scripts/masterpiece/corpus-contract.json` carries a digest entry for that
clause and was not resealed: the CTO reseals it.

## Rows closed (FR-008, BP-GLOBAL-AC-013)

Row text (identical in features 18, 19, 21, 22, 24): "...the operation/capability
vocabulary is defined in backend DTOs and OpenAPI and consumed unchanged by the
generated TypeScript and Dart projections (CLAUDE.md rule 10)." It does not
require portal call sites to use the generated table, so the old title phrase
"the portal calls hand-written wrappers" is dropped on that basis only.

Each proof now builds the feature's operations from its controllers
(`featureOperations`, `<Controller>_<handler>`, method, path), requires the
count to be greater than zero and at least the path count, and requires
`tsProjectionProblems` to be empty: the operation exists in OpenAPI with the
same method and path, and the generated table entry is deep-equal to the
OpenAPI method, path, tags and `x-*` vocabulary. The existing Dart path check
is kept. Paths per feature: 18 -> 22, 19 -> 25, 21 -> 22, 22 -> 15, 24 -> 12.
All five lose `NOT_PROVEN` and the "unproven row" describe suffix.

## Mutation

In `packages/shared/src/api/generated/operations.ts`,
`FinanceSettlementsController_decide` was changed from `method: 'POST'` to
`method: 'PATCH'`:

    FAIL: packages/shared/src/api/generated/operations.ts is stale against backend/openapi.json; regenerate with --write.
    drifted operations (1): FinanceSettlementsController_decide
    +   "FinanceSettlementsController_decide: TypeScript table differs from OpenAPI",
    Tests:       1 failed, 1 total

Restored from `HEAD`; `--check` passes and the feature 18 proof is 1 passed.

## Test count

Backend repo-contract tests: 5 before, 5 after (retitled, not added). Node
tests: +5 (`scripts/shared-ts-projection.test.mjs`). The floor is not edited.
