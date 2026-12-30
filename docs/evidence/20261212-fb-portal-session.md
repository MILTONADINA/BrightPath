# SEC-097 / SEC-071 — portal session transport and logout custody

Bounded implementation evidence on `feature/fb-portal-session-20261212`, based
on `da1a4e4af1ebc2b0c2336e3d88be0c8465eae4c8`. This is local verification,
not a release admission, staging replay, full canonical backend receipt or live
closure. No endpoint, DTO, catalogue, generated contract, SQL routine or
migration changes are required.

## Outcome, authority and trace

The assigned SEC-097 outcome is navigation-safe refresh without weaker rotation;
SEC-071 explicitly requires removal of import-resume, support, tour and
onboarding residue. Those authorized outcomes refine Feature 42 FR-013/FR-018
and ADR-005 into INV-SEC-250/251. The old undecided-custody exemption for the
student-import resume pointer conflicts with the explicit SEC-071 deletion
requirement: the pointer stores tenant/student ids and an admission number, not
a durable unsent operation. It is now logout-discardable. No separately approved
policy-required production custody store is removed. Generic registered custody
preservation/locking tests retain every assertion using an explicitly registered
synthetic `onboarding_draft_policy-required-fixture` store instead of real student
residue. That fixture matches a private purge prefix, so custody preservation is
actually exercised rather than relying on an unclassified key remaining.

Trace: assigned findings → FR-013/FR-018 and INV-SEC-250/251 → same-origin BFF
client transport / private-state purge → Chromium attacks and bounded helper
unit tests → existing session refusal/refresh-failure observations. Release
observation and deployment remain with the integrator; no live signal was
measured here. Rollback must fail closed rather than enable old-handle reuse or
restore private browser credentials. Reverting the transport fix reproduces
sign-out; reverting the purge fix restores the disclosure.

## Cause and sibling sweep

SEC-097 is repaired client-side. The server's durable claim makes the old handle
non-authenticating, and finalization rotates the handle before delivering its
cookie. That is the intended fail-closed CAS, not a reason to accept historical
handles. Ordinary Fetch is canceled on document navigation, losing Set-Cookie;
even keeping the request alive alone is insufficient if the replacement
document's first status read races ahead of that cookie.

The shared low-level `createBffWebSessionClient` now sends the bodyless refresh
with `keepalive: true` and records a bounded, non-identifying tab deadline before
dispatch. Its shared status path retries only 401 status reads during that
original window. All callers (the core session wire and compatibility auth
adapter) use this transport; no second refresh is sent. A malformed/expired hint
never grants authority. Lost/denied refresh, revoked sessions and non-401 errors
retain their existing fail-closed treatment. Timeout is capped at 30 seconds,
further bounded by the configured API timeout. The marker contains no handle,
principal or CSRF proof, and is deleted after settlement/purge.

SEC-071 sweep of the browser-store owner found and covers these sibling stores:

- Bulk-import active job, student-import resume, roster-batch resume.
- Support session id, target name, expiry and end intent; legacy impersonation
  credential/original-user residue remains covered.
- User-keyed tours, all three global completion markers, onboarding drafts,
  setup checklist and onboarding-banner dismissal.
- Refund, attendance-commit and employment-exit resource-scoped intent keys.
- Tertiary exam view caches and queued client security-audit payloads.
- Correlation id and navigation-refresh hint; existing roles, analytics,
  retired credential/queue/cache namespaces remain covered.

The complete fixed-key catalogue now has an executable deliberate private vs
non-private classification. Device preferences remain; the pending-logout flag
is intentionally retained until server revocation is confirmed. Registered
custody locking is not weakened. Browser tests additionally seed real IndexedDB
and Cache Storage and verify deletion after sign-out.

## Failing first on the base

Before any production edit, the two browser attacks were authored and run with
lockfile-matched dependencies. Command, from `apps/portal`:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm exec playwright test -c playwright.session.config.ts --workers=2
```

Decisive output for SEC-097:

```text
    Expected: "authenticated"
    Received: "anonymous"
```

Decisive output for SEC-071:

```text
    Expected substring: not "tenant-a"
```

The actual received storage dump contained the seeded tenant/student/admission
canaries in the reported resume/support/tour keys and the sibling caches/intents.
The run ended:

```text
  2 failed
```

## Passing behavior and mutation sensitivity

The restored browser command above exercises Chromium navigation, actual
HttpOnly cookie delivery, sign-out Web Storage/IndexedDB/Cache Storage, and
same-tab principal replacement against an isolated loopback HTTP transport
fixture. It is not a mock of browser Fetch and uses the real production session
client and local purge. The server fixture deliberately has no old-handle grace.
Its server responses are controlled test data, not a deployed NestJS run.

An initial complete passing run including principal switch ended:

```text
  3 passed (8.8s)
```

After all four mutations were restored, the complete browser command ended:

```text
  3 passed (9.2s)
