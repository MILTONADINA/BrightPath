# Recovery revocation: every other session ends, provider sessions included (2026-11-28)

Follows section 4 of `live-defects-from-old-reviews-20261128.md` and the
verifier's findings on fix 4. Lanes: `backend/**`, `docs/**`. No controller or
DTO changed, so `backend/openapi.json` needs no regeneration.

## What the specs require

- `features/feature-42-web-native-credentials.md:110` (FR-016): "Password
  reset or change, account or tenant suspension, role removal and recovery
  MUST revoke or fence the applicable provider and BFF sessions at the
  configured scope without deleting unrelated principal history".
- `features/feature-42-web-native-credentials.md:689` (AC
  BP-BLUEPRINT-0124-R01-AC-001): "subsequent protected actions on web and
  native observe the configured revocation scope".
- `features/feature-05-auth-ceremonies.md:187`: "the winner gets one coherent
  session rotation and all other sessions end".
- `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md:525` (F10):
  "native logout sets the cutoff and calls provider revoke; a token minted by
  refresh after the cutoff is rejected".

## 1. Provider sessions end, and a refreshed older session is fenced

Wrong: the identity-wide cutoff compared the token's `iat`. A native session
the backend never recorded could refresh at the provider after the cutoff and
get a token with a newer `iat`, which the cutoff accepted.

Fence: a cutoff now compares the session's authentication time,
`sessionAuthenticatedAtSeconds` in `backend/src/auth/session-tracking.helper.ts`.
That is the minimum of `iat` and every `amr[].timestamp`. A refresh issues a
new `iat` but keeps the session's `amr` timestamps. The value is used by the
pre-scope gate (`bearer-pre-scope-revocation.helper.ts`), by the strategy
principal (`supabase.strategy.ts`) and by both snapshot-principal paths
(`request-authorization-snapshot.helper.ts`; `SnapshotPrincipal.iat` carries
it, so the triaged `profiles.findUnique` stays at line 209).

Provider revoke: `endAllProviderSessions`
(`backend/src/auth/provider-session-revocation.helper.ts`) runs
`DELETE FROM auth.sessions WHERE user_id = $1`. The native logout adapter
(`NativeOnlineProviderRevoker`, `POST /auth/v1/logout?scope=local`) cannot be
reused here, for two reasons:

- It needs the session's own access token.
- GoTrue's logout is JWT-bound: auth-js `GoTrueAdminApi.js:67`,
  `async signOut(jwt, scope = ...)`. The admin API has no route that signs out
  another identity, and BrightPath holds no native token.

Deleting `auth.sessions` is what GoTrue's global logout does, and the GDPR
erasure path already does it (`gdpr-identity-erasure.helper.ts:106`). The
refresh tokens go with the sessions through `ON DELETE CASCADE`. That cascade
comes from GoTrue's schema. The PGlite fixture reproduces it, but it was not
checked against a live GoTrue in this session.

If the provider revoke fails, recovery still completes. It emits
`ceremony provider revocation pending` / `PROVIDER_REVOCATION_FAILED`, and the
authentication-time fence keeps refusing the older sessions.

Behaviour change to review: every `revokeAllUserSessions` cutoff now refuses
refreshed tokens of older sessions. That covers sign-out-everywhere, lockout,
offboarding, role removal, factor removal and password change. Before this
change, a refresh brought any of those sessions back.

## 2. Fence first

`RecoveryCeremony.complete` now runs these steps in order:

1. claim
2. fence: BFF `revokeAll`, then `fenceCredentialChange`
3. `setPassword`
4. fence again
5. consume the link
6. provider revoke

If the first fence fails, the claim fails. The password is never written and
the link is not consumed.

Why this order cannot lock a user out permanently:

- The fence only ends sessions. It does not change the credential, disable the
  account, ban the identity or consume the link.
