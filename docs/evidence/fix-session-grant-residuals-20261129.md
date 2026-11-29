# Session and grant residuals: triage rows 78, 87, 89c (2026-11-29)

Source rows: `triage-open-findings-b-20261129.json` (read-only, outside this clone).
ADR-012 stays Proposed; no ADR, receipt or clause id was edited or added.
Commits (one per row, then this record): see the end of this file.

## Row 89c: same-millisecond session cutoff residual

- Still true? The rule is already built. `isSessionRevoked` in
  `backend/src/auth/session-tracking.helper.ts:185` compares
  `issuedAtMs <= row.ended_at.getTime()`, so the cutoff wins on a tie. What was
  missing was any test of the boundary (the existing cases used 1 s either side).
  No defect found; the test is the closure.
- Clause: INV-SEC-012 (the logout-all cutoff state is enforced). The tie rule
  itself has no clause: NEW-CLAUSE, general text: "A session cutoff comparison
  MUST resolve every tie toward revocation. A bearer whose issued-at (one-second
  resolution) is at or before the cutoff instant (millisecond resolution) is
  revoked; a token is admitted only when issued in a whole second after the
  cutoff's second."
- Test: `backend/src/auth/session-tracking.helper.spec.ts`, describe
  `same-instant cutoff (stricter rule wins)`: three tests (iat equal to the
  cutoff to the millisecond; minted in the cutoff second after the cutoff
  millisecond; admitted only from the next whole second).
- The test could not be written to fail first: the code was already correct.
- Fix: none. Siblings swept: other iat comparisons in `backend/src`
  (`auth-reauth-proof.helper.ts:26` is a re-authentication freshness check, not a
  cutoff; `supabase-token-verification.helper.ts:90-91` validates claims). None
  is a session cutoff.
- Mutation: `<=` replaced by `<` in `session-tracking.helper.ts`:
  `Tests:       1 failed, 22 passed, 23 total`; restored:
  `Tests:       23 passed, 23 total`.
- Wire-shape change: none. Open questions: none.

## Row 87: capped grant reads

- Still true? Yes on this tree, both parts (`evaluatePrincipalAuthority` called
  `findLiveGrants`; revocations were filtered after the cap in
  `role-grant.resolver.ts` and `school-capability-grants.helper.ts`).
- Clause: INV-TRUTH-004 (a capped response MUST NOT be read as complete);
  INV-SCALE-001 constrains the query count (unchanged, see below).

### 87a: forbidden-purpose deny over a capped read

- Tests (written first): `backend/src/common/graph-principal-capabilities-policy-helper.spec.ts`,
  describe `a capped live-grant read (row 87a, INV-TRUTH-004)`, five tests.
  Pre-fix run: `Tests:       3 failed, 42 passed, 45 total` (purposeful allow
  from a capped read; capped no-grant reported as NO_GRANT; delayed work).
  The three that already passed are the controls (no purpose; complete read).
  Sibling test: `backend/src/auth/principal-grant.capped-read.spec.ts`,
  describe `row 87a sibling`.
- Fix: `evaluatePrincipalAuthority` and `recheckDelayedWork` now take
  `Pick<GrantStore, 'findLiveGrantSet'>`. When `complete` is false: an allow
  carrying a purpose becomes a deny `GRANT_READ_INCOMPLETE` (an unread grant may
  carry the forbidden purpose); `NO_GRANT` is reported as `GRANT_READ_INCOMPLETE`;
  an allow with no purpose stays allowed (a forbidden purpose cannot apply
  without a purpose, `decideAuthority` line `purpose && covering.some(...)`).
  This is slightly broader than the row's "no allowing grant decided it": the
  allowing grant is not enough when a purpose could still be vetoed by a grant
  that was not read. CTO to confirm.
- Sibling fixed: `PrincipalCapabilitiesService.delegableSet` derived the
  delegable set and the stale-grantor stamp from a capped read; it now returns
  `canIssue: false` when the read is incomplete.
- Other `decideAuthority` callers swept: `principal-grant-issue.helper.ts:60` and
  `principal-exit-fence.helper.ts:75` already use `findLiveGrantSet` and refuse
  when incomplete.
- Mutation (`if (complete) return decision;` and the `delegableSet` guard
  removed): `Tests:       4 failed, 49 passed, 53 total`; restored:
  `Tests:       53 passed, 53 total`.

### 87b: revocation inside the read so the cap counts live rows

