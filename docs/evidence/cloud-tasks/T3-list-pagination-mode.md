# T3: every catalogued list response states its paging mode; no offset paging over live rows (pre-flight row G4.2)

BASE: `feature/b80-cloud-preflight-b-20261217` (commit eb5efa4b2b). DELIVER: `feature/b80-cloud3-list-paging-20261217`. Reserved clause ids: INV-VERIFY-202 to INV-VERIFY-204.

## Situation

`docs/architecture/specs/API_DESIGN_SPEC.md` (pagination section) requires every list response to say which paging mode it uses, max 100 per page, and stable paging. An audit of the 45 catalogued GET operations in `backend/openapi.json` found that of 16 list reads only `/grades/published` and `/grades/history/:learnerId` state the mode. The other 14 response DTOs carry no mode field (examples: `release-control.dto.ts:114`, `finance-adjustments-correction.dto.ts:197`, `ledger-credit.dto.ts:139`, `timetable-version-list.dto.ts:122`, `learner-batch-response.dto.ts:65`, `asj-alerts.dto.ts:68`, `security-lockouts.dto.ts:39`), and two lists page by OFFSET over live rows (`security-lockouts.service.ts:68`, `asj-alerts.service.ts:77`), which skips or repeats rows when the set changes between pages.

## Do

1. Read the spec's pagination contract and how the two grade reads implement it (DTO field name and values, cursor encoding, max page size, ordering with a unique tiebreaker, tenant/school predicates in the keyset query). Use exactly that contract; do not invent a second one.
2. Build the census first: a backend jest spec that enumerates catalogued GET list operations from the release catalogue + OpenAPI document and fails for any list response without the mode field or with a page size above 100, and for any list service that uses `skip`/offset without a reviewed reason. It must fail today on the 14 (show the list), then pass after your fixes.
3. Fix the 14 DTOs/services: add the mode field with Swagger decorators and class-validator where input is involved; convert the two offset lists to keyset paging (stable order, unique tiebreaker, explicit tenant and school predicates on every query because the backend bypasses RLS). Additive, backward-compatible response changes only: run the OpenAPI backward-compatibility check named in `scripts/ci-local-gates.sh` and regenerate `backend/openapi.json` only with the repository's deterministic exporter (`node scripts/check-openapi-freshness.mjs` shows how it exports without a real environment file).
4. Clients: the portal consumes these through `@brightpath/shared/api` (generated). If generated client code changes, regenerate only with the repository's pinned generation scripts (search `scripts/` and `packages/shared`, `packages/dart-sdk`); if the generator cannot run in your environment (it needs Java), do NOT hand-edit generated files: stop at the backend + OpenAPI change and say precisely which generation commands the CTO must run.
5. Tests: per converted list a test proving no row is skipped or repeated when a row is inserted or deleted between pages, and a cross-tenant/cross-school negative. Mutation proofs: remove the tiebreaker -> the stability test fails; drop the tenant predicate -> the negative fails.
6. Run touched modules' jest twice, backend typecheck, eslint on changed files, OpenAPI freshness and backward-compatibility checks, `node scripts/generate-operation-catalogue.mjs --check`, traceability if you add a clause for the census.

First line of your report: `LIST PAGING: <n> of 14 responses now state the mode, <m> of 2 offset lists converted, census <added|not added>, generated clients <regenerated|CTO must run: ...>`.
