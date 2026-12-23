REPAIR b7: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: does portal factor REMOVAL need a web-session ceremony (none exists; portal Remove now reads "not available")?

DELIVER: feature/b80-cloud7-repair-b7-20261218, code head e704188d2 (this report is the next commit). BASE 529d96e6a (tip of feature/b80-cloud6-b7-20261218).

## What changed
- F1 (should-fix, INV-SEC-275), built rather than only narrowed:
  - `apps/portal/src/lib/api/auth/web-session.ts` and `mfa-transport.ts`: `webSessionMfa.replace/remove` and `bffMfaTransport.replace/remove` no longer POST `/auth/mfa/*`.
    They reject locally with AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED and send no request, so every caller reads "This option is not available."
  - `ProviderMfaCeremony.tsx`: Replace now opens the existing web-session ceremony, `MfaCeremonyPanel` in replace mode
    (`/auth/web-session/mfa/replace`, then `/verify`, FACTOR_CHANGE step-up). Before, it enrolled and activated a new factor and only then called the refused native route.
  - Remove has no web-session ceremony, so it stays "not available". The clause now says so explicitly and claims no portal factor removal.
  - Spec INV-SEC-275 is rewritten to match what is built. It also narrows "before the release gate" to the route's CeremonyReleaseGuard,
    because the global release admission guards run earlier (verdict note 4). Two new portal tests are cited.
  - Tests:
    - new `inv-sec-275-no-native-mfa-route.test.ts`: 4 transports, webSessionMfa, the hook on the production transport, and a class scan of portal src for any `/auth/mfa/` request path.
    - `us-05-4-mfa-enrol-lose-remove.test.tsx`: the replace journey is re-targeted to the web-session calls.
    - `fr-011-bff-session-client.test.ts`: the request count goes 11 -> 9, and replace/remove must reject. The CSRF test uses enroll in place of remove and asserts its count is 5.
    - e2e `auth-mfa-totp.spec.ts`: the removal journey now expects the local refusal and no `/auth/mfa/remove` request.
- F2 (should-fix): this report file.
- Note 6: removed the `as unknown as` cast in `native-mfa-portal-channel.INV-SEC-275.http.spec.ts` (Reflect.get plus a typeof guard).
  `runtime as never` in the INV-SEC-276 spec is left: it is a test-only cast, a pattern used across specs.
- Notes 3/4/5: no change needed beyond the clause wording. The lost-authenticator recovery decision remains with the owner (verdict note 3).

## Commands (last line)
- `npx vitest run <52 portal test files naming the changed modules> src/components/auth-ceremonies/mfa/ us-42-1...` -> Tests 625 passed (625), EXIT=0
- `pnpm run typecheck` (portal ratchet) -> PASS, TC_EXIT=0
- `npx tsc --noEmit -p tsconfig.e2e.json` -> E2E_TSC=0
- `npx eslint --max-warnings 0 <6 changed portal files>` -> EXIT=0; backend eslint on the changed spec -> LINT=0
- backend `npx jest --coverage=false <5 b7 specs>` -> Tests: 52 passed, 52 total (EXIT=0)
- backend `tsc --noEmit -p tsconfig.json` with 6656 MB -> OOM (EXIT=134); with 11264 MB -> BTC_EXIT=0
- `node scripts/check-spec-traceability.mjs` -> PASS (529 clauses, 0 UNENFORCED); `bash -n scripts/ci-local-gates.sh` -> 0
- scripts/, floors and baselines untouched. No eslint-disable, ts-ignore, skip or only added.

## Mutation proofs
- M1: `mfa-transport.ts` reverted to BASE -> new test 4 failed (production replace/remove, hook, class scan); restored -> 7 passed
- M2: `ProviderMfaCeremony.tsx` reverted to BASE -> replace journey failed (1 failed | 8 passed); restored -> 9 passed
- M3: removed `@CredentialChannels('BEARER')` with the refactored route enumeration -> 5 failed of 11; restored -> 11 passed

## Not run in the cloud
- Canonical Docker backend verification and the full ci-local-gates.sh.
- Portal Playwright e2e: auth-mfa-totp is credential-gated and skipped by its ledger. It was already stale on BASE: its route mocks target `/auth/mfa/*`, but enrol uses `/auth/web-session/mfa/enroll`.
- Dart SDK freshness.
- `tsx --test e2e/harness.check.ts`: 32 pass, 1 fail ("default config lists no roles/ test"). That test needs VITE_SUPABASE_PUBLISHABLE_KEY, which this environment does not have. The MFA freshSignIn/forgetSession check passes.

## Decisions for the CTO
- Portal factor removal: a web-session remove ceremony is needed, or removal stays operator-only. Safe default kept: "not available".
- Replacement is still server-disabled (INV-SEC-274, 404 RELEASE.OPERATION.DISABLED) while the provider owns assurance. The portal Replace therefore shows "not available" after step-up until that changes.

## LESSONS
- Clause claimed unbuilt client behaviour | built it and made the clause exact | the b7 brief let a NEW-CLAUSE cite only an error-map test, not a journey test | the class scan forbids any `/auth/mfa/` path in portal src | M1
- RULES tsc heap 6656 MB OOMs on this tree | ran at 11264 MB | RULES.md "Backend typecheck" heap value (briefs branch, not editable here) | none added: the coordinator should raise the heap in RULES.md | EXIT 134 vs 0
- e2e auth-mfa-totp was stale on BASE (mocks native routes) | removal journey re-targeted only | the skip ledger hides stale credential-gated journeys | not added (out of scope); listed for the coordinator | n/a