- If the password write then fails, the account keeps its old password. The
  link stays claimable by the same intent: `CeremonyLinkStore.claim` accepts
  the same `claim_intent_id`, up to 3 attempts. A new link can also be issued.
- So the user can retry, or sign in with the old password. Both paths are
  proved below.

The second fence ends any session opened with the old password between the
first fence and the write.

## 3. Trusted devices (deny by default)

No document defines what recovery does to `trusted_devices`. The command
`grep -c -i "trusted_devices\|trusted device\|remembered device"` returns 0
for `SECURITY_SPEC.md`, `feature-05` and `feature-42`. The closest sentences:

- `feature-42-web-native-credentials.md:109` (FR-015): "Revocation of one or
  all selected sessions and device registrations MUST be a durable backend
  transition".
- `feature-05-auth-ceremonies.md:106` (FR-004): "replay, downgrade, factor
  loss, clock/device change, ... MUST revoke elevation predictably".

Choice: the fence deletes the identity's trusted devices in the same
transaction as the cutoff (`backend/src/auth/credential-change-fence.helper.ts`).
A device trusted to skip the second factor must not keep doing so after the
credential it was trusted with has been recovered. This is a deny-by-default
decision, not a documented requirement.

## 4. The recovering user's new session survives

The link is consumed only after both fences have committed. A `REPLAYED` claim
(lost response) therefore reconciles without revoking anything. Revoking again
would end the session the user opened with the new password. An overlapping
same-intent call that loses the completion also returns before the provider
revoke.

The verifier's unit case "a replay ... re-runs the bearer cutoff" now asserts
the opposite, and the reason is written in the test.

## 5. Sweep of the other FR-016 triggers (INV-VERIFY-013)

| Trigger | Provider sessions | BFF sessions | Evidence / change |
|---|---|---|---|
| Password change | Fixed: ended (`endAllProviderSessions`) and fenced on authentication time | Fixed: revoked before and after the write | `users.service.ts:184` calls `changePasswordBehindFence` (`security/factor-removal-revocation.helper.ts`). It wrote the password first before this change. |
| Account suspension | Fenced by status on every request (`supabase.strategy.ts:208`); provider ban after commit on deprovision (`users-deprovision.helper.ts:265`) | Revoked on deprovision (`users-deprovision.helper.ts:254` → `revokeBffSessionsForScope`) | The suspension edge itself is disabled: `identity-account-status.rules.ts:23-25` `ALLOWED_STATUS_EDGES = Object.freeze([])`; `identity-account.service.ts:142` "Unreachable while ALLOWED_STATUS_EDGES is empty". No change. |
| Tenant suspension | Fenced: lifecycle state on every request (`supabase.strategy.ts:144`, `:223`; LifecycleBoundaryGuard) | Fenced: BFF tokens pass the same strategy | `fr-016-password-change-role-removal-revokes.spec.ts:106` "FR-016 \"revoke or fence\" is met by that fence". No change. |
| Role removal | Fenced by the tenant cutoff, now compared on authentication time | Revoked in the tenant (`session-elevation.store.ts:159` → `revokeTenantBffSessionsInTransaction`) | Callers: `principal-hod-assignment.helper.ts:121`, `principal-transfer-role.helper.ts:81`, `role-context-delete.helper.ts:40`, `user-role-set-replacement.helper.ts:137`. Provider sessions are not ended because the identity keeps its other tenants. No change. |

Left as is, recorded: the feature-05 recovery path
`auth-ceremonies/recovery-completion.service.ts` has the same flaw. It sets
the password first (`:132`), then runs `bff_revoke_all` (`:159`), then the
provider revoke (`:170`), and has no bearer cutoff. It cannot run in this
build: `auth-ceremonies.module.ts:58` binds `UnavailableIdentityProvider`, so
`setPassword` always answers `unavailable`. It must go through
`fenceCredentialChange` before any adapter is bound.

## Proof

