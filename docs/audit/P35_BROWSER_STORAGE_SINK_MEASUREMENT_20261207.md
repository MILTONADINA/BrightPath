# P35 browser-storage sink migration: measurement stop

## Decision and scope

The current CTO instruction replaces key-spelling matching with a single-owner
browser-storage boundary, but requires a measurement FIRST and a stop when the
new rule would flag more than 40 existing references. This is that measurement,
not an implementation fix, conformance receipt, or release approval.

At source commit `0943708f5498904feafb65dbc3ed1c881a3a1e85`, Semgrep 1.188.0
flagged 126 references in 40 portal source files, scanning 4916 files with zero
scan errors. The command exited 0 after 19 seconds. It intentionally omits
`--error`: a successful measurement can contain findings. This is NOT a passing
security gate. The proposed sink detector is only
`scripts/p35-browser-storage-measurement.yml`; no production gate loads it.

The generated `apps/portal/src/integrations/supabase/client.ts` accounts for 5
references. Even subtracting that ENTIRE file leaves 121 references in 39 files,
above 40. This subtraction is a conservative stop/go calculation, NOT a new
file-wide exception: the existing exact `(location, kind, rule)` exception in
`scripts/session-custody-store-scan.mjs:85-87` remains untouched. The ADR-005
transitional non-conformance remains a release blocker, not a pass.

Accordingly: STOP. Do not enable the rule, migrate sources, update a baseline,
or claim the verifier findings fixed in this round. All measured source paths
are under `apps/portal/src`, outside this job's write lanes; this boundary was
reported before the measurement. Only diagnostic/evidence files under `scripts/`
and this document are added.

## Reproduction and evidence

Run from the repository root:

```sh
semgrep scan --project-root . --disable-version-check --no-git-ignore --metrics=off --jobs=3 --quiet --config scripts/p35-browser-storage-measurement.yml --json-output=scripts/p35-browser-storage-measurement.json --exclude apps/portal/src/integrations/supabase/types.ts --exclude apps/portal/src/types/database.types.ts apps/portal/src
```

The generated full JSON is a disposable scan artifact. The checked-in compact
projection is `scripts/p35-browser-storage-measurement-summary.json`, containing
the source revision, command, exit, duration, engine version, error array, and
all finding start positions grouped by file. The rule uses the production portal
path/exclusion policy, plus the full ratchet's two exact generated-type map
exclusions. It matches AST storage references rather than credential key text
and does not add any exemption for a proposed owner or generated client.

Observed output from the scan wrapper and the JSON summarization command:

```text
P35_MEASUREMENT_SCAN exit=0 duration_seconds=19
P35_MEASUREMENT_SUMMARY findings=126 files=40 scanned=4916 scan_errors=0
P35_MEASUREMENT_WITH_EXISTING_EXCEPTION findings=121 files=39 known_exception_references=5 threshold=40 decision=STOP
P35_MEASUREMENT_ERRORS []
```

The only existing browser-store wrapper examined was
`apps/portal/src/lib/auth/durable-auth-storage.ts:30-63`
(`createDurableAuthStorage`). It accepts arbitrary string keys today and is
referenced by its existing tests, not a universal storage owner. Exempting its
one measured reference as the eventual owner would still leave 120 references
outside that owner and the generated client. The files named `storageService`
under `lib/storage/` and `lib/services/` handle backend file uploads, not
browser key/value storage; do not repurpose that backend-files abstraction.

## Grouped reference census

Counts are Semgrep findings, not distinct lines: two uses on one line count
separately. Positions are 1-based `line:column`. The generated-client row is
retained for visibility, not newly exempted.

