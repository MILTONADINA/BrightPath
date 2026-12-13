# SEC-061 settings-only parent-reuse reproduction — owner decision required

Superseded disposition notice (r7, 2026-12-13): preserve this provider-only
reproduction as background. The later CTO 01:13/01:40/01:55 instructions
authorize durable backend refresh-consumption fencing and supersede the stop
and blanket accepted-residual statements below for NestJS-mediated refresh.
See `provider-session-r7-20261213.md` and the DEPLOYMENT-PHASE section of
`docs/ops/PROVIDER_AUTH_SETTINGS.md`. This notice claims no new live run.

Continuation disposition: SEC-061-RESIDUAL, ACCEPTED RESIDUAL for launch under
the CTO's 2026-12-13 01:10 CST ruling. Do no more SEC-061 work. Compensating
controls: portal BFF holds provider tokens server-side (ADR-005); native uses
platform secure storage. The historical report below is preserved, including
its then-current stop/owed statements; it is not a new run in this continuation.
The inherited failed reproduction source is archived as non-executable evidence
in `sec061-parent-reuse-20261213.test-source.txt`, with all assertions preserved.
Only passing executable regressions are added. Current SEC-059/064 evidence is
in `provider-session-backend-20261213.md`.

Status: STOPPED at the CTO's 2026-12-13 00:35 CST decision boundary. No GoTrue patch, image replacement, hosted setting change, or SEC-061 fix is proposed. The required settings-only alternative did not refuse the rotated-out immediate parent. SEC-059 and SEC-064 backend proofs were not run before this stop; they remain owed. SEC-065 was NOT REPRODUCED in this attempt; no password-policy code change was made.

## Source and scope

Command: `git status --short && git branch --show-current && git log -6 --oneline`

Relevant verbatim output:

    ?? deploy/selfhost/tests/provider-session-policy.test.mjs
    ?? deploy/selfhost/tests/provider-session-stack.mjs
    feature/fb-provider-session-20261212
    da1a4e4af1 fix(release-authority): a refused passthrough response delivers no staged session cookie

The two untracked test files were inherited from the prior run and were read without modification. The failing SEC-061 regression is not committed. The harness projects only the repository's db/auth compose services into an isolated project, uses synthetic principals, and does not apply application migrations. The provider image remains the repository's pinned O10 image. No staging A/B container was targeted.

Stand-in settings read from deploy/selfhost/docker-compose.yml (already present on the base):

    GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED: "true"
    GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL: 0
    GOTRUE_SECURITY_REFRESH_TOKEN_ALLOW_REUSE: "false"
    GOTRUE_PASSWORD_MIN_LENGTH: 12

These settings are projected into the isolated provider by provider-session-stack.mjs; JWT signing in that disposable harness uses a synthetic HMAC fixture rather than the backend verifier. No credential values or provider response bodies are recorded here.

## Preparation commands and result lines

Command: `pnpm install --frozen-lockfile --prefer-offline`

    Lockfile is up to date, resolution step is skipped
    Already up to date
    Done in 2m 49.8s

