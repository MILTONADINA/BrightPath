# Batch 39: the four findings of the independent code review (2026-11-29)

Review of record: `docs/evidence/review-b39-code-20261129.md` in `w-review-b39-code-1128` (0 high, 1 medium, 3 low).
One commit per row, test and fix together; this record is the last commit.

## Caller table: `livePlatformRoleGrants` (13 call sites, 11 files)

`livePlatformRoleGrants(client, {principalId, now})` returns `rows` only. A principal whose live platform grant sorts after
more than the page budget (5 pages x 200) of revoked rows read as `[]`. "What does an empty list lead to" decides the class.

| # | Call site | An empty list leads to | Class | Action |
|---|---|---|---|---|
| 1 | `role-grant.resolver.ts` `principalHoldsMfaRequiredRole` | falls on to the school-administrator check; with no school grant answers `false`: MFA NOT required | permissive | FIXED: uses `livePlatformRoleGrantRead`; incomplete returns `true` |
| 2 | `role-grant.resolver.ts` `holdsOnPlatform` | `false`: capability denied | deny | left |
| 3 | `platform-grant-issue.helper.ts` (caller's own grant, `own.length === 0`) | `ACCESS_GRANT_CEILING_EXCEEDED` | deny | left |
| 4 | `platform-grant-issue.helper.ts` (target's duplicate check, `held.length > 0`) | the issue proceeds and creates a second live grant | permissive | FIXED: uses the Read twin; incomplete refuses `ACCESS_GRANT_DUPLICATE`, nothing written |
| 5 | `platform-grant-revoke.helper.ts` early read | `ACCESS_GRANT_NOT_FOUND` | deny | left |
| 6 | `platform-grant-revoke.helper.ts` under the lock | `ACCESS_GRANT_NOT_FOUND` | deny | left |
| 7 | `role-grant-rules.helper.ts` `grantorAuthorized` | falls on to the school-administrator grantor, then `null` (not authorised) | deny | left |
| 8 | `role-grant-list-helper.ts` | `platform=false`: the list narrows to the caller's own school authority | deny (narrower) | left |
| 9 | `role-grant-candidates-helper.ts` | `platform=false`: candidates narrow to the caller's own school authority | deny (narrower) | left |
| 10 | `web-ceremonies.runtime.ts` `platformOperator` | `false`: platform elevation purposes refused (`ELEVATION_NOT_OPERATOR`), also in `purpose-elevation.helper.ts` | deny | left |
| 11 | `platform-administrator-invitation.helper.ts` | `ACCESS_AUTHORITY_DENIED` | deny | left |
| 12 | `ux-journeys/platform-operator-operations.helper.ts` | empty operation set: nothing published for the platform scope | deny | left |
| 13 | `platform/platform-operator-grant.guard.ts` and `audit/audit-search-authority.guard.ts` | `ForbiddenException` | deny | left |

(The 13 call sites in 11 files of the task text: rows 3 and 4 share a file, 5 and 6 share a file, 13 is two guards.)
No other caller turns an empty list into an allow. The existing function stays as a thin wrapper over
`livePlatformRoleGrantRead`, so every caller marked "left" behaves as before.

## Item 1 (low, fail-open): the single-principal platform read drops completeness

- Verified on this tree: `livePlatformRoleGrants` ended `return read.rows;` (commit parent of the fix).
- Clause: INV-TRUTH-004 (a capped response must not be read as complete; the helper header says no caller may decide a
  set from a partial read). No new clause needed.
- Test first: `backend/src/auth/role-grants/platform-grant-read-incomplete.spec.ts`, the reviewer's fake client (1,000
  revoked rows, then one live row of the same principal).
- Fix: `livePlatformRoleGrantRead` (`role-grant.resolver.ts`); callers 1 and 4 above.
- Reading taken (standing clarification d/e): there is no `GRANT_READ_INCOMPLETE` value in `ErrorCode` (it is only a
  reason value of the access DTO, not an error code), and adding an error code would add something a client receives. The
  issue helper's own sibling refusal for an incomplete read (`role-grant-rules.helper.ts`, school duty check) uses an
  existing `ACCESS_GRANT_*` code, so the platform duplicate check refuses with the existing `ACCESS_GRANT_DUPLICATE`
  (409). The caller sees the same answer as for an existing grant, and nothing is written.
- Sweep: the school-side single-principal reads already use `complete` (`principalHoldsMfaRequiredRole` school path,
  `role-grant-rules.helper.ts` duty check, bootstrap). The operator-set read already had its Read twin.
- Wire change: none (no new error code, no DTO change).

## Item 2 (medium): the portal never fetched page 2 of identity contexts

- Verified on this tree: `useIdentityContexts.ts` used `useQuery` with `listIdentityContexts` and no cursor.
- Clause: INV-TRUTH-004 (a paged answer must not be read as the whole set; client side: FR-002 paging of US-21.6).
- Followed: the portal's existing paged identity list `useLearnerRelationships.ts` (`useInfiniteQuery`,
  `getNextPageParam` on `next_cursor`) and its "load more" control. Copy: `IDENTITY_COPY.context.showMore` ("Show more")
  in `identity-copy.ts`, the file the picker already uses.
