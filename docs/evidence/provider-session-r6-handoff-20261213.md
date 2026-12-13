# Provider session r6 — uncommitted handoff, not closure

This continuation stopped after HEAD advanced while this session was active.
No commit command was issued by this session. Do not treat the draft below as
finished, linted, typechecked, coverage-admitted, deployed or release-approved.
Resolve checkout ownership before continuing. Existing work was preserved.

## Concurrent branch advance

Initial command:

    git status --short && git branch --show-current && git log -5 --oneline && git diff --stat

Decisive initial line:

    da1a4e4af1 fix(release-authority): a refused passthrough response delivers no staged session cookie

Later command:

    git status --short && git branch --show-current && git log -4 --format='%h %s' && git reflog -3 --format='%h %gs' && git show --stat --oneline HEAD

Decisive lines:

    043a854fd2 test(auth): disprove stale disabled-liveness claim with live logout and MFA mutation proofs
    043a854fd2 commit: test(auth): disprove stale disabled-liveness claim with live logout and MFA mutation proofs

That commit contains the previously untracked SEC-059/064 tests, provider
harness and prior-run evidence. It still describes SEC-061 as an accepted
residual; that description conflicts with the active prompt's later ruling.
Do not silently use it as the current disposition.

## SEC-061 failing-first, pass, mutation, restoration in THIS session

All four invocations used:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env TS_NODE_PROJECT=backend/tsconfig.json node backend/src/auth/sec061-refresh-family.pglite-runner.cjs

Before the fix, exit 1:

    SEC-061 normal_single_refresh=accepted provider_exchanges=1
    AssertionError [ERR_ASSERTION]: Missing expected rejection: consumed provider refresh token must be refused

With the draft fix, exit 0:

    SEC-061 normal_single_refresh=accepted provider_exchanges=1
    SEC-061 consumed_replay=401 bff_family=REVOKED provider_family=gone sibling=LIVE audit=REVOKED plaintext_receipts=0

Mutation: temporarily omit BffRefreshFamilyFence.consume in
BffSessionStore.claimRefresh. Exit 1:

    AssertionError [ERR_ASSERTION]: Missing expected rejection: consumed provider refresh token must be refused

Restore that call, rerun, exit 0:

    SEC-061 consumed_replay=401 bff_family=REVOKED provider_family=gone sibling=LIVE audit=REVOKED plaintext_receipts=0

The draft extends the existing bff_sessions row, adds HMAC receipts and a
consumption counter, and reuses bff_revoke_session's existing security event
writer. Provider-session deletion uses the existing repository pattern from
provider-session-revocation.helper.ts, scoped to the exact user/session. The
BFF runtime additionally supplies the JWT-bound local sign-out transport used
by GoTrueAdminApi.signOut(jwt, 'local'). The executable draft currently proves
PostgreSQL family deletion, not that supplementary runtime sign-out wiring.
Its plaintext_receipts label needs a direct receipt-content assertion before
being cited as receipt-storage evidence; the current test asserts the
revocation event's token-free projection, not receipt contents.

Remaining implementation/verification work includes unit coverage for every
new source statement/function, retained-key rotation, bad acknowledgements and
storage outages, SQL ACL/RLS/replay verification, fixture updates for the new
RPC in existing real-store tests, final lint/typecheck, complete module
base/head coverage comparison, refreshed deployment documentation, and review
of family/cookie cleanup on a refusal raised during claimRefresh. No test
threshold, floor or baseline was changed. No migration was applied to Docker,
Supabase or another external database; the draft migration ran in PGlite.

## SEC-059 / SEC-065 live base probe

Command:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 env BP_PROVIDER_MEMORY_GUARD="$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" node --test --test-concurrency=1 deploy/selfhost/tests/provider-session-logout.test.mjs

Exit 0, decisive lines:

    SEC-059 provider_logout=204 unchanged_unexpired_bearer=401 next_request_ms=4 global_snapshot=401 local_revocations=0
    SEC-065 NOT REPRODUCED short_password_11=422 exact_minimum_12=200 readback=200
    PROVIDER_CLEANUP own_containers=0 own_volumes_removed=true
    ℹ pass 2
    ℹ fail 0

This session created only bp-job-fb-psess-78673; every nested Docker stderr was
retained in the session command output. Up, port, db-port, down, remaining and
volumes all returned exit 0 on their first attempt. No provider-setting source
change was made. The supplied production liveness is already enabled, so no
failing-first reproduction of SEC-059 is claimed.

## SEC-059 / SEC-064 backend mutation and restored pass

Command:

    python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --dir backend exec jest src/auth/web-credentials/provider-edge-liveness.spec.ts src/auth/web-credentials/sec064-provider-assurance.spec.ts --maxWorkers=3 --no-cache

Mutation: disable productionProviderSessionLiveness by changing its environment
condition; independently replace decision.elevated with decision in the purpose
verifier. Expected exit 1:

    Received promise resolved instead of rejected
    Expected: false
    Received: true
    Test Suites: 2 failed, 2 total
    Tests:       15 failed, 15 total

Restore both source edits exactly. Same command, exit 0:

    Test Suites: 2 passed, 2 total
    Tests:       15 passed, 15 total

These are backend assurance checks, not provider same-TOTP-code anti-replay.

## Invalidated coverage attempt — DO NOT CITE AS BASE COVERAGE

A background auth-module coverage run was mistakenly overlapped with source
creation. It failed to resolve the new helper while that helper was being
created. Its output is not a valid base/head comparison:

    Test Suites: 39 failed, 375 passed, 414 total
    Tests:       4436 passed, 4436 total

It finished before the final handoff. A temporary baseline worktree was then
created, revealing the concurrent HEAD advance; it was removed without running
a test in it. No usable base/head coverage comparison was produced here. The
untracked backend/docs reports were already present at session start; do not
mistake them for validated coverage of the SEC-061 draft.
