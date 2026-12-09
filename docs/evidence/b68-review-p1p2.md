# Batch 68 PR 867 review corrections

Scope: P1 complete teacher-parent audiences and P2 exclusion between sibling
recovery/setup links. Local implementation evidence only; no deployment or
release-readiness claim.

## Decisions taken

- Preserve the endpoint's existing wire shape. Its cursor is the final guardian
  `id`, supplied as `after`; a page shorter than `limit` ends traversal
  (`backend/src/teacher/dto/teacher-parents-page-query.dto.ts:28`). There is no
  `nextCursor` response envelope to invent. The portal reads at most 100 pages
  of 100 rows through `backendApi`, which is created by
  `@brightpath/shared/api`. Failure, a stalled cursor, or a full final allowed
  page throws `IncompleteParentsError`; no partial list is returned.
- A failed or pending audience read (including refetch with cached data) marks
  the composer incomplete, displays a MUI Alert beside recipient selection,
  disables sending, and independently refuses the send handler before effects.
- The existing `/communication/messages/broadcast` does not represent this
  teacher's guardian audience: `CommunicationExtendedMessagesService.broadcast`
  maps `all_parents` to a school-wide role audience, and
  `resolveBroadcastRecipients` has no teacher-class predicate. Using it would
  broaden the audience. The direct-message endpoint instead admits explicit
  recipient sets of at most 100 (`CommCreateMessageDto`). Preserve the exact
  teacher audience with sequential bounded writes after complete-list admission.
  A later write failure reports the accepted prefix and the ambiguous failed
  batch, with no automatic replay. These writes are not one cross-request
  transaction; single-batch behavior and its error contract are preserved.
- Keep the existing 30-second claim lease and 10-second provider timeout.
  Recovery and account setup share `CeremonyLinkStore.claim` and both use the
  account/purpose advisory lock. A bounded one-row sibling query rejects an
  unexpired sibling lease or a sibling consumed at/after the candidate's issue
  time. This preserves refusal even between consumption and sibling retirement.
  No issuance code, budget, count, API field, or migration changes are needed.
- Use one final commit, following the last commit instruction in the task.
- Register no new test files: extend existing portal, store, and repository
  contract suites already collected by their owning gates. The plain-JS PGlite
  runner uses the existing recommended JS ESLint config
  `backend/scripts/eslint-hosted-bootstrap.config.mjs`, not the TS project
  config.

## Same-shape consumer sweep

- `apps/portal/src/lib/api/teacher/assessments-and-grades.ts`: replaced the
  one-page `fetchAllParents` with the bounded paginator, keeping its export.
- `apps/portal/src/pages/teacher/hooks/useTeacherMessagesLogic.ts`: both
  all-parent sends and individual selection now require complete query success;
  incomplete/stale-refetch data cannot authorize a send.
- `apps/portal/src/hooks/useTeacher/grades-messages.ts:112`: `useAllParents`
  delegates to that same API export and preserves its typed rejection through
  React Query. No active product callers besides the regression test were found.
- `packages/shared/src/api/generated/operations.ts:13449`: generated operation
  metadata for one page, not a consumer that asserts completeness. No hand edit.
- `packages/dart-sdk/lib/src/api/teacher_api.dart:106`: generated
  `teacherAnalyticsControllerGetAllParents` exposes `limit` and `after` for a
  page. No aggregation claim and no Flutter caller found. No hand edit.
- `apps/flutter`: no call to this operation or route found.
- `apps/portal/src/lib/api/students/pages-extended.ts:128`: a similarly named
  organization-parent function targets a different endpoint; not a consumer of
  `/teacher/parents` and not substituted for the teacher-scoped audience.

## Behavioral proofs

- Existing `useTeacherMessagesLogic.test.ts` now exercises the real paginator,
  MUI composer, and direct-message API adapter: 250 guardians over three pages
  produce 250 selectable checkboxes and writes of 100/100/50 recipients; a
  failed second page refuses delivery and visibly marks the selector incomplete;
  one page remains selectable/sendable. Additional cases cover the page bound,
  stalled cursor, bounded SMS writes, and ambiguous partial-send reporting.
- `ceremony-link.store.spec.ts` covers recovery and setup sibling refusal, lease
  expiry, consumed-sibling refusal, lock key, query scope, and no attempt
  charged on sibling refusal.
- `fr-016-recovery-revocation.pglite.repo-contract.test.ts` drives production
  recovery/store code against PostgreSQL in PGlite. A barrier holds the first
  provider call while a second live link completes concurrently: only one
  provider call is admitted. A separate database case covers lease boundary and
  the consumed-before-retirement gap for both purposes.
- Removing the sibling guard makes that real race fail with `2 !== 1` provider
  calls. Returning the first full parent page as complete makes the portal
  regressions fail (`expected 100 to be 250`, incomplete state false).
- Existing assertions were retained. The existing teacher API request assertion
  now includes the required `{ params: { limit: 100 } }`, preserving its
  original route and returned-data assertions. The opacity HTTP fixture gained
  the transaction and sibling-read delegates required by the new guard.

## Verification ownership

Run the focused portal suites, required ceremony unit suites and all three
web-ceremony repository-contract suites, both type checks, ESLint, source caps,
unbounded-query guard, traceability/tenancy/behavior/ratchet/floor/wiring
checks, portal vacuity ratchet, OpenAPI breaking/freshness/response checks and
gitleaks. The full backend/portal/Flutter suites and merge battery are NOT RUN
here; the orchestrator owns them. The review-only invariant-spec diff adds lines
only; the branch already changed INV-SEC-123 before this review.
