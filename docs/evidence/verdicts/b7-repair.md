VERDICT: ACCEPT - both earlier should-fix findings (portal still calling the refused native MFA routes; the missing report) are fixed, the portal Replace now runs the web-session ceremony, and my own mutations of the new checks fail; one decision remains for the owner or CTO (portal factor removal).

Reviewed: feature/b80-cloud7-repair-b7-20261218 @ 3a02ec78d. BASE (merge-base with origin/dev) 3cb2ce2e9d; earlier verdict reviewed 529d96e6a.
Repair range 529d96e6a..3a02ec78d: 5 commits, 10 files, +265/-73. Earlier verdict: origin/feature/b80-cloud3-verdict-b7-20261217:docs/evidence/verdicts/b7.md.

## Earlier findings, repaired?
1. REPAIRED (earlier 1, should-fix, INV-SEC-275 portal behaviour not built).
   - `mfa-transport.ts:94-98`: `bffMfaTransport.replace/remove` no longer send anything. They reject locally with MfaTransportError(AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED, responded=false).
   - `web-session.ts:108-112,142-157`: `webSessionMfa.replace/remove` reject the same way. The old `mfa()` helper that built `/auth/mfa/${action}` is deleted.
   - `ProviderMfaCeremony.tsx:133-142`: Replace now mounts `MfaCeremonyPanel mode="replace"`, which calls `/auth/web-session/mfa/replace`, then `/verify`, behind FACTOR_CHANGE step-up.
   - The clause text (spec 19388-19421) now states exactly what is built: no portal request to `auth/mfa/*`, Replace runs the web-session ceremony, "this clause claims no portal factor removal". It also corrects the "before the release gate" wording (earlier note 4).
   - The two portal test files are added to "Enforced by"; `check-spec-traceability.mjs` passes.
   - `grep -rn "auth/mfa" apps/portal/src` (non-test): only comments and the unrelated `/auth/mfa` page route remain.
2. REPAIRED (earlier 2, process). `docs/evidence/cloud-reports/b80-cloud7-repair-b7-20261218.md` exists. Line 1 is "REPAIR b7: 0 blockers fixed, 2 should-fix fixed, 0 left; decisions needed: ...". What it claims matches the diff.
3. REPAIRED (earlier 6, note). `native-mfa-portal-channel.INV-SEC-275.http.spec.ts` drops `as unknown as` and uses `Reflect.get` plus a typeof guard.
   The `runtime as never` in the INV-SEC-276 spec (earlier note) is unchanged.
   Notes 3-5 needed no repair.

## New findings in the repair range
4. note (decision for owner/CTO, not a blocker): portal Remove is still shown but always reads "not available" (`ProviderMfaCeremony.tsx:85-91`).
   `MfaEnrolPanel.tsx:72-82` cancel also calls `ceremony.remove` to discard an unfinished enrolment, so an abandoned unverified provider factor is never deleted.
   This does not regress from BASE: on BASE the server already refused these calls. The clause states it honestly and the report raises it as a decision.
   Options: hide the Remove control, or build a web-session remove/discard ceremony.
5. note: the replace panel is not given the `online` state. The old `MfaEnrolPanel disabled={!online}` disabled it offline.
   Offline, the web-session call fails through its own error path. It queues nothing, and nothing is stored on the device.
6. note: in `fr-011-bff-session-client.test.ts:106-107` the per-call header assertions for replace and remove were replaced by `.rejects.toBeDefined()` plus a lower call count (11 -> 9, and a new `toBe(5)`).
   The removed expectations are re-homed: `inv-sec-275-no-native-mfa-route.test.ts:31-50` checks the exact refusal code and that no fetch is made.
   The e2e `auth-mfa-totp.spec.ts:154-163` drops the remove-retry idempotency-key assertions, because no remove request exists anymore. It now asserts 0 `/auth/mfa/remove` requests.
7. note: the class check regex (`inv-sec-275...test.ts:80`) matches only a quoted literal that starts with `/auth/mfa/` or `/api/v1/auth/mfa/`. A path built from parts (`${base}/mfa/`) would slip past it. That is acceptable for its stated scope.

## Commands (last lines)
- `cd apps/portal && npx vitest run src/components/auth-ceremonies/mfa/ src/tests/lib/auth/fr-011-bff-session-client.test.ts src/components/web-session/ <MFASettingsPage/us-42-1/inv-sec-075 tests>`: "Test Files 13 passed (13) / Tests 93 passed (93)", EXIT=0
- `cd backend && npx jest --coverage=false src/auth-ceremonies/native-mfa-portal-channel.INV-SEC-275.http.spec.ts`: "Tests: 11 passed, 11 total", EXIT=0
- `node scripts/check-spec-traceability.mjs`: "PASS", EXIT=0. `bash -n scripts/ci-local-gates.sh`: EXIT=0
- Suppressions grep over the added lines of 3cb2ce2e9d..HEAD: only two matches, both prose in the report file. No scripts, baseline or floor file changed in the repair range.
- God-file caps (portal <= 300): ProviderMfaCeremony.tsx 179, mfa-transport.ts 130, web-session.ts 158.
- `cd apps/portal && pnpm run typecheck` (portal-typecheck-ratchet.sh) -> "PASS" (0 errors, baseline 0), EXIT=0

## My mutation proofs (saved copy restored with cp, cmp identical, git status clean)
- M1: `bffMfaTransport.remove` sends POST `/auth/mfa/remove` again -> inv-sec-275 test "3 failed | 4 passed (7)". Restored.
- M2: ProviderMfaCeremony passes `replaceFactorRef={undefined}` -> us-05-4-mfa-enrol-lose-remove "1 failed | 8 passed (9)". Restored.
- M3: `webSessionMfa.replace` sends `/auth/mfa/replace` again -> inv-sec-275 + fr-011 "4 failed | 12 passed (16)". Restored.

## Clause-id / gate collisions
No new clause ids or gates in the repair range (it edits INV-SEC-275 only). INV-SEC-274..276 were checked earlier against every origin/feature/b80-* branch.

## Not run here
- Canonical Docker backend verification and the full ci-local-gates.sh: no Docker daemon.
- Portal Playwright e2e (`auth-mfa-totp.spec.ts`): it needs a running stack.
- Dart SDK freshness: no Dart toolchain.