- Change: `listIdentityContexts(query?)` sends `cursor` as a query parameter (through `backendApi`, the shared
  transport); `useIdentityContexts` is an infinite query that appends pages, de-duplicates by tenant and
  `organization_id`, keeps loaded rows when a later page fails (the error shows on the control with a retry) and stops
  when `next_cursor` is null; `ContextPicker` shows the control. The old "More schools exist" note remains only for an
  incomplete page that carries no cursor (the server cannot continue).
- Test first: `pages/identity/__tests__/IdentityContextsPage.paging.test.tsx` (real page and picker, fake `backendApi`):
  two pages then null; a duplicate across pages once; an error on page 2 keeps page 1 and recovers; the control
  disappears at the end; a page-2 school can be selected; the current context stays marked when a page is appended.
  The existing `IdentityContextsPage.more-contexts.test.tsx` first case now uses `next_cursor: null` (an incomplete page
  with a cursor now renders the control, not the note); its assertions are unchanged.
- Wire change: none (the backend already accepted `cursor`).

## Item 3 (low, record accuracy)

Appended to `docs/evidence/b39-assemble-20261129.md` under the CTO's correction, dated 2026-11-29: the branch does hold
the regeneration commit `95c83604a0 chore(contracts): regenerate openapi.json and Dart SDK after merge`. The command
`git log --oneline origin/dev..HEAD -- backend/openapi.json packages/dart-sdk packages/shared/src/api/generated
scripts/wire-contract-inventory.json` lists that one commit only (no later regeneration commit exists on this tree
before this job's own commits, which regenerate nothing).

## Item 4 (low, behaviour not on the wire)

Written into the assembly record as section "Behaviour changes not on the wire". The report-queue refusal is pinned
by `backend/src/queues/processors/report.processor.owner-export-001.spec.ts` (it refuses both job names with
`RELEASE.OPERATION.DISABLED` before any document is generated): no test was missing, so none was added.

## Questions

None.

## Checks run (2026-11-29, this tree)

- Backend build of record: `npm run build` ended with the two PASS lines (artifact complete; operation catalogue matches).
- `npx jest src/auth/role-grants src/identity --maxWorkers=2`: 95 of 96 suites passed; `role-grants-candidates.spec.ts` hit its 60 s
  per-test timeout twice on the loaded host (it touches none of the changed files); re-run alone it passed (20 of 20).
- `cd apps/portal && npx vitest run src/pages/identity src/components/identity`: 10 files, 98 tests passed.
- Vacuous ratchet PASS; spec traceability PASS; gitleaks no leaks; cast count 0.
- Portal prettier cannot run here (`prettier-plugin-tailwindcss` is not installed); eslint passed on the changed portal files.
- Semgrep ratchet: see the final report (it was still running when this record was written).