Real PGlite runs in a child process (`fr-016-recovery-revocation.pglite-runner.cjs`,
driven by `fr-016-recovery-revocation.pglite.spec.ts`). It uses:

- the production runtime wiring and the real `CeremonyLinkStore`, with the
  real link table from the migration;
- the real BFF store on `20260906020000_durable_bff_sessions.sql`;
- real `revokeAllUserSessions`, the pre-scope gate and `recordUserSession`.

GoTrue is faked only at its HTTP edge (the `GoTrueCeremonyProvider` transport)
and by its own session tables. Cases:

- every pre-recovery session (recorded bearer, unrecorded native, BFF) is
  refused, and the native refresh is refused;
- a failed provider revoke still leaves the fence holding: the refreshed
  token has `iat` after the cutoff and is refused;
- a refresh in flight during recovery (native and BFF) ends refused;
- the new session works, and survives a replay of the completed recovery;
- a fence failure before the password change leaves `auth.users` unchanged,
  `setPassword` is never called, and the same intent then completes;
- a password-write failure leaves no session, the old password still signs
  in, and the user retries;
- a session opened with the old password during the change ends;
- trusted devices are cleared.

Mutation proofs, each restored with `git show HEAD:path > path`:

- Provider revoke and authentication-time fence both removed: "every
  pre-recovery session ..." fails with "native refresh refused at the
  provider".
- Fence alone removed: "a provider revoke that fails still leaves the fence
  holding" fails with "refreshed token of the older session refused".
- First fence removed (order swapped back): "a revocation failure before the
  password change leaves the old password unchanged" fails with "the provider
  password write never ran".
- Replay revokes again: "the session the recovered user opens survives a
  replay ..." fails with "This session has been signed out."

Assertions changed because they pinned the old, wrong behaviour:

- `fr-016-recovery-revokes-every-session-store.spec.ts`: bearer cutoff called
  1 → 2 times; the replay case inverted.
- `bp-identity-recovery-001-no-mfa-bypass.spec.ts`: `revokeAll` 1 → 2 times.
- `web-ceremonies.runtime.cov.spec.ts`: three cases now expect the fence
  before the write.
- `users.service.cov.spec.ts`: asserts the fenced helper.

## Residual risk

- An access token issued before recovery still reaches Supabase APIs directly
  under RLS until it expires. The NestJS cutoff does not stop that; see
  ADR-012 T10.
- The fence relies on GoTrue keeping `amr` timestamps across a refresh. The
  fixture models this. It was not observed against a live GoTrue here.
- Second resolution: `iat`/`amr` are whole seconds and the cutoff is in
  milliseconds, so a session that authenticates in the same second as the
  cutoff is refused. This was already true of `iat`.
- Open question: the `users.controller.ts:136` comment says to keep "the CALLER'S
  OWN session alive" after a forced password change. Since
  `endAssuranceAfterPasswordChange`, the identity-wide fence has ended the
  caller's session too, and this change keeps that. FR-016 has no exception
  for the caller.

## Follow-ups (CTO decisions on the verification's open items)

Inputs: `docs/evidence/recovery-revocation-verification-20261128.md`
(ACCEPT_WITH_CHANGES). Behaviour proof on the real engine:
`backend/src/auth/web-ceremonies/fr-016-recovery-followups.pglite-runner.cjs`,
driven by `fr-016-recovery-followups.pglite.spec.ts`.

### R1: the cutoff tolerates the provider clock exactly as the verifier does

- Spec: `features/feature-42-web-native-credentials.md:109` (FR-015):
  "Revocation and expiry MUST apply exactly at the configured idle, absolute
  and access boundary and skew".
- Configured leeway: none. `verifySupabaseToken` passed no `clockTolerance`
  to `jsonwebtoken.verify` (HEAD had no occurrence of it), and jsonwebtoken
  reads an absent tolerance as zero (`verify.js:189`:
  `if (clockTimestamp >= payload.exp + (options.clockTolerance || 0))`). The
  BFF intake refuses any `iat` in the future. So the tolerance is zero.
