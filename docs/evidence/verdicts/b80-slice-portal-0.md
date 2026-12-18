VERDICT: ACCEPT — none of the reviewed hunks has a blocking defect; one test-title nit is noted below.

- Scope: `git diff --name-only origin/dev...b655076481 -- apps/portal/ packages/shared/ | LC_ALL=C sort` (14 files); reviewed the files at 0-based index % 3 == 0.
- Files reviewed: 5 of 14 (all 5 assigned to this slice).

## Files reviewed

| # | File | Result |
|---|------|--------|
| 0 | apps/portal/e2e/list-a-recovery-acceptance.spec.ts | clean |
| 3 | apps/portal/src/contexts/BP-ACCOUNT-MULTITENANT-001.mounted-provider-grant-school.test.tsx | clean (precondition assertions added; nothing weakened) |
| 6 | apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx | clean |
| 9 | apps/portal/src/routes/LocalePolicyRoutes.FR-005.test.tsx | clean (assertions strengthened) |
| 12 | apps/portal/src/tests/pages/students/g52-learner-onboard-receipt.test.tsx | nit (see below) |

## Findings

1. NIT: test title promises an assertion that the test does not make, at
   `apps/portal/src/tests/pages/students/g52-learner-onboard-receipt.test.tsx:114`.
   The title says "...and the next save uses a new intent", but the body only checks
   the refusal alert and the absence of the unknown and created states. It never
   makes a second save or compares intent_id / Idempotency-Key. Fix: add that
   check or trim the title. Not blocking.

## Checks with no finding

- Server error shown as a refusal (or a refusal shown as an error): none.
  `IdentityAcceptInvitationPage.tsx:80` turns only the server's
  `IDENTITY.INVITATION.ALREADY_ACCEPTED` code into success, and only on the
  setup path. Every other error is rethrown. The g52 test checks that a 408 or
  any 5xx shows "we don't know if this was saved", not a refusal, and that a 409
  shows a refusal.
- Step-up-protected operation called without the step-up flow: none. The e2e
  spec keeps `completeStepUp`/`answerStepUpIfAsked`. Invitation setup and accept
  are ceremony and token paths, not step-up operations.
- Deleted or weakened test: none that is unexplained. The e2e removed the
  pre-acceptance `expectUnboundPrincipalRefused` check and moved
  `/identity/invitations/accept` out of the joint `arrayContaining`. This follows
  from INV-AUTHZ-170 (setup/complete now grants). The new assertions are
  stronger: setup returns 200 with no session cookie, accept returns 409
  ALREADY_ACCEPTED, accept must still be called, and
  `expectSetupInviteeBoundaries` (spec:168) runs after sign-in and still refuses
  principal binding and principal substitution.
- Forbidden casts (`as any`, `as unknown as`, `ts-ignore`): none found. g52 uses one
  ordinary typed cast, `call[2] as { headers }`, which is allowed.
- Non-MUI styling: none. The page diff touches no styling, and the existing `sx` usage is unchanged.
- Changes contradicting each other: none. The page's header comment, the
  `tenantlessAtAccept` rebind skip (page:158/174) and the e2e expectations
  (200 setup, 409 accept, then lands signed in) agree.
- Obviously lost hunk: none. `tenantlessAtAccept` is declared (page:72),
  `isInvitationAlreadyAccepted` is exported from identity-error-map.ts:96,
  `expectSetupInviteeBoundaries` is exported from e2e/list-a-unbound-principal.ts:23,
  and no reference to the removed `expectUnboundPrincipalRefused` remains in apps/portal.

## Files not reached

None. All 5 files in this slice were reviewed. The other 9 files (indexes
1, 2, 4, 5, 7, 8, 10, 11, 13) belong to other slices and were not reviewed here.
