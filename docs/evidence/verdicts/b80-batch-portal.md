VERDICT: ACCEPT — the apps/portal + packages/shared slice of the batch-80 integration is coherent: no lost or duplicated hunk, no contradiction between branches, no weakened test, suppression or non-MUI styling.

Scope: `git diff origin/dev...b655076481 -- apps/portal packages/shared` (14 files, +401/-103; packages/shared has no change). Branch feature/b80-batch-20261218 @ b655076481 (draft PR #916).

## Findings
1. Invitation accept page, apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx:74-188. Severity: note (contract holds).
   After a successful setup + sign-in the page always calls accept (line 164, or 161 via MFA resume). It proceeds only on 2xx, or when `setup` is set and the code is exactly
   IDENTITY.INVITATION.ALREADY_ACCEPTED (line 80; identity-error-map.ts:96-99). A required MFA factor defers acceptance until onElevated (lines 160-162, 201).
   The backend sends ALREADY_ACCEPTED to the holder only: it is reached only for reason 'replayed' AND invitationAlreadyAcceptedByCaller
   (backend/src/identity/identity-invitation-accept.helper.ts:222-235). The earlier commit 197e6b8f7 ("never accepts again after setup granted") is fully
   superseded by e73d04486/0622707ce. The final file has no skip-accept branch and every test asserts accept is called exactly once.
2. IdentityAcceptInvitationPage.tsx:159 `const next = acceptAndRebind;` is a dead alias left by the integration (cosmetic, should-fix later).
   The comment at :71 now sits above `tenantlessAtAccept`; it is still accurate. File is 298 lines (cap 300), so any future edit must extract first.
3. e2e list-a-unbound-principal.ts / list-a-recovery-acceptance.spec.ts. Severity: note. Seven removed expects were all re-targeted, not dropped:
   setup 200 and no session cookie moved into the journey spec (+135-145); login 200, bind 404 RELEASE.OPERATION.DISABLED and same-subject were kept.
   The pre-accept 403 on /students was removed because setup now grants. Its stated re-home, a tenant-less profile refused with 403, is plausible at
   backend/src/auth/roles.guard.spec.ts:~535-545 (ForbiddenException 'No roles assigned'). I did not run that spec. The e2e changes were not executed.
4. Four other removed expect lines (us-05-3 test, setup test) were replaced by stricter toHaveBeenCalledTimes(1) + toHaveBeenCalledWith forms. The
   other test edits (MULTITENANT precondition, FR-005 privacy, FR-011 tokens) only add assertions. The new g52-learner-onboard test pins 408/5xx as unknown with intent reuse.
   That matches useLearnerOnboard.ts:51-53,76.
5. Hygiene (grep over added lines): no `as any`, `as unknown as`, eslint-disable, ts-ignore/expect-error, skip/only/todo, className/style= or Tailwind.
   One narrowing cast `as TransportShape | null` (identity-error-map.ts:97) follows the existing pattern at :125. No apps/portal/.typecheck-baseline or
   .typecheck-diagnostics-baseline change in the range. apps/portal/package.json raises the vite minimum only (^7.3.6 -> ^7.3.8, security fix).

## Commands (last lines)
- `npx vitest run src/tests/pages/IdentityAcceptInvitationPage.setup.test.tsx src/tests/pages/IdentityAcceptInvitationPage.rebind.test.tsx src/pages/us-05-3-accept-invitation-bff.test.tsx` -> `Tests  21 passed (21)`, exit 0
- `npx eslint` on the FR-011 test, the accept page, identity-error-map.ts and useLearnerOnboard.ts -> exit 0, no output

## Mutation proofs (restored by copying the saved file back; git status clean afterwards)
- M1: page line 80 -> `if (!setup) throw error;` (ALREADY_ACCEPTED no longer tolerated). setup+rebind tests: `Tests  3 failed | 11 passed (14)`, exit 1. Restored.
- M2: page line 160 `if (principal.mfaRequired)` -> `if (false)` (accept before the factor). rebind test: `Tests  3 failed | 2 passed (5)`, exit 1. Restored.

## Not checked (15-minute limit)
- Full portal vitest suite, portal tsc / typecheck ratchet run, Playwright e2e (needs the stack), backend roles.guard.spec run.
- Anything outside apps/portal/** and packages/shared/**. scripts/shrink-only-ratchet.mjs changed but only in atomicReplace error handling, no threshold; not reviewed further.
- Clause-id collisions with other branches.