- Change: `PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS = 0`
  (`backend/src/auth/supabase-token-verification.helper.ts`) is now passed to
  the verifier explicitly, used by the BFF `iat` check, and is the default of
  `sessionAuthenticatedAtOrBeforeCutoff` (`session-tracking.helper.ts`), which
  `isSessionRevoked` uses: a session is refused when it signed in at or before
  `cutoff + tolerance`. The two cannot drift apart without a test failing.
- With zero tolerance no admission outcome changes. R1 stays as the verifier
  recorded it: with the provider clock ahead, an old-password session that
  signs in inside the skew just before the fence keeps its access token until
  it expires; its refresh is dead because its provider session is deleted.
- Fail-closed direction, for any non-zero tolerance configured later: a
  session that signs in after the recovery but inside the tolerance is
  refused once, and the user signs in again.
- Tests: `fr-016-cutoff-clock-tolerance.spec.ts` (boundary with tolerances 0,
  1, 3 and 30 s in both clock directions, an unusable tolerance fails closed,
  the verifier applies the same tolerance); PGlite cases "R1 provider ahead /
  behind by 3 s: a session stamped exactly at the cutoff is refused" and
  "... one second after the cutoff is admitted".
- Mutation proofs (restored by copy, `cmp` identical):
  - `<=` made `<`: 7 tests fail, among them the PGlite case "R1 provider ahead
    by 3 s: a session stamped exactly at the cutoff is refused".
  - The tolerance term dropped: the three non-zero tolerance cases fail.
  - The verifier given a 30 s leeway alone: "an access token expired one
    second beyond the tolerance is refused" fails.

### F2: a failed or lost provider revoke is owed and reconciled

- Spec: `features/feature-42-web-native-credentials.md:109` (FR-015): faults
  during revocation "MUST leave one current chain or an explicit terminal or
  unavailable state with generic reauthentication and ambiguous provider
  logout reconciled".