```

The following production mutations were each applied locally, tested with
unchanged assertions, and restored. Each command was preceded by the same memory
guard and `nice -n 10` as above:

1. SEC-097: change only `keepalive: true` to `false`.
   Command: `pnpm exec playwright test -c playwright.session.config.ts --workers=2 --grep SEC-097`.
   Decisive line: `    Received: "anonymous"`; summary `  1 failed`.
2. SEC-097: keep keepalive but remove `readStatusAfterNavigation` from the status
   transport. Same command. Decisive line: `    Received: "anonymous"`;
   summary `  1 failed`.
3. SEC-071: remove the newly covered private keys/prefixes, leaving the corrected
   custody classification intact.
   Command: `pnpm exec playwright test -c playwright.session.config.ts --workers=2 --grep SEC-071`.
   Decisive line: `    Expected substring: not "tenant-a"`; summary `  2 failed`.
4. SEC-071: restore coverage but restore the student-import resume default
   custody exemption. Same SEC-071 command. Decisive line:
   `    Expected substring: not "tenant-a"`; summary `  2 failed`.
   The received dump retained the actual student-import resume canary despite
   the quarantine metadata, proving that locking is not deletion.

## Independent durable rotation check

No backend production file or SQL changed. The existing SQL tests were actually
executed against in-process PGlite, not a managed/shared database:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 node --test --test-concurrency=1 --test-name-pattern='AUTH-028' supabase/migrations/tests/bff_session_stale_handle.test.mjs
```

Decisive output:

```text
✔ AUTH-028: a rotated (stale) handle never authenticates the live session (4394.243583ms)
✔ AUTH-028: a rotated (stale) handle can never claim a refresh (1893.842917ms)
ℹ pass 3
ℹ fail 0
```

That confirms both historical-handle read and refresh refusal against the real
SQL implementation, independently of the browser transport fixture. It is not
real-PostgreSQL concurrency, a full migration-chain or staging evidence.

## Focused validation and limits

The session/client/purge regression command from `apps/portal`:

```sh
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm exec vitest run src/lib/web-session src/lib/bff/web-session src/tests/lib/web-session src/components/web-session/sessions/fr-018-sign-out-everywhere-clears-state.test.tsx src/tests/lib/auth/browser-store-migration.test.ts --maxWorkers=3 --reporter=dot
```

An initial run before the extra exhaustive catalogue test ended:

```text
 Test Files  28 passed (28)
      Tests  242 passed (242)
```

The final run including the complete catalogue coverage test ended:

```text
 Test Files  29 passed (29)
      Tests  275 passed (275)
```

The existing provider-loss regression was also executed from `backend` with
`python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm exec jest src/auth/adr007-lost-refresh-cookie.spec.ts --maxWorkers=3`:

```text
Test Suites: 1 passed, 1 total
Tests:       2 passed, 2 total
```

This keeps the real guard/controller/lifecycle/store orchestration's lost-provider
response fail-closed behavior pinned (with its existing stateful SQL double).

All changed TypeScript files, including normally ignored E2E/config files, were
checked with `pnpm exec eslint --no-ignore --max-warnings=0` and the explicit
changed-file list. Its command ended:

```text
ESLint: all changed TypeScript files passed
```

The standalone E2E `tsc -p tsconfig.e2e.json --noEmit` exited 0. The first full
portal `pnpm run typecheck` attempt hit the command tool's 600-second timeout;
it was not reported as passing. The next tracked run correctly rejected a
moving compilation surface: the extra catalogue test was created after its
compiler inventory was captured. Its decisive output was
`FAIL: portal source membership is 8312/8313 expected (8315 eligible including reviewed exceptions)`.
No membership exception or baseline was changed. A fresh final-tree run and
final restored checks are recorded in the worker's final command report. The
fresh final-tree `pnpm run typecheck` completed with exit 0 and:

```text
portal source membership: 8313/8315 eligible files (2 reviewed exceptions)
portal E2E typecheck surface: 187/187 exact files, 0 errors
portal/Stripe typecheck surface: 5 files compiled, 0 errors
generated Supabase client typecheck: compiled, 0 errors
portal typecheck: 0 errors (baseline 0, syntax-class 0)
portal diagnostic identities: 0 occurrences, 0 identities
PASS
```

Additional read-only structural checks (each preceded by the memory guard and
run with `nice -n 10`):

- `python3 scripts/code-quality-subgates.py god-files`:
  `PASS: 8207 source files scanned with four per-tree floors`.
- `node scripts/check-direct-db-calls.mjs --selftest && node scripts/check-direct-db-calls.mjs`:
  `PASS: 5753 portal/marketing/Flutter source files contain no direct Supabase business transport calls`.
- The final standalone E2E typecheck command emitted
  `Portal E2E typecheck: PASS` after `tsc -p tsconfig.e2e.json --noEmit` exited 0.

No backend edits mean backend eslint/build-tsc and endpoint regeneration/pin
moves are not applicable. No release/census/ratchet or authority state was
changed. Chromium transport plus in-process SQL does not prove every browser,
shared-device multi-tab coordination, device crash/OS termination, unavailable
Web Storage recovery, a deployed proxy's behavior, or live end-to-end provider
refresh. Those are not claimed here.