| File                                                                                | References | Positions                                                                |
| ----------------------------------------------------------------------------------- | ---------: | ------------------------------------------------------------------------ |
| `apps/portal/src/components/CookieConsent.tsx`                                      |          2 | 22:25, 47:9                                                              |
| `apps/portal/src/components/accessibility/HighContrastToggle.tsx`                   |          3 | 12:19, 25:7, 32:7                                                        |
| `apps/portal/src/components/dashboard/SetupChecklist.tsx`                           |          2 | 86:25, 107:7                                                             |
| `apps/portal/src/components/gdpr/CookieConsent.tsx`                                 |          6 | 32:26, 39:26, 75:5, 76:5, 264:24, 280:22                                 |
| `apps/portal/src/components/help/GuidedTour.tsx`                                    |          3 | 53:23, 90:5, 98:5                                                        |
| `apps/portal/src/components/import/bulk-import/useImportWizard/useBulkImportJob.ts` |          4 | 52:25, 60:9, 88:5, 124:7                                                 |
| `apps/portal/src/components/onboarding/ContinueSetupBanner.tsx`                     |          2 | 45:5, 52:16                                                              |
| `apps/portal/src/components/onboarding/FeatureTour.tsx`                             |          2 | 35:30, 78:5                                                              |
| `apps/portal/src/components/onboarding/TourProvider.tsx`                            |          3 | 32:17, 41:3, 188:5                                                       |
| `apps/portal/src/components/onboarding/steps/user/PreferencesStep.tsx`              |          2 | 71:22, 77:7                                                              |
| `apps/portal/src/components/platform/SupportElevationBanner.helpers.ts`             |         10 | 22:12, 29:3, 30:3, 32:5, 34:3, 36:5, 38:5, 46:60, 58:18, 61:5            |
| `apps/portal/src/components/setup/EnvironmentSetupBanner.tsx`                       |          2 | 33:26, 70:5                                                              |
| `apps/portal/src/components/theme-provider.tsx`                                     |          1 | 32:11                                                                    |
| `apps/portal/src/contexts/auth-helpers.ts`                                          |         10 | 79:18, 80:19, 82:9, 85:5, 132:5, 133:5, 134:5, 140:18, 141:19, 143:9     |
| `apps/portal/src/contexts/useProfileManager.roles.ts`                               |          4 | 28:7, 31:18, 32:17, 33:47                                                |
| `apps/portal/src/contexts/useSessionManager.ts`                                     |          3 | 170:24, 171:23, 173:15                                                   |
| `apps/portal/src/hooks/finance-query-state.ts`                                      |          2 | 28:14, 30:12                                                             |
| `apps/portal/src/hooks/onboarding-state-helper.ts`                                  |          2 | 8:17, 18:5                                                               |
| `apps/portal/src/hooks/useAccessibility.ts`                                         |          2 | 40:20, 77:7                                                              |
| `apps/portal/src/hooks/useColorMode.ts`                                             |          2 | 23:18, 49:5                                                              |
| `apps/portal/src/integrations/supabase/client.ts`                                   |          5 | 25:46, 25:79, 33:24, 58:9, 68:9                                          |
| `apps/portal/src/lib/analytics/AnalyticsService.ts`                                 |          2 | 17:21, 20:7                                                              |
| `apps/portal/src/lib/api/student-import.ts`                                         |          3 | 36:19, 46:17, 47:10                                                      |
| `apps/portal/src/lib/auth/durable-auth-storage.ts`                                  |          1 | 31:48                                                                    |
| `apps/portal/src/lib/auth/impersonation.ts`                                         |          2 | 40:14, 42:35                                                             |
| `apps/portal/src/lib/auth/securityAuditQueue.ts`                                    |          2 | 17:41, 20:10                                                             |
| `apps/portal/src/lib/bff/legacy-session-purge.ts`                                   |          4 | 45:19, 45:62, 46:21, 46:66                                               |
| `apps/portal/src/lib/offline/offline-purge.ts`                                      |         10 | 74:28, 74:68, 87:16, 89:25, 90:19, 95:31, 111:28, 111:68, 126:28, 126:68 |
| `apps/portal/src/lib/offline/portal-offline-custody.ts`                             |          2 | 91:19, 91:62                                                             |
| `apps/portal/src/lib/payments/stripe-refund-operation.ts`                           |          3 | 13:20, 34:5, 48:5                                                        |
| `apps/portal/src/lib/tertiary-exams-cache/view-cache.ts`                            |          2 | 74:45, 74:67                                                             |
| `apps/portal/src/lib/utils/correlationId.ts`                                        |          4 | 21:22, 28:5, 41:5, 50:5                                                  |
| `apps/portal/src/lib/web-session/custody-quarantine.ts`                             |          2 | 98:17, 141:5                                                             |
| `apps/portal/src/lib/web-session/local-private-state.ts`                            |          4 | 81:45, 81:60, 102:47, 102:62                                             |
| `apps/portal/src/lib/web-session/pending-logout.ts`                                 |          3 | 6:20, 11:20, 12:14                                                       |
| `apps/portal/src/pages/AccessibilitySettings.tsx`                                   |          2 | 23:22, 44:7                                                              |
| `apps/portal/src/pages/attendance/configured/commit-intent-store.ts`                |          1 | 14:44                                                                    |
| `apps/portal/src/pages/employment/components/exit/resumeKeys.ts`                    |          1 | 16:44                                                                    |
| `apps/portal/src/pages/students/roster-batch/roster-batch-session.ts`               |          3 | 23:5, 32:17, 50:5                                                        |
| `apps/portal/src/utils/lazyWithRetry.tsx`                                           |          3 | 21:7, 26:7, 42:9                                                         |