- Mechanism reused, not invented: the transactional outbox
  `enqueueInTransaction` (`backend/src/queues/job-outbox.helper.ts`, FR-001)
  and the drain's per-operation retry contract
  (`backend/src/queues/job-operation-policy.ts`, FR-005). The new operation
  `provider-session-revoke` declares 3 attempts (job_queue's default ceiling),
  `rerun_idempotent`, no provider class.
- Migration: `supabase/migrations/20261129120200_job_queue_provider_session_revoke.sql`
  only widens the closed queue CHECK of `20260529000000_job_queue.sql:36`
  (`CHECK (queue IN ('email', 'report', 'sms', 'import'))`). No table, grant
  or policy changes; the owed job is a global system job (no tenant, school
  or actor), the class the job gate admits for global jobs.
- What changed (`backend/src/auth/provider-session-revoke-owed.helper.ts`):
  - (a) Each fence transaction (recovery `fenceCredentialChange`; password
    change `changePasswordBehindFence`) records the owed revoke with the
    fence's cutoff instant. The provider delete stays outside the fence.
  - Where the outbox is not migrated (production's applied schema is "the
    Supabase migrations applied to production through 20260726140338",
    `backend/prisma/applied-ddl.sql:4`), the record is probed like the BFF
    routines and answers NOT_INSTALLED with a warning; the fence still
    commits, so recovery is never blocked and the cutoff still holds.
  - The immediate provider revoke still runs after the link is consumed; on
    success it settles the owed jobs at once.
  - (b) A pending owed job is run by `JobDrainService` (bounded delete). On
    failure it retries with backoff; after 3 attempts it is dead-lettered
    (`MAX_ATTEMPTS_EXHAUSTED`) and reported by `reportPermanentFailure`. The
    job's error is the class `PROVIDER_SESSION_REVOKE_FAILED`; logs and the
    Sentry context carry queue, job id and attempts, never the identity, a
    session id or a token (asserted on the captured logs).
  - (c) A replay of the completed recovery (`REPLAYED`) now retries the owed
    jobs, and still fences nothing and writes no password.
  - The retried delete is bounded: `created_at <= cutoff + tolerance`. A
    session opened after the recovery is never ended by a retry.
- Finding, not changed (release profile decision): in a release-restricted
  runtime the drain runs no job. `refuseUnmodelledExecution` refuses every
  worker ("Existing workers without a principal/registry stay disabled",
  `backend/src/release-authority/release-authority-execution-boundary.helper.ts:52`),
  and profile list A admits only `QUEUE_NAMES.EMAIL` and `QUEUE_NAMES.IMPORT`
  (`backend/src/queues/job-gate.helper.ts:31-34`). There the owed revoke is
  retried only by a replay, then dead-lettered by the drain's failure path.
  Admitting the queue to the profile is outside this lane.
- Tests (PGlite, real drain on the real job_queue migrations): "F2 a failed
  provider revoke is owed by the fence and the drain retries it once the
  provider recovers", "F2 the drain dead-letters an owed revoke after its
  bounded attempts and logs no identifier", "F2 a replay of the completed
  recovery retries the owed revoke and ends no session opened after it",
  "F2 the drain retry is bounded by the fence ...", "F2 a successful provider
  revoke settles the owed record at once", "F2 without the queue migration
  the fence still commits and the cutoff holds". Unit:
  `provider-session-revoke-owed.helper.spec.ts` (100% of the helper),
  `queues/job-drain-provider-session-revoke.spec.ts`.
- Mutation proofs (restored by copy, `cmp` identical):
  - The fence records no owed revoke: 6 of 11 PGlite cases fail, among them
    "F2 a failed provider revoke is owed by the fence ..." with "each fence
    records the owed revoke".
  - The owed delete unbounded: "F2 a replay ..." and "F2 the drain retry is
    bounded ..." fail (the session opened after the recovery is deleted).
  - The replay does not reconcile: "F2 a replay ..." fails.
- Assertions changed because they pinned the old scope:
  - `fr-016-recovery-revocation-verify` case renamed to "without the outbox
    installed, a provider revoke lost at completion is not retried ...". Its
    fixture has no `job_queue`, so its assertion still holds there; the
    reconciled behaviour is proved in the follow-up runner. Both older
    runners now silence non-error logs so stdout stays the JSON verdict.
  - `pg-queue.service.spec.ts`, `queue.service.spec.ts`: the queue status
    snapshot lists five catalogued queues, not four.
  - `fr-016-password-change-fenced.spec.ts`: the fence also writes the owed
    job (new assertion).
  - Recovery unit specs: the replay case also asserts the owed revokes are
    retried and nothing else runs.

### Password change by the signed-in user keeps the session that made it

- Spec, read in full (`features/feature-05-auth-ceremonies.md:646`, decision
  row 5): "LB-06-F11: scope `BP-SESSION-REVOKE-001` to the current session
  and all sessions of one named principal; no per-session list in release 1.
  | No session-list operation is specified; users end other sessions by
  changing the password or recovery." It does not say otherwise, so the CTO
  decision is implemented. `BLUEPRINT.md:1288` ("Successful password change
  or recovery atomically applies the approved session rotation/revocation
  policy across portal and native sessions") defers to that approved policy.
- The only password change in the backend is the forced change the signed-in
  user makes (`POST users/me/password-changed`, `rotateForcedPassword`). No
  backend path lets an administrator write another identity's password, so
  the "forced change imposed by an administrator ends all of the target's
  sessions" rule has no call site; `changePasswordBehindFence` without `keep`
  is that behaviour (all sessions end) and is what any such path must call.
  Open question: whether the forced change after an administrator-issued
  temporary password counts as "imposed by an administrator" (then it must
  end the caller too). Implemented here as a change by the signed-in user.
- What changed:
  - `users.controller.ts` passes the caller's session: the verified token's
    `session_id` claim and, for a BFF request, the BFF session the intake
    loaded (`bffSessionIdOf`, `bff-session-authenticator.ts`). Never a body
    field. Without a `session_id`, nothing is kept and every session ends.
    The after-the-fact `terminateOtherSessionsPreservingCaller` call is gone:
    the fence now does it.
  - `changePasswordBehindFence(..., keep)` keeps only well-formed ids
    (otherwise nothing is kept).
  - `revokeAllUserSessions(..., { keep })` ends every other tracked row,
    writes the cutoff and a kept marker
    (`__brightpath_revoke_all__:kept:<session_id>`) at the same instant.
    `isSessionRevoked` lets that one session through exactly the cutoffs of
    that instant. A later cutoff (recovery, logout-all, another change) ends
    it.
  - BFF: every other BFF session of the principal is revoked per session
    (`revokeOtherBffSessionsInTransaction`); the caller's BFF session is
    kept, so no epoch bump. A login still in flight cannot survive: its
    provider token is older than the cutoff.
  - Provider: `endAllProviderSessions(..., keepSessionId)` and the owed
    revoke both spare only the kept provider session.
  - Recovery keeps nothing: nobody is signed in during recovery.
- Tests (PGlite): "P a password change by a bearer caller ends every other
  session and keeps the caller", "P a password change by a BFF caller keeps
  that BFF session and ends the others", "P without a proven caller session
  every session ends, the caller included", "P a later recovery ends the
  session a password change kept", "P an owed revoke from a password change
  never ends the kept session". Unit: `f05-password-change-keeps-caller.spec.ts`
  and new cases in `fr-016-password-change-fenced.spec.ts`.
- Mutation proofs (restored by copy, `cmp` identical):
  - The cutoff ignores the kept marker: 4 "P" cases fail with "This session
    has been signed out. Please sign in again."
  - The provider delete ignores the kept session: the bearer case fails with
    "invalid_grant: refresh token not found" and the BFF case fails.
  - The BFF revocation ignores the kept BFF session: "P a password change by
    a BFF caller ..." fails with "BFF session is unavailable".
- Assertions changed because they pinned the old mechanism:
  - `users.controller.spec.ts`: four cases asserted the separate
    `executeTerminateAllOtherSessionsByToken` / `terminateAllSessions` calls
    after the change. They now assert the kept session passed to the fence:
    the claim only, never a body row id; nothing when there is no claim.
  - `users.service.cov.spec.ts`: the fence receives `keep`.

### Kept as built, recorded

- Identity-wide revocation on recovery and password change. Sentence:
  `features/feature-42-web-native-credentials.md:177`: "Revocation scope |
  Applicable, not blanket all-tenant (BP-CAND-0124): password change revokes
  the principal's sessions per configured scope; tenant suspension revokes
  that tenant's sessions; native provider-session tracking is not altered by
  BFF logout." No configuration defines a narrower scope for a credential,
  and a password is one identity credential across every tenant, so the
  scope stays identity-wide (fail closed).
- A same-intent replay with a different password answers success and writes
  nothing. Refusing it would need a password fingerprint on the link row,
  which conflicts with AC `BP-BLUEPRINT-0143-R02-AC-001`
  (`features/feature-05-auth-ceremonies.md:102`): "Authenticate/recover
  through provider and BFF mediation; inspect application writes so
  password/hash/reset-token material cannot enter public.users or
  diagnostics." (R01 at `:94` says the same for sign-in.)
- F3, carried to the native work: the Flutter app starts a GoTrue-direct
  recovery (`apps/flutter/lib/core/auth/auth_actions.dart:79`,
  `resetPasswordForEmail`) that never reaches the NestJS fence. Out of lane;
  a release blocker for any native profile.
