VERDICT: ACCEPT — I found no client that contradicts the server contract, no fixed staging host used as a default, no shell script that acts before checking its inputs, no credential written to a log, and no deleted or weakened test in deploy/ or apps/flutter/{lib,tool}/ at b655076481.

# b80 slice review: deploy/ + apps/flutter/lib/ + apps/flutter/tool/

- Range: `origin/dev...b655076481` (the merge base is from the 2026-12-18 fetch of `dev`)
- File list: `git diff --name-only origin/dev...b655076481 -- deploy/ apps/flutter/lib/ apps/flutter/tool/ | LC_ALL=C sort`
- Method: a reviewer read each diff hunk in a 12-minute timebox (10:43–10:46 UTC). Nothing was executed: no tests, gates or verification battery. This is a reading review only, not closure evidence (INV-VERIFY-053).

## Files reviewed: 28 of 28

deploy/ (18):
- `deploy/selfhost/backup/restore-drill.sh` — The new `BP_DRILL_CONTAINER_PREFIX` is checked against `^[a-z0-9][a-z0-9_.-]{0,62}$` (line 38). This runs before the key-file check and before any `docker` call (lines 40–42). The default name is unchanged. OK.
- `deploy/selfhost/practice/README.md` — Keyword scan only (staging, URLs, password, secret, key, token). Nothing turned up. Not read line by line.
- `deploy/selfhost/practice/custodian-run.mjs` — `err:()=>{}` became `err:out` (line ~82). Stderr lines only go to the callback that `createOperator` passes in. That callback matches lines against a regex or collects them in `repeated`, and nothing reaches stdout. The new fixed line `PRACTICE_CUSTODIAN_BOOTSTRAP_REPEAT` is printed only after `createOperator` returns. The STEP14 evidence regex withholds `code=` unless it has an error-code shape. OK.
- `deploy/selfhost/practice/custodian-stack.mjs` — The repeat-bootstrap check needs exactly one `HOSTED_BOOTSTRAP_REFUSED` line, and counts read in a READ ONLY transaction must match before and after (lines ~79–86). The SQL takes parameters (`$1::uuid`, `$2`). OK.
- `deploy/selfhost/practice/first-school-smoke.mjs` — `tenantId`/`schoolId` must be UUIDs before any request (line ~80). A `*.localhost` origin must resolve to loopback only before credentials are sent. `parseSmokeArgs` refuses the old positional form. Any GAP on an enabled row gives a FAIL verdict. OK.
- `deploy/selfhost/practice/gen-practice-release-root.mjs`, `practice-root-args.mjs` — The parser moved into its own file with no logic change: it was compared hunk by hunk with the removed code. OK.
- `deploy/selfhost/practice/rehearsal.mjs` — The smoke child gets only `PATH`/`HOME` plus `NODE_EXTRA_CA_CERTS` for the stack's CA, with no TLS-off. Credentials go in on stdin only. The evidence filter drops lines that contain a credential, and a minimum credential length is enforced. OK.
- `deploy/selfhost/practice/step14-evidence.mjs`, `step14-gaps.mjs` — New pure modules. OK.
- `deploy/selfhost/staging-proofs/bff-invitation.test.mjs` — Step 8 now asserts 409 + `IDENTITY.INVITATION.ALREADY_ACCEPTED`, the code only the holder sees (lines 463–467). This matches `backend/src/identity/identity-invitation-accept.helper.ts:127,137,224-231`, where `replayed` means consumed by the same subject, and that maps to ALREADY_ACCEPTED. The invitation-issue step-up stays bound to the invitation body (comment at line 395, INV-SEC-268). The default origin `https://bp-staging.localhost:18443` (line 40) is a loopback `.localhost` name and is unchanged by this diff. OK.
- `deploy/selfhost/tests/setup-grant-contract.test.mjs` — Rewritten, not weakened. The server precondition still comes from backend source. The client check now needs both the 409 status and the code only the holder sees (a bare 409 is now flagged too). It adds portal source checks with mutation tests, and the scan still includes the staging proof.
- `deploy/selfhost/tests/custodian-run.test.mjs`, `publication-driver.test.mjs`, `first-school-smoke.test.mjs` — The removed tests asserted the old positional argv and the NOT_REACHED-only result. Each one has a stricter replacement: custodian-run.test.mjs:101,144; publication-driver.test.mjs:238; first-school-smoke.test.mjs:214–332,540. Nothing was weakened.
- `deploy/selfhost/tests/first-school-handoff.test.mjs`, `practice-runbook-commands.test.mjs`, `restore-drill-prefix.test.mjs` — New tests. The prefix test proves the prefix is refused with zero docker calls.

apps/flutter/tool/ (4):
- `adr012_network_driver.py` — The hard-coded `https://bp-staging.localhost:18443` is gone. `BP_STAGING_ORIGIN` is required and has no default. Origins are limited to loopback/`.localhost`, the host name shape is checked, raw text the parser would quietly repair is refused, and a normalized value is rebuilt from the parsed parts. OK.
- `adr012_device_tier.sh` — Lines 33–42 check the origin before `SERIAL`/`EV`, `mkdir` (line 47) and adb. The `d5-revoke`/`d7-audit` early exec (lines 27–30) comes before that check, but those modes take network input on stdin only, have no adb side effect, and the driver re-checks origins itself. OK.
- `adr012_ios_sim_tier.sh` — The origin is checked before `mkdir -p "$EV"`, and only the normalized `$ORIGIN` reaches the dart-defines. OK.
- `test_adr012_network_driver.py` — The removed lines are the old `patch.object` contexts. They were rewrapped with `BP_STAGING_ORIGIN` set, and the assertions are kept and extended. The remaining `bp-staging…18443` strings (lines 31, 257, 338) are negative fixtures or detectors, not defaults.

apps/flutter/lib/ (6):
- `app_root.dart` — Comment-only change.
- `core/offline/sync_principal.dart` (new), `connectivity_monitor.dart`, `sync_status_derivation.dart`, `features/sync_repair/widgets/sync_status_strip.dart` — The probe is rebuilt only when the principal (user, tenant) changes. When signed out, the strip makes no claim about whether the server can be reached, but it still shows conflicts and pending work. Queueing still uses `isOnlineProvider`. OK.
- `core/performance/performance_monitor_hud.dart` — The HUD now runs in debug builds only. The ticker is nullable, and dispose is guarded. OK.

## Findings

None. Non-blocking observations:
1. `deploy/selfhost/practice/README.md` got a keyword scan only, not a line-by-line read.
2. `deploy/selfhost/practice/step14-gaps.mjs:11-22` marks every catalogued GAP `enabled`. Step 14 will therefore print FAIL on this tree until those rows get catalogued readbacks. This is the intended result, not a defect.

## Files not reached

None of the 28. The diff also changes files outside this slice, which were not reviewed: `apps/flutter/test/**` and `apps/flutter/integration_test/adr012_device_custody_test.dart`.
