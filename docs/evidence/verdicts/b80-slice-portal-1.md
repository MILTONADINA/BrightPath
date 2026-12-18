VERDICT: ACCEPT — no blocking finding in the five assigned files; one test-scope reduction is documented and its backend replacement exists.

- Base: `origin/dev...b655076481`, scope `apps/portal/ packages/shared/` (LC_ALL=C sort)
- Slice rule: 0-based index % 3 == 1
- Files reviewed: 5 of 14 in the diff (all 5 assigned files reviewed in full)

## Files reviewed

1. `apps/portal/e2e/list-a-unbound-principal.ts` (index 1)
2. `apps/portal/src/lib/api/identity/__tests__/identity-api-establish.test.ts` (index 4)
3. `apps/portal/src/pages/students/learner-onboard/useLearnerOnboard.ts` (index 7)
4. `apps/portal/src/tests/pages/IdentityAcceptInvitationPage.rebind.test.tsx` (index 10)
5. `apps/portal/src/theme/FR-011.semantic-tokens.test.ts` (index 13)

## Findings

- **NOTE (weakened test, documented and accepted)** `apps/portal/e2e/list-a-unbound-principal.ts:20-21, 23-53`: The helper is renamed from `expectUnboundPrincipalRefused` to `expectSetupInviteeBoundaries`. It no longer takes `invitationToken`. It drops three e2e assertions:
  - the e2e `GET /students` → 403 check for a tenant-less identity;
  - the in-page `setup/complete` → 200 call;
  - the "no session cookie after setup" check.

  The docblock gives the reason: since db2a285057, setup/complete grants in the same transaction, so e2e can no longer create a tenant-less non-platform subject. It says the 403 is now proven in `backend/src/auth/roles.guard.spec.ts`. That spec does have tenant-less profile cases (lines 464-515). I did not run it. The only caller is `e2e/list-a-recovery-acceptance.spec.ts:7,168`, and it uses the new 3-argument signature. The `SESSION_COOKIE` import was removed and nothing still uses it. The binding refusal (`404 RELEASE.OPERATION.DISABLED`) and the same-subject assertion are kept. A new assertion (`tenantId` is a string) is added. This is not blocking.
- **OK** `useLearnerOnboard.ts:51-53, 76`: The change routes 408 and 5xx to `indeterminate` and keeps the intent for a replay, instead of showing a `refused` state. This fixes a server error that was shown as a refusal. It matches the commit comment (lines 2-6). `g52-learner-onboard-receipt.test.tsx` adds 408/500/502/503/504 cases. That file is outside this slice; I only checked it by grep.
- **OK** `identity-api-establish.test.ts:50-66`: Adds a test. Only `IDENTITY.INVITATION.ALREADY_ACCEPTED` maps to already-accepted; `REFUSED` and `UNAUTHORIZED` do not. It checks the exact wire body and the `Idempotency-Key` header. It matches `identity-error-map.ts:96-99`.
- **OK** `IdentityAcceptInvitationPage.rebind.test.tsx:85-168`: Existing mocks gain `tenantId` and no assertion is removed. Two cases are added:
  - with MFA required, there is no acceptance before the factor and exactly one after it; `ALREADY_ACCEPTED` lands on `/dashboard`;
  - a generic `REFUSED` shows the refusal copy and does not navigate.

  This agrees with the page diff (`isInvitationAlreadyAccepted` gate, `tenantlessAtAccept`). I found no conflict between the two changes.
- **OK** `FR-011.semantic-tokens.test.ts:217-262`: Makes three loop tests stronger:
  - pins the manifest to every role;
  - pins the token index imports;
  - pins the `muiTheme/` file set (components, index, palette, typography).

  That file set matches the tree at b655076481. The non-null assertion `!` is not on the forbidden-cast list.

None of the five files contains `as any`, `as unknown as`, `@ts-ignore`, non-MUI styling, a step-up-protected call made without step-up, or a lost hunk.

## Files not reached

None in this slice. Indices 0, 2, 3, 5, 6, 8, 9, 11 and 12 belong to the other slices.
