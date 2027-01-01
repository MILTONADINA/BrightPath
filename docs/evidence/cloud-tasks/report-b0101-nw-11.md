# Cloud builder report b0101 nw-11

Verdict: **PARTIAL**. Base: `origin/dev` f3fb68c07b (dev moved afterwards; not merged again).

## Items

- J153: not built. Spec written (feature 88); needs a migration. Commit: this report's commit.
- J154: not built. Same reason.
- J155: not built. Same reason.
- J156: not built (including the second-person approve act and screen). Same reason. The existing `WIRE_PREREQUISITE` approver family is the alumni wire of feature 49, not tertiary prerequisites.
- J157: not built. Same reason.
- J160: routes and screen done (submit, list, second-person review; `/tvet/governed`, tab "Competency rules"). Portal spec 8/8, route spec 10/10 (real `RolesGuard`, role-label row). Commits 2c52c7c5d4, ca95b2c47b. The rule definition is entered as JSON text.
- J161: screen and menu entry done (`/tvet/governed`, tab "Assessor qualifications"). Commit e3a56c4c6d. The brief's `TvetGovernedPage.tsx` was not on dev, so the page is new. Rule version id and unit key are typed, not picked.
- J162: routes and screen done (tab "Outcome invalidations"). Commits 2c52c7c5d4, ca95b2c47b. **Not finished by the picker rule:** outcome id and rule version id are typed by hand, because no route lists outcomes.

The request lists page at 25. The programme and certification rule version pickers show their first page only (50).

## Who writes what the screens read

- Staff picker: `staff`, written by staff management (`POST /staff`).
- Programme and certification rule version pickers: the authority rules screen (`/tvet/authority-rules`); reading them needs the `tvet.certification_rule.read` grant.
- Withdrawal picker: approved grant requests from this screen (first 25 only).
- Menu entry: nominations on the approvers panel (`competency_assessor_qualifications`, `tvet.competency_rules`, `tvet.evidence_invalidation`).

## Who is admitted (not final)

- The routes admit as the FR-022 sibling routes do: `TVET_COMPETENCY_ROUTE_ROLES` (`backend/src/tvet/tvet-competency-rule-request.controller.ts`, `@Roles`), staff of the school to draft, school-named approver to read all and decide. These are **role-label cases**.
- The grant-only case waits for staff admission on dev: `RolesGuard` refuses it (pinned by the G3.3 rows).
- Only a named approver sees the menu entry. A drafter the school did not name has no way in.
- A rule publication can be drafted only by the creator of its certification rule version, an invalidation only by the assessor who recorded the outcome (existing domain rules).
- Step-up: review on the two new route families needs a proven factor, checked in a guard, so a refusal uses no idempotency key; it answers 403 `MFA_REQUIRED`, which the portal client sends to the second-factor ceremony. The dialog **waits for the second-factor lane**. Not done: the over-interceptor step-up test. The existing assessor qualification review asks no factor.
- Two-person checks: the reviewed content is the immutable stored request (1); the dialog shows every stored value (2); the author is refused (3); no existing drafts to backfill (4).

## Join steps (not edited here)

- `release-operation-disabled.census.G5.5.pins.json`: compiled bindings 3629 to 3635, typed 712 to 718. Until then three G5.5 tests fail; these are the only new failures against the base.
- `scripts/wire-contract-inventory.json` is stale (`node scripts/check-wire-contract-roundtrip.mjs --write`).
- Dart SDKs not regenerated: `dart` is not installed here (`regenerate_contract_apis.sh`, `mobile-dart-sdk.sh`).
- `backend/openapi.json`, `operation-catalogue.json` and the shared TypeScript projection **were** regenerated with the repository generators, as earlier b0101 branches did. So was `apps/portal/src/tests/support/capability-ids.generated.json` (`generate-portal-capability-ids.mjs --write`).
- `check-openapi-freshness.mjs` fails on the base too (`app-module-routes.spec-helper.ts`: cannot find `jest`), so the export was run from the built output with the script's own environment values.

## Failing on the untouched base as well

- Backend, in the six folders and files compared: 15 tests on base, 18 on head (the 3 above).
- Portal `FR-010.prototypeModulesAbsent` snapshot: 111 against 108 on base, 112 against 109 here. This branch added its one line.
- DTO bounds (modules i to z): two fields in other modules.
- `check-release-catalogue.mjs` (137 failures), `check-migration-rls.mjs` (8), persistence contract (20 NEW): same counts on base.

- `G3.3.first-half`, separation-of-duty census, DTO bounds and `G3.3.catalogue` specs: the same 5 tests fail on base and head.
- Portal `portal-capability-id-census`: fails on base and head on `RegistrationRulesPage.tsx:82-83` (the two other capability-id suites, capability projection and version-action tests pass).

## Other results

- Portal typecheck 0 errors; backend `tsc --noEmit` exit 0 on the final code; ESLint clean on the last edited files; portal vitest folders for navigation, hooks, routes, layout and TVET: only the FR-010 failure.
- `unbounded-queries`: `PASS: 9634 backend files, 2074 findMany calls, zero unbounded`. `god-files`: `PASS: 8935 source files scanned with four per-tree floors`.
- `gitleaks` is not installed here; the repository's pre-commit secret scan passed on each commit.

## Design choices

- One screen with three tabs rather than three screens.
- The new decision routes ask a second factor (default (b)); the sibling routes were left unchanged.

## migration_numbers_needed

1 (J153 to J157, see feature 88).

## owner_questions

None asked. PROVISIONAL defaults: the two new route families keep the sibling role admission and add no holder.