- Design, and a deviation from the row text. The row suggests `NOT EXISTS` or a
  Prisma relation. Neither is in this commit: `access_grants` and
  `access_grant_revocations` have no Prisma relation (composite FK on a nullable
  `tenant_id`, and no FK at all for `platform_grant_revocations`), and a raw
  `NOT EXISTS` adds `$queryRaw` to `RoleGrantClient`/`SchoolCapabilityClient` and
  to every grant-store fake in the repository. The read keyset-pages instead
  (`id > last`, order by id, page = cap) and applies the revocation and the
  operator-profile liveness filter to each page, until the live rows reach the
  cap, the table is exhausted, or a budget of 5 pages is spent
  (`role-grants/live-grant-pages.helper.ts`). Result: the cap counts live rows;
  `complete` is true only when the table was exhausted below the cap; a read that
  runs out of budget is incomplete and every caller still fails closed. Cost: up
  to 5 pages (10 queries) in the pathological case, unchanged (1 + 1) in every
  normal case. Tenant and school predicates are on every page and are asserted by
  the new spec. Open question 1 below asks whether the CTO wants the SQL form.
- INV-SCALE-001: the `access_grant_revocations.findMany` count of one per
  grant-only request is unchanged (the first page is not full), so
  `scale-request-query-count.spec.ts` is untouched and passes.
- Reads converted: `liveSchoolRoleGrantRead`, `livePlatformRoleGrants`,
  `liveOperatorGrantRead` (also fixes the bootstrap hole named in
  `capped-grant-read-set-decisions-20261128.md`), `principalHoldsMfaRequiredRole`
  (now exact below the budget: 200 revoked administrator rows and no live one no
  longer force MFA; an unfinished read still does), `liveSchoolGrantRows`.
  Leaf-school filtering still happens after the cap (not a revocation; unchanged).
- Tests: `backend/src/auth/role-grants/live-grant-pages.spec.ts` (10 tests, fake
  models `id > last`, take, order and the revocation tables). Pre-fix code:
  `Tests:       6 failed, 4 passed, 10 total`; with the fix:
  `Tests:       10 passed, 10 total`.
- Existing specs that pinned the defect ("199 or 200 revoked rows then a live
  grant: refuse / list none") were changed, not deleted: each keeps its
  fail-closed assertion on a read that the live-row cap really truncates (200
  live rows) and gains the new expectation for the revoked case:
  `platform-operator-bootstrap.capped-read.spec.ts`,
  `school-capability-grants.capped-read.spec.ts`,
  `leaf-school-resolution.helper.spec.ts`,
  `current-user-authority.BP-ACCOUNT-MULTITENANT-001.grant-schools.spec.ts`,
  `identity/identity-contexts.BP-ACCOUNT-MULTITENANT-001.grant.spec.ts`. The
  shared fake `role-grants/role-grants.spec-helper.ts` now models a string `gt`
  (keyset cursor) and `orderBy id asc`.
- Mutation (page budget cut from 5 to 1): `Tests:       5 failed, 5 passed, 10 total`;
  restored: `Tests:       10 passed, 10 total`.
- Wire-shape change (both parts): the access-decision `reason` enum gains
  `GRANT_READ_INCOMPLETE` (`principal-access-response.dto.ts`, DENY_REASONS).
  `backend/openapi.json` and the Dart SDK were NOT regenerated (CTO at batch
  time); `packages/dart-sdk/lib/src/model/principal_permission_check_view.dart`
  carries the enum and will change on regeneration.
- Correction to the commit message of row 87: it says "4 of 5 new tests fail
  without the fix"; the measured numbers are the ones above (3 of 45 before the
  fix in the policy spec; 4 failures across both specs in the mutation run).

## Row 78: ADR-012 F18 residuals

- Clause: INV-SEC-088 (every end of a native-bound session writes exactly one
  custody event in the same transaction; a non-native session gets none).

### Part 1: identity delete (done)

- Still true? Yes: `user_sessions.user_id` references `auth.users ON DELETE
  CASCADE`, and `native_session_revocations.session_id` cascades from
  `user_sessions`; nothing wrote a custody row.
- Fix: new migration `supabase/migrations/20261129101000_native_session_custody_on_user_delete.sql`:
  `BEFORE DELETE` row trigger on `public.user_sessions`, SECURITY DEFINER
  (the deleting role has no INSERT on the service-only table), `search_path = ''`,
  EXECUTE revoked from PUBLIC/anon/authenticated. It writes one ACCEPTED
  `DEVICE_SESSION_REVOKE` with actor `SERVER_POLICY` (the existing closed class
  for "the effect of another authorized action") from the OLD row, only when the
  session is native-bound and has no accepted ending row. No new table.