Command: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600`

    OK level=1 swap_rate=0p/s available=58.4GB swap_used=0.7GB

## Live reproduction

Command: `nice -n 10 node --test deploy/selfhost/tests/provider-session-policy.test.mjs`

Exit code: 1 (expected regression failure; this is not a passing SEC-061 proof).

Decisive verbatim output:

    PROVIDER_READY pinned=O10 isolated=true
    SEC-065 provider short_password=422 exact_minimum_12=200 readback=200
    ✔ SEC-065 provider refuses an eleven-character password; twelve matches backend minimum (346.353959ms)
    SEC-061 replay_after=12s status=200 elapsed_ms=12056
    SEC-061 replay_after=65s status=200 elapsed_ms=65044
    PROVIDER_CLEANUP own_containers=0 own_volumes_removed=true
    ✖ SEC-061 rotated-out immediate parent is refused at both 12 s and 65 s (65237.18975ms)
    ℹ tests 2
    ℹ suites 0
    ℹ pass 1
    ℹ fail 1
    ℹ cancelled 0
    ℹ skipped 0
    ℹ todo 0
    ℹ duration_ms 78520.272791
    AssertionError [ERR_ASSERTION]: rotated-out immediate parent must fail after 12s
    200 !== 400

The test creates independent synthetic session families for the two delays, proves the initial refresh succeeds and changes the refresh token, then replays each original parent. Both replay calls completed with HTTP 200. Assertions run after both delays, so the 12-second failure did not prevent the 65-second observation. This evidence does not establish why the provider accepts the parent or whether any other replay shape is accepted.

SEC-065 exercises authenticated password update, not just closed signup: the short update is refused as weak_password, the exact twelve-character update succeeds, and admin readback confirms the updated principal. The reported policy finding did not reproduce against this base stand-in. No fix or mutation proof is claimed for SEC-065.

## Complete Docker stderr retained from the live command

All nested Docker commands are invoked with nice -n 10. No Docker command failed; no retry was triggered. The down command returned exit 0 but emitted the engine jobs-extension warning below. Cleanup additionally queried this exact project's remaining containers.

    PROVIDER_DOCKER up attempt=1 exit=0
    PROVIDER_DOCKER_STDERR up: Volume bp-job-fb-psess-84437_db-config Creating
     Network bp-job-fb-psess-84437_data Creating
     Network bp-job-fb-psess-84437_app Creating
     Volume bp-job-fb-psess-84437_proof-data Creating
     Volume bp-job-fb-psess-84437_db-config Created
     Volume bp-job-fb-psess-84437_proof-data Created
     Network bp-job-fb-psess-84437_app Created
     Network bp-job-fb-psess-84437_data Created
     Container bp-job-fb-psess-84437-db-1 Creating
     Container bp-job-fb-psess-84437-db-1 Created
     Container bp-job-fb-psess-84437-auth-1 Creating
     Container bp-job-fb-psess-84437-auth-1 Created
     Container bp-job-fb-psess-84437-db-1 Starting
     Container bp-job-fb-psess-84437-db-1 Started
     Container bp-job-fb-psess-84437-db-1 Waiting
     Container bp-job-fb-psess-84437-db-1 Healthy
     Container bp-job-fb-psess-84437-auth-1 Starting
     Container bp-job-fb-psess-84437-auth-1 Started
     Container bp-job-fb-psess-84437-auth-1 Waiting
     Container bp-job-fb-psess-84437-db-1 Waiting
     Container bp-job-fb-psess-84437-db-1 Healthy
     Container bp-job-fb-psess-84437-auth-1 Healthy
    PROVIDER_DOCKER port attempt=1 exit=0
    PROVIDER_DOCKER_STDERR port: (empty)
    PROVIDER_DOCKER down attempt=1 exit=0
    PROVIDER_DOCKER_STDERR down: time="2026-12-13T00:38:19-06:00" level=warning msg="jobs of project \"bp-job-fb-psess-84437\" not removed: the engine's jobs extension is enabled but not ready: write unix ->/Users/milto/.docker/run/docker.sock: write: broken pipe"
     Container bp-job-fb-psess-84437-auth-1 Stopping
     Container bp-job-fb-psess-84437-auth-1 Stopped
     Container bp-job-fb-psess-84437-auth-1 Removing
     Container bp-job-fb-psess-84437-auth-1 Removed
     Container bp-job-fb-psess-84437-db-1 Stopping
     Container bp-job-fb-psess-84437-db-1 Stopped
     Container bp-job-fb-psess-84437-db-1 Removing
     Container bp-job-fb-psess-84437-db-1 Removed
     Network bp-job-fb-psess-84437_data Removing
     Network bp-job-fb-psess-84437_app Removing
     Volume bp-job-fb-psess-84437_db-config Removing
     Volume bp-job-fb-psess-84437_proof-data Removing
     Volume bp-job-fb-psess-84437_db-config Removed
     Volume bp-job-fb-psess-84437_proof-data Removed
     Network bp-job-fb-psess-84437_data Removed
     Network bp-job-fb-psess-84437_app Removed
    PROVIDER_DOCKER remaining attempt=1 exit=0
    PROVIDER_DOCKER_STDERR remaining: (empty)

## Requested decision

Per the CTO instruction, stop without committing a SEC-061 change. The owner must rule on residual parent reuse and compensating controls before work continues. No SEC-061 closure, deployment readiness, managed-host setting change, backend proof completion, or canonical verification is claimed. No failing regression is added to committed history.
