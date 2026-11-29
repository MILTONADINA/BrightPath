# Independent verification: the recovery-revocation follow-ups (2026-11-28)

Under review, and only these: `28e005fcfa` (R1, shared clock tolerance),
`88e35f6393` (F2, owed provider revoke on the `job_queue` outbox, plus
migration `20261128190000`), `d4d1c69dda` (a password change by the signed-in
user keeps that user's session), and the "Follow-ups" section of
`docs/evidence/recovery-revocation-20261128.md`. The base work was verified
in `docs/evidence/recovery-revocation-verification-20261128.md`, and that work
is not repeated here. The branch's research-grant and cross-tab CSRF commits
were not reviewed.

Verdict: **ACCEPT_WITH_CHANGES**. No production code is wrong. The changes in
this commit are tests only:

- (C1) A test now fails if the owed revoke's delete loses its identity
  predicate. Before this commit, every builder test passed with that predicate
  removed.
- (C2) The controller assertions that the old version pinned and the new
  version had dropped are restored.

Two claims in the builder's record are inaccurate and are corrected below:
the restricted-runtime retry path and the "dev is lint-clean" premise.

Proof added by this commit:

- PGlite case "F2 the drain and a replay end only the recovered identity's
  provider sessions" in `backend/src/auth/web-ceremonies/fr-016-recovery-followups.pglite-runner.cjs`.
- One assertion in `provider-session-revoke-owed.helper.spec.ts`.
- Restored assertions in `users.controller.spec.ts`.
- An order assertion on the keep path in `fr-016-password-change-fenced.spec.ts`.

The verifier also ran probes that are not committed. They used the builder's
PGlite fixture: its setup, with the verifier's cases put in place of the
builder's cases. They were V1 to V8, cited below.

## 1. The kept session (`d4d1c69dda`)

- How the caller's session is identified:
  - The provider session is identified only by `user.sessionId`, which is the
    verified token's `session_id` claim (`supabase.strategy.ts`, `sessionIdFromPayload`).
  - The BFF session is identified only by `bffSessionIdOf(user)`. That is a
    module-private `WeakMap` that `BffSessionAuthenticator.authenticate` fills
    with `current.binding.sessionId` after its second store load
    (`bff-session-authenticator.ts:55`).
  - `BffRequestIntakeGuard` sets that same object as `request.user`, and
    `SupabaseAuthGuard` skips the request when `hasValidatedBffPrincipal`
    holds, so the identity of the object survives to `@CurrentUser()`.
  - The controller reads nothing else (`users.controller.ts:137-138`).
  - `keptSessionOf` keeps only well-formed UUIDs and keeps nothing otherwise
    (`factor-removal-revocation.helper.ts:226-233`).
  - No body field, header or unverified claim can name the kept session.
  - A request that carries both a cookie and a Bearer token is refused by
    `assertUnambiguousCredentials` in `BffIntakeGate`.
- Stolen second session. An attacker can keep only the session they present.
  - While `must_change_password` is set, an attacker who holds a stolen
    session can make the forced change, keep their own session and end the
    owner's sessions.
  - That gives the attacker no new power. The forced change needs no current
    password, so before this commit the same attacker set the password and
    signed in again.
  - The attacker cannot make the change keep a different session (for example
    the owner's).
- Behaviour after the change. The builder's PGlite "P" cases passed in this
  session's runs:
  - The kept bearer session and its refresh are admitted.
  - Every other tracked, untracked, BFF and provider session is refused.
  - Probe V5 adds one case. During a provider outage, another session
    refreshes at the provider after the change and gets a fresh `iat`. It is
    still refused, because the cutoff compares the authentication time that a
    refresh keeps (`amr`), not `iat`.
- Kept marker at the cutoff instant. The marker and the cutoff carry the same
  `ended_at`, and `isSessionRevoked` skips only a cutoff whose instant equals
  the marker's for that `session_id` (`session-tracking.helper.ts:258-265`).
  - Probe V6, boundary in both directions:
    - Another session stamped exactly at the cutoff is refused.
    - Stamped one second earlier, it is refused.
    - Stamped one second later, it is admitted.
    - The kept session, signed in before the cutoff, is admitted.
  - No session other than the kept one can be wrongly kept.
  - Residual risk, probe V7: a logout-all or tenant cutoff that lands in the
    same millisecond as the change cannot be told apart from it, so the kept
    session survives that cutoff. One millisecond later, it is ended.
    - No code path produces equal instants on purpose. A per-change nonce in
      the marker would close this.
    - Not changed here, because it is low severity.
- Mutation finding. Changing the instant check to "kept at any instant" passes
  every PGlite case, the builder's and the verifier's. The reason: every one of
  them records the kept session's tracked row, and a later revoke-all ends that
  row by its exact token.
  - It is killed only by the unit case "a cutoff written at another instant
    still ends the kept session" (`f05-password-change-keeps-caller.spec.ts`).
  - So the instant binding is proved at unit level only, for an untracked kept
    session.
- `users.controller.spec.ts` assertions removed by `d4d1c69dda`:
  - Order (password write before the session end). That order is now inside
    the fence. `fr-016-password-change-fenced.spec.ts` pinned it only for the
    path that keeps nothing. This commit adds it to the keep path: fence <
    write < fence < provider delete.
  - The id-keyed filter is never used. That assertion (`executeTerminateAllOtherSessions`
    not called) had been dropped. This commit restores it in two cases, plus
    "the token-keyed variant is not called".
  - Mutation proof: the controller was changed to call the id-keyed method
    with a body-like row id. Two cases failed, then the file was restored by
    copy and `cmp` showed it identical.

## 2. The forced change after an administrator-issued temporary password

`features/feature-05-auth-ceremonies.md` has no sentence that decides whether
the temporary-password session may survive.

- `:646` (decision 5): "users end other sessions by changing the password or
  recovery". It says "other" and does not mention temporary passwords.
- `:284` names "Forced password change / identity unavailable" only for
  presentation ("explicit reason and next step").
- `:282` says "success then forced re-login" for "Recover / set password". That
  row names the recovery and setup ceremonies, not the forced change.
- Deny-by-default option for the owner: treat the forced change as imposed,
  so all sessions end, the caller's included. That is
  `changePasswordBehindFence` without `keep`, which was the behaviour before
  `d4d1c69dda`, and it means a forced re-login.
- This stays an open question, and the code was not changed.

## 3. The owed revoke (`88e35f6393`)

- Same transaction. Each fence calls `recordProviderRevokeOwed(tx, ...)` with
  its transaction client (`credential-change-fence.helper.ts:41`,
  `factor-removal-revocation.helper.ts:198`).
  - Probe V1, on the real `fenceCredentialChange`. A fault injected later in
    the same fence (trusted devices) rolls the fence back, leaving 0 owed rows
    and no cutoff. A committed fence leaves exactly 1 owed row.
  - Probe V2, on `changePasswordBehindFence`. The first fence fails, the
    password write never runs, and 0 owed rows remain.
- Idempotent and bounded.
  - The delete is `user_id = $1 AND created_at <= cutoff + tolerance AND (keep
    IS NULL OR id <> keep)` (`provider-session-revoke-owed.helper.ts:131-133`).
  - Probe V3, at the instant: a session created exactly at the cutoff is
    ended, and one created one millisecond after it survives. A re-run deletes 0.
  - The builder's case "F2 the drain retry is bounded by the fence ..." covers
    a session that signs in between the fence and the retry. It passed.
- Tenant-safe.
  - One global job (tenant, school and actor are NULL) is written per fence,
    not per tenant. Probe V4 used an identity with profiles in two tenants and
    saw 2 jobs for 2 fences.
  - The delete is identity-wide by the recorded decision
    (`feature-42-web-native-credentials.md:177`, "Kept as built").
  - `settleOwedProviderRevokes` selects by `dedupe_key` prefix
    `provider-session-revoke:<uuid>:`. A UUID has a fixed length, so one
    identity's prefix can never match another's.
  - Probe V4: another identity's provider session and its pending owed job
    are untouched.
  - Mutation finding, now covered (C1). With the `user_id` predicate replaced
    by `$1 IS NOT NULL`, all 16 builder PGlite cases and both unit specs still
    passed, so a cross-identity delete would have shipped green. With this
    commit, the new PGlite case and the new unit assertion both fail under
    that mutation.
- Payload: exactly `{authUserId, cutoffMs, keepSessionId}`, checked in probe V4.
  - There is no credential material.
  - The row does carry identifiers: the auth user id and the kept provider
    session id, in `payload` and `dedupe_key`. The drain needs them to run the
    job.
  - `last_error` holds a class only (`PROVIDER_SESSION_REVOKE_FAILED`, or the
    reaper's `JOB.LEASE.EXPIRED`).
  - Logs and the Sentry context carry queue, job id and attempts only. The
    builder's case asserts that no user, session or refresh value appears in
    any log line.
  - `job_queue` keeps RLS enabled (migration probe).
- Dead letter. After 3 attempts the row is `failed` / `MAX_ATTEMPTS_EXHAUSTED`,
  and `reportPermanentFailure` logs "Job permanently failed:
  queue=provider-session-revoke" and reports it to Sentry. Operations can see
  it.
- The cutoff still holds meanwhile. With the provider session still alive, its
  access token and its refreshed token are refused. This was checked in the
  builder's dead-letter case and in probe V8.

## 4. Restricted runtime

Read and executed (probe V8, `VERCEL=1`).

- `JobDrainService.runJob` calls `refuseUnmodelledExecution` before its `try`
  (`job-drain.service.ts:131`). In a release-restricted runtime there is no
  registry, so every job is refused with `ServiceUnavailableException`.
  - That happens before the profile gate. `RESTRICTED_PROFILE_JOB_QUEUES`
    (email, import) is never reached.
  - The rejection escapes `drain()`, and the claimed job stays leased.
- Correction to the builder's record ("retried only by a replay"):
  - The drain cron runs every minute (`vercel.json`, `* * * * *`), and the
    restricted profile admits it (`RESTRICTED_PROFILE_CRON_OPERATIONS`).
  - Each run claims the owed job and leaves it `processing`.
  - `settleOwedProviderRevokes` takes only `pending` rows. So a replay retries
    the owed revoke only before the first drain tick after the recovery.
  - Probe V8 trace, after a replay during the lease: 1 provider session
    remains.
  - The reaper reclaims the job after each 15-minute lease, adding one attempt
    each time. After 3 it dead-letters the job: probe V8 shows
    `failed/3/JOB.LEASE.EXPIRED/MAX_ATTEMPTS_EXHAUSTED`, which is reported.
- What is protected there: every backend request with an older session is
  refused by the cutoff. That covers a bearer token, a refreshed token and
  BFF.
- What is not protected:
  - The provider session row and its refresh token linger until they expire
    naturally.
  - Supabase surfaces that accept a provider token directly, outside NestJS,
    still honour the minted tokens.
- Admission was not changed (out of lane, owner decision).

## 5. Migration `20261128190000`

- Forward-only. It drops and re-adds `job_queue_queue_check` with exactly one
  new value, and changes no table, grant or policy.
- Real engine (PGlite, on the three real `job_queue` migrations):
  - Before the migration, `provider-session-revoke` is rejected. After it, the
    four existing kinds and `provider-session-revoke` are accepted, and
    `bogus` is rejected.
  - Every other constraint is unchanged. Re-applying the migration is
    idempotent. RLS stays enabled.
- The builder's PGlite runner applies it with the outbox migrations and
  re-applies it after the "not installed" case.
- `check-migration-rls`, `check-migration-review` and
  `check-restore-note-dependencies --check` pass.
- Section [17] alone printed `SECTION [17]: FAIL`. Its only FAIL lines are the
  mandatory real-PostgreSQL finance/school-scope proof, from
  `src/finance/finance-writer-callgraph.postgres.integration.spec.ts`.
  - 2 of its 21 cases failed and 19 passed. The 2 failures are "settles one
    installment ..." and "replays an already-settled installment ...".
  - Both failed with "A commit cannot be executed on an expired transaction.
    The timeout for this transaction was 10000 ms, however 12493 ms (and
    13338 ms) passed".
  - That is Prisma's interactive-transaction timeout under host load, about 15
    jobs on this host.
  - The spec is a finance file. None of the three commits touches it or the
    finance writers.
  - It was not re-run alone here.

## Runs in this session

- `npx tsc --noEmit -p tsconfig.build.json`: exit 0.
- `npx jest src/auth src/identity src/security src/users src/queues --maxWorkers=3`,
  before this commit's changes: 580 suites and 5928 tests passed.
- The commits add no `*.repo-contract.test.ts` file, so the repo-contract
  config has nothing of theirs to run.
- After this commit's changes, these 5 suites (102 tests) pass, and prettier
  and eslint are clean on the changed specs:
  - the follow-ups PGlite spec
  - `provider-session-revoke-owed.helper.spec.ts`
  - `fr-016-password-change-fenced.spec.ts`
  - `users.controller.spec.ts`
  - `f05-password-change-keeps-caller.spec.ts`
- `node scripts/check-tenancy-invariants.mjs`: exit 0.

## 6. R1 (`28e005fcfa`)

`PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS = 0` (`supabase-token-verification.helper.ts:16`)
is the one constant. Its uses:

- The verifier passes it as `clockTolerance` (`:79`). Absent and `0` are the
  same value, because jsonwebtoken reads `options.clockTolerance || 0`
  (`verify.js:180,189,246`).
- The BFF `iat` check (`:103`): `iat > now` became `iat > now + 0`.
- The cutoff (`sessionAuthenticatedAtOrBeforeCutoff`, `session-tracking.helper.ts:130`):
  `authAt <= ended_at` became `authAt <= ended_at + 0`. With tolerance 0 the
  non-finite and negative guard cannot fire.
- The owed revoke's bound (`provider-session-revoke-owed.helper.ts:127`).

No comparison changed direction or strictness, so with 0 the behaviour equals
the previous one.

## 7. Mutation proofs (restored by copy, `cmp` identical)

- Builder's 1: the cutoff ignores the kept marker. 4 "P" cases fail ("This
  session has been signed out"), and so do probes V5, V6 and V7.
- Builder's 2: the owed delete is unbounded. "F2 a replay ..." and "F2 the
  drain retry is bounded ..." fail, and so does probe V3.
- Verifier's 1: the owed delete is not scoped to its identity. Before C1 no
  builder test failed. After C1, the new PGlite case fails ("the drain spares
  another identity") and the unit spec fails. Probe V4 fails too.
- Verifier's 2: the kept marker is honoured at any instant. All PGlite cases
  pass, and only the unit case fails (see section 1).
- C2: the controller uses the id-keyed filter. 2 controller cases fail.

## 8. Lint

`npx eslint --max-warnings=0` on the three commits' TypeScript files reports
one error: `job-drain.service.ts` `@typescript-eslint/unbound-method` on the
untouched `refuseUnmodelledExecution(JobDrainService.prototype.runJob, ...)`
line. The same error is reported on `origin/dev`'s copy of that file (line 130),
so it predates these commits. The premise that dev is lint-clean is false for
this file. Prettier passes.

## Recovery package (for a cherry-pick integration onto `origin/dev`)

Simulated with `git merge-tree` onto `origin/dev` (`40d739f0a0`), in this
order. It applies with no conflict, and the result differs from the branch
head only in the unrelated research, CSRF and GDPR-record files.

1. Base:
   - `643ac7461f`
   - `0bdb11917c`, ONLY its hunk to
     `backend/src/auth/web-ceremonies/fr-016-recovery-revokes-every-session-store.spec.ts`.
     Its research-grant spec and GDPR-record hunks belong to the unrelated
     work and conflict without it. Without this hunk, `46c378f313` conflicts.
   - `46c378f313`
   - `4a1791918e`
   - `46b077ce3d`
   - `e9682f4d4f`
   - `4869c4f68c`
   - `144f3579a5`
   - `3d2ca2b241`
2. First verification fix: `ded3916319`.
3. Follow-ups: `28e005fcfa`, `88e35f6393`, `d4d1c69dda`.
4. This verification: the commit that adds this file.

Files of the package:

- `backend/src/auth/bff-session-authenticator.ts`
- `backend/src/auth/credential-change-fence.helper.ts`
- `backend/src/auth/f05-password-change-keeps-caller.spec.ts`
- `backend/src/auth/fr-016-cutoff-clock-tolerance.spec.ts`
- `backend/src/auth/fr-016-session-authentication-time.spec.ts`
- `backend/src/auth/provider-session-revocation.helper.ts`
- `backend/src/auth/provider-session-revoke-owed.helper.spec.ts`
- `backend/src/auth/provider-session-revoke-owed.helper.ts`
- `backend/src/auth/request-authorization-snapshot.helper.cov.spec.ts`
- `backend/src/auth/request-authorization-snapshot.helper.ts`
- `backend/src/auth/session-tracking.helper.ts`
- `backend/src/auth/supabase-token-verification.helper.ts`
- `backend/src/auth/supabase.strategy.ts`
- `backend/src/auth/web-ceremonies/bp-identity-recovery-001-no-mfa-bypass.spec.ts`
- `backend/src/auth/web-ceremonies/ceremony-signals.helper.ts`
- `backend/src/auth/web-ceremonies/fr-014-biometric-no-elevation-opaque-recovery.spec.ts`
- `backend/src/auth/web-ceremonies/fr-016-recovery-followups.pglite-runner.cjs`
- `backend/src/auth/web-ceremonies/fr-016-recovery-followups.pglite.spec.ts`
- `backend/src/auth/web-ceremonies/fr-016-recovery-revocation-verify.pglite-runner.cjs`
- `backend/src/auth/web-ceremonies/fr-016-recovery-revocation-verify.pglite.spec.ts`
- `backend/src/auth/web-ceremonies/fr-016-recovery-revocation.pglite-runner.cjs`
- `backend/src/auth/web-ceremonies/fr-016-recovery-revocation.pglite.spec.ts`
- `backend/src/auth/web-ceremonies/fr-016-recovery-revokes-every-session-store.spec.ts`
- `backend/src/auth/web-ceremonies/gotrue-ceremony-provider.spec.ts`
- `backend/src/auth/web-ceremonies/recovery-ceremony.helper.ts`
- `backend/src/auth/web-ceremonies/web-ceremonies.runtime.cov.spec.ts`
- `backend/src/auth/web-ceremonies/web-ceremonies.runtime.ts`
- `backend/src/auth/web-credentials/bearer-pre-scope-revocation.helper.ts`
- `backend/src/auth/web-credentials/bff-revocation.helper.ts`
- `backend/src/auth/web-credentials/session-elevation.store.ts`
- `backend/src/queues/job-drain-provider-session-revoke.spec.ts`
- `backend/src/queues/job-drain.service.ts`
- `backend/src/queues/job-operation-policy.ts`
- `backend/src/queues/pg-queue.service.spec.ts`
- `backend/src/queues/queue.constants.ts`
- `backend/src/queues/queue.service.spec.ts`
- `backend/src/security/factor-removal-revocation.helper.ts`
- `backend/src/security/fr-016-password-change-fenced.spec.ts`
- `backend/src/users/users-assurance.spec-helper.ts`
- `backend/src/users/users-password-change.helper.ts`
- `backend/src/users/users.controller.spec.ts`
- `backend/src/users/users.controller.ts`
- `backend/src/users/users.service.cov.spec.ts`
- `backend/src/users/users.service.ts`
- `docs/evidence/recovery-revocation-20261128.md`
- `docs/evidence/recovery-revocation-verification-20261128.md`
- `docs/evidence/recovery-revocation-followups-verification-20261128.md`
- `supabase/migrations/20261128190000_job_queue_provider_session_revoke.sql`