- Tests: `adr012-f18-custody-audit.repo-contract.test.ts` (+
  `adr012-f18-custody-audit.pglite-runner.cjs`), describe `deleting the identity`:
  one row; none for the portal-only session of the same user; no second row after
  a logout; rollback with the delete. Whole-chain PGlite.
- Migration checks: `node scripts/check-migration-rls.mjs`:
  `PASS: migration RLS lint — 1452 public tables in 690 migrations, 121 control-plane exemptions, 0 baselined violations`;
  `node scripts/check-migration-review.mjs`:
  `PASS: migration review - 941 reviewed tables, 0 baselined findings, 43 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks`;
  `node scripts/check-migration-order.mjs`:
  `check-migration-order: PASS (689 migrations at HEAD, 0 added vs merge base, base newest 20261128200000)`
  (the order check ran with the new file untracked, hence 0 added).

### Part 3: revokeOne only for native-bound sessions (done)

- Still true? Yes: `WebNativeSessionService.revokeOne` wrote its custody row for
  every device row, native-bound or not. The existing PGlite fixture used a
  portal-only row and asserted the row, so it pinned the defect.
- Fix: `web-native-credentials.helper.ts` uses `recordNativeSessionEnds`
  (joins `native_session_revocations`) with the exact `ended_at` the update wrote.
  The runner's `device()` now creates a native-bound row and a new
  `devicePortalOnly` scenario covers the portal-only row; the unit test in
  `native-custody-audit.helper.spec.ts` now pins the statement shape.
- Siblings swept: the security console routes (`security-sessions.service.ts`,
  `security-write.service.ts`, `security-session-termination.helper.ts`) and
  `revokeAll` already use `recordNativeSessionEnds`.
- Mutation (revokeOne change and migration removed):
  `Tests:       2 failed, 51 passed, 53 total`; restored:
  `Tests:       53 passed, 53 total`.
- Wire-shape change: none.

### Part 2: console revoke at the provider (NOT done: needs a decision)

ADR-012 7.5 says an admin or user device-session revoke "sets the INV-SEC-012
cutoff and revokes at the provider". The console routes set the cutoff (local
`user_sessions` end) but never call the provider. The only provider call in the
backend is `NativeOnlineProviderRevoker.revoke(accessToken)`, which needs the
session holder's own access token; the backend holds none on an admin or console
call, and `DisabledNativeProviderSessionRevoker` states "no approved provider
mechanism" (ADR-012 section 7.1: "Open (CTO 2026-11-20): The mechanism for
deferred provider revocation is undecided"). Choosing a mechanism is a custody
decision that no document gives. Candidates:

- A. Provider admin API from the backend with the service credential (revoke by
  provider session id). Closes the gap online. Cost: a new provider adapter and
  secret custody under INV-SEC-077; I could not confirm from this repository
  that the provider offers a per-session admin revoke.
- B. Keep the cutoff only and record `provider_pending = true` on the session's
  `native_session_revocations` row, retried by a drain job (ties to row 89b).
  Smallest, honest, but the refresh token stays valid at the provider until a
  drain or its timebox.
- C. A SECURITY DEFINER function deleting the `auth.sessions` row (kills the
  refresh token immediately). Needs no HTTP provider, but the backend then writes
  the identity provider's schema, which no document authorises.

## Checks run

- `npx tsc --noEmit -p tsconfig.build.json | grep -c "error TS"`: `0`.
  The full `tsconfig.json` (with specs) reports one error, pre-existing and
  unrelated: `src/tenancy-lifecycle/tenancy-lifecycle-shape.spec-helper.ts(25,14): error TS2352`.
- Vacuous ratchet: `PASS`. `node scripts/check-spec-traceability.mjs | tail -1`: `PASS`.
- gitleaks: `no leaks found`.
- Prettier clean on every changed file except `adr012-f18-custody-audit.pglite-runner.cjs`,
  which was already not prettier-clean at HEAD (left as is to keep the diff
  reviewable); ESLint does not parse `.cjs` in this project (pre-existing).

## Open questions

1. Row 87b: keyset paging per page (done) or the SQL `NOT EXISTS` / Prisma
   relation form the row names (needs a schema relation or `$queryRaw` on the
   client types and every grant-store fake)?
2. Row 87a: is it right that a capped read denies a purposeful allow although an
   allowing grant was found (broader than the row text)?
3. Row 78 part 2: choose A, B or C above.
4. Row 89c: NEW-CLAUSE text above awaits a clause id from the CTO.