## Follow-up migration plan (not executed)

1. Authorize a separate migration task with `apps/portal/src/**` in its write
   lane and an explicit scope for the above-reference-cap migration. Keep
   `.semgrep-baseline`, `scripts/semgrep-invariants-baseline.json`, and the zero
   scan-error baseline unchanged. Do not widen the ADR-005 exception or
   hand-edit the generated Supabase client.
2. Use the existing `lib/auth/durable-auth-storage.ts` implementation as the
   proposed single browser-store owner, preserving its read-after-write/remove
   acknowledgment behavior. Review its public name before broadening it to
   preferences. Its exported API must accept a closed literal union of approved
   non-credential logical keys, never arbitrary strings or a raw
   `Storage`/`IDBFactory` handle. Parameterized preference/intent keys need
   typed operations that assemble the private physical key inside the owner; a
   template-literal wildcard must not become an arbitrary-key escape. Test
   compile-time rejection of every provider/session credential key without casts
   or suppression directives (a compiler diagnostic harness can require the
   expected errors without suppressing them in source).
3. Migrate UI preferences/consent/tours/theme/accessibility first, then
   analytics/correlation/reload recovery, then scoped drafts/import and
   idempotent intent pointers. Preserve physical keys, local-vs-session
   lifetime, serialized values, missing/corrupt/quota/SSR behavior, and every
   existing assertion. Route each listed reference through that one owner; do
   not add multiple approved storage modules.
4. Move the low-level enumeration/deletion mechanics for session revocation,
   legacy purge, custody quarantine, and IndexedDB cleanup into the owner,
   leaving policy orchestration and all principal/tenant/quarantine decisions
   unchanged. The public API should expose closed purge operations, not
   arbitrary credential reads/writes or raw store handles. Review the support
   elevation credential-bearing paths against the closed-key prohibition; do not
   silently grandfather those keys as ordinary preferences.
5. Add independent REAL-engine regressions in
   `scripts/session-custody-store-scan.test.mjs` for the nine named misses:
   nested templates, multiline concatenation, assigned `.concat()`, `+=`,
   bracket method lookup, storage aliasing, optional storage access, optional
   method calls, and direct `.concat()` arguments. Obtain the verifier's full
   13-case probe set (only nine named source shapes were supplied here), and
   include bracket globals plus shorthand/renamed destructuring for all three
   stores and `window`/`globalThis`/`self`. Preserve existing census assertions
   and native/test controls; run the old key-specific control battery unchanged
   alongside a separate sink-ownership battery so formerly valid preference keys
   remain valid through the owner but not through direct browser APIs.
6. Prove each new regression RED before enabling the sink rule, then GREEN, then
   EXPECTED FAIL against a byte-identical rule-file copy under `scripts/` with
   the sink guard removed, and finally restored GREEN. Keep the exact existing
   Supabase persistence exception as recorded today, not a broader file
   exclusion.
7. Run tests for each touched source file with at most three Vitest workers, the
   portal type check/build, and the full unchanged
   `bash scripts/semgrep-invariants-ratchet.sh` in isolation to completion.
   Activation requires no finding increase, baseline 0, and scan-error count 0.
   If the ratchet takes over 25 minutes, retain the measured duration as a
   separate gate-performance finding. Only enable the sink rule after the
   permitted migration and verification requirements can all be satisfied.

## Verification limits / NOT RUN

- No source migration or enabled sink rule; the nine verifier escapes remain
  unresolved in the currently enabled key-spelling detector.
- No RED/GREEN/mutation proof for a security fix: no such fix was attempted
  after the measurement exceeded the CTO stop threshold. This diagnostic has not
  been certified against the full adversarial probe set.
- Full ratchet NOT RUN in this round, following the explicit above-40 stop
  branch. Its finding count, baseline compliance, scan-error count, duration,
  and previous timeout remain unverified; the diagnostic's zero errors do not
  establish full-ratchet completeness.
- Backend/API/portal build and test suites NOT RUN: no product source changed.
- Existing enabled config, scalar/fingerprint/error baselines, custody scanner,
  recorded exceptions, and regression assertions remain unchanged. A
  `git diff --exit-code` check over those paths exited 0.
