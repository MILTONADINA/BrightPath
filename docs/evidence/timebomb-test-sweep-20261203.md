# Time-bomb test sweep, 2026-12-03

Trigger: on 2026-12-03 a Flutter test failed by itself. It built a lease from a
fixed date (2026-11-26, valid seven days) and the code under test compared it
with the real clock, because that one test did not inject a clock.

This document is a reading-only sweep. No test, build, server or Docker was run.
Every verdict below comes from reading the test and the code it calls.
Nothing here was executed, so "will fail on date X" is a reading result, not a
reproduced failure.

## How the sweep was done (and its limits)

1. Listed every test file under the requested roots (11,370 files): `apps/flutter/test`,
   `backend/src/**/*.spec.ts`, `backend/test`, `apps/portal/src` tests,
   `supabase/migrations/tests`, `supabase/functions/**/*_test.ts`, `scripts` tests.
2. Kept files with a fixed calendar literal from 2026 onward (ISO strings,
   `new Date('2026-..')`, `DateTime.utc(2026, ..)`, `Date.UTC(..)`). 3,733 files.
3. Narrowed with three mechanical filters, then read each remaining hit by hand:
   a. dates after today (2026-12-03) in files with no fake-timer / `now:` / clock
      override at all;
   b. test file -> imported source (two import hops) -> a wall-clock read
      (`Date.now()`, `new Date()`, `DateTime.now`, `now()` in SQL) used in a comparison;
   c. source files that compare against the wall clock with a TTL / window / expiry
      (99 files), reverse-mapped to the tests that import them.
4. Dart: scanned all 623 `*_test.dart` for dates after today and for fixed dates
   near expiry/lease/TTL words, then matched them to classes whose constructor
   defaults a clock to `DateTime.now`.

Limits, stated plainly:
- The import-graph step resolves relative imports and the portal `@/` alias only.
  Dependency-injection through Nest modules, `jest.mock` factories and Dart
  `package:` imports are not followed. A bomb reached only that way can be missed.
- The reverse direction (a fixed PAST date plus a long TTL, the exact shape of the
  Flutter incident) was checked for Flutter and for the 99 TTL-comparing source files,
  not for every test in the repo.
- Data-only fixtures (a date that is stored, echoed or rendered and never compared
  with now) are SAFE and are not listed one by one; the large majority of the 3,733
  files are this.

## Verdict summary

TIME BOMB: 9 test files in 8 rows (6 distinct dates, below). Row 3 is a deliberate
gate rather than an accident.
UNSURE: 6 items.
SAFE (checked by reading, with the reason): listed in the second table.

## TIME BOMBS, ordered by the date they go off

| # | when it starts failing | test (file:line) | fixed date | what the code compares it with | fix | status |
|---|---|---|---|---|---|---|
| 1 | 2027-01-31T00:00:00Z | `backend/src/staff/employment-relationships-boundary.controller.response-shape.spec.ts:24` | `effective_at: '2027-01-31T00:00:00.000Z'` passed to `exits.schedule(TENANT, SCOPE, id, schedule, ACTOR)` at line 27 with no `now` | `EmploymentRelationshipsExitService.schedule(..., now = new Date())` (`employment-relationships-exit.service.ts:40`) then `effectiveAt < now` -> `EMPLOYMENT_PERIOD_INVALID` "The exit instant must be now or in the future" (`employment-relationships-exit.helper.ts:47-54`) | pass an explicit `now` as the sixth argument (the sibling `employment-relationships-exit.service.cov.spec.ts` already does this with `NOW`), or build `effective_at` from `Date.now() + 365d` | FIXED in 6bf7709c76 (staff): explicit `now` passed to schedule and cancel |
| 2 | 2027-01-31T23:59:00Z | `backend/src/admissions/admissions-offer.controller.response-shape.spec.ts:20` (`offerBody`, used by `service.issueOffer` at line 63) | `expires_at: '2027-01-31T23:59:00.000Z'` | `AdmissionsOfferService.issueOffer`: `expiresAt.getTime() <= Date.now()` -> `ADMISSIONS_OFFER_EXPIRY_INVALID` "The offer expiry must be in the future" (`admissions-offer.service.ts:96-102`) | build `expires_at` from now (the sibling specs `us-04-5-offer-issue-and-response.spec.ts:330`, `fr-006-admission-offer.spec.ts:224` use `2099-12-15`), or `jest.useFakeTimers().setSystemTime(..)` | FIXED in ef5384b12f (admissions): Date pinned, expiry derived from it |
| 3 | after 2027-10-01T23:59:59Z (first failing instant is the next second) | `scripts/check-security-txt-expiry.test.mjs:39-42` "the committed security.txt has at least 60 days left today" | not a literal in the test. It reads `apps/portal/public/.well-known/security.txt` whose line 2 is `Expires: 2027-11-30T23:59:59Z` | `evaluateSecurityTxt(text, new Date())`; fails when fewer than 60 days remain (`check-security-txt-expiry.mjs:9,19-21`) | This one is a deliberate gate, not an accident: the failure is the reminder to extend `Expires`. Not a defect of the test. Record the date in the release calendar so it is not a surprise. Lines 44-47 of the same file already use a fixed `new Date('2027-04-01...')` and are safe. | DELIBERATE: test left as is. The file must be renewed before 2027-10-02 (the test fails from 2027-10-02T00:00:00Z, 60 days before `Expires: 2027-11-30T23:59:59Z`) |
| 4 | 2027-11-10T12:00:00Z | `backend/src/finance/FR-016.payment-provider-decision-gate.spec.ts:25` (`LATER`, used as default `valid_to` of every evidence item at line 27 and on the decision at line 55; the allow case is line 119 `.resolves.toBe('dec-mpesa-b')`) | `LATER = new Date('2027-11-10T12:00:00Z')` | `ProviderDecisionsService.assertAdmitted/evaluate(..., now = new Date())` (`provider-decisions.service.ts:78,99`) called without `now` from `finance-provider-decision-gate.helper.ts:188`; stale evidence -> `PROVIDER.EVIDENCE.STALE` | derive `LATER` from now (`new Date(Date.now() + 365*864e5)`) or fake the system time. Same constant, same bug in rows 5 and 6. | FIXED in d1480c4e24 (finance): Date pinned, LATER derived |
| 5 | 2027-11-10T12:00:00Z | `backend/src/finance/FR-014.provider-evidence-loss-gate.spec.ts:28` (`LATER`; the allow case is the `resolves.toBe` at line 161) | `LATER = new Date('2027-11-10T12:00:00Z')` | same service, same default `now` | same fix | FIXED in d1480c4e24 (finance): same |
| 6 | 2027-11-10T12:00:00Z | `backend/src/communication/sms/FR-017.sms-provider-decision-gate.spec.ts:29` | `LATER = new Date('2027-11-10T12:00:00Z')` | same service, reached through `SmsProviderGate` | same fix | FIXED in b026a870fc (communication): same |
| 7 | 2027-11-12T00:00:00Z | `backend/src/integrations/integrations-country-config.controller.spec.ts:72` (`FUTURE`, default `valid_to` of every evidence item at line 89) | `FUTURE = '2027-11-12T00:00:00.000Z'` | `IntegrationsCountryConfigService`: `const now = new Date()` (`integrations-country-config.service.ts:100`) then `projectProvider(decisions, now, ..)`. The test expects `payments.status_query` `new_effects_admitted: true` (around line 199-200); after the date it becomes `evidence_expired` | build `FUTURE` from now, or fake the system time. `PAST` (2026-02-01) is safe: it only has to be in the past. | FIXED in 817e5516db (integrations): Date pinned in the second describe, FUTURE derived |
| 8 | 2028-03-21 (UTC) | `backend/src/attendance/dto/create-attendance-record.dto.spec.ts:9` ("should validate a valid DTO") and `backend/src/attendance/dto/bulk-mark-attendance.dto.spec.ts:11` (`base.date`, used by the tests at lines 16-78, which run before the `useFakeTimers` describe at line 83) | `date: '2026-03-20'` | `IsReasonableDate` (`attendance/dto/is-reasonable-date.validator.ts:44-55`): `const now = new Date()`, rejects any date older than today minus 2 years. 2026-03-20 stops being valid when UTC today minus 2 years is after 2026-03-20, i.e. from 2028-03-21 | compute the date: `new Date(Date.now() - 30*864e5).toISOString().slice(0,10)`, or `jest.useFakeTimers().setSystemTime(..)` in `beforeEach` like `attendance-session.dto.spec.ts:13` does. The `sync-push-attendance.dto.spec.ts:25` pattern (relative `yesterday`) is the model. | FIXED in 91fc10228d (attendance): both specs pin Date, valid date derived |

Rows 4-6 are one constant copied three times. They are listed separately because
each file has to be fixed. Row 7 shares the same shape with a different date.

## Resolution (2026-12-04)

Method for the fixes: pin only `Date` (helper `backend/src/common/testing/fixed-clock.spec-helper.ts`,
or `vi.useFakeTimers({ toFake: ['Date'] })` in the portal) or pass the service's own `now`, and derive
every fixture date that is compared with the clock from that pinned instant. Independence was shown
by running each file at the pinned instant and again with the pinned instant moved to 2030-01-01.

Two more bombs were found while deciding the UNSURE items, by running the specs with the process
clock shifted to 2030-01-01 (a preloaded script replacing the global `Date`; the machine clock was not
touched):

| file | what the code compares | status |
|---|---|---|
| `backend/src/sync/sync-upsert.service.spec.ts` (attendance fixtures `2026-06-02`) | `IsReasonableDate`: older than today minus 2 years is rejected, so 10 tests fail from 2028-06-03 | FIXED in db43bf36b2 (sync) |
| `apps/portal/src/tests/pages/alumni/consent/FR-012.field-visibility.test.tsx` (`window_end 2027-06-30`) | `AlumniConsentRecordView` calls `buildFieldRows(.., new Date())`; the first test fails from 2027-06-30 | FIXED in 469d56f164 (alumni) |

## Tests that would start PASSING wrongly later

I found no confirmed case. The mechanism to look for is a negative assertion
(`not.toHaveBeenCalled`, `toEqual([])`, `rejects.toThrow()` with no message) whose
fixed date was chosen to be "in the future" and which keeps passing for another
reason once the date is past. Items checked and cleared:

- Future-date refusals use an injected day: `supabase/functions/_shared/import-row-validation_test.ts:15-22`
  (`TODAY` is passed), `supabase/functions/bulk-create-users/user-validation_test.ts:125-131`
  (`"2026-08-24"` is passed). They keep failing/passing for the right reason.
- `backend/src/students/student-record-writes.spec.ts:125` uses `2099-01-01` for
  "future date of birth". Correct until 2099.
- Past-by-construction cases (`2001-01-01` in `fr-006-admission-offer.spec.ts:353`,
  `2020-01-01` in `FR-019.transfer-handover-export.spec.ts:110`, `PAST` constants) are
  stable: a date that is already past cannot become "future".

UNSURE for this class: none of the 2027 fixed dates in negative assertions were
traced one by one outside the files listed in this document.

## UNSURE

| item | what I could not determine |
|---|---|
| `backend/src/admissions/us-04-4-capacity-reservation.spec.ts:26` (`RELEASED_AT = 2026-12-16`) | The helper `admissions-application-query-helper.ts:322` filters `retention_expires_at: { gt: new Date() }`. The spec's Prisma double may or may not evaluate that predicate. 2026-12-16 is the nearest date in the doc if it does. Did not trace the double. |
| `backend/src/subscriptions/subscription-cron.controller.spec.ts:57-58`, `subscriptions/lifecycle/saas-*.spec.ts` (2027-01-31 .. 2028-01-01) | `SubscriptionLifecycleService.handleExpiration` does `const now = new Date()` and `trial_ends_at: { lt: now }`. The specs mock Prisma, so the comparison probably happens in a double, not in code. Not verified. |
| `backend/src/domain-persistence/tenant-archive-admission.helper.ts:72` (`now = new Date()`) reached by ~10 specs (`academic-years-compat`, `calendar-tools`, `mfa-policy.guard`, ...) | Whether any fixture carries an archive state with a fixed date was not checked. |
| `supabase/migrations/tests/*` (196 files, in-process SQL) | Only the timetable, admission, release-authority and transport files were read. Their SQL either has no `now()` comparison against the fixture date or builds the date from `now()` (`timetable_versions.test.mjs:499` uses `now() + interval '30 days'`). The other files were not read for a trigger that compares a fixed date to `now()`. |
| `apps/portal/src` | Checked the 35 portal tests whose imports reach a wall-clock comparison and the specific components (ExitScheduler, DepartmentDelegations, TransferHandoverPacketPage, story `publishBlockers`). `DepartmentDelegations.tsx:97` flips a badge label on `end_date: '2026-12-31'` (test at `DepartmentDelegations.test.tsx:44`), but no assertion reads the badge, so it does not fail. Components whose tests I did not find by name (`DraftPostingForm`, `MentorshipReviewDialog`, `OfferWaitlistPanel`, `AlumniConsentRecordView`) were not examined. |
| `apps/flutter/test` | See SAFE table. The Flutter suite looks already swept (the 2026-11-26 failure was the last one). The scan is name- and keyword-based; a test that builds an object from a fixed date and reaches `DateTime.now()` through a provider default I did not list would be missed. |

## UNSURE: decisions

| item | decision | basis |
|---|---|---|
| `us-04-4-capacity-reservation.spec.ts` (`RELEASED_AT`) | SAFE | `RELEASED_AT` is passed to `releaseOfferReservation` and to the display-state signals as data. The `retention_expires_at: { gt: new Date() }` query is in `admissions-application-query-helper.ts` (lead followups) and the spec does not call it. Passes with the process clock shifted to 2030. |
| `subscription-cron.controller.spec.ts`, `subscriptions/lifecycle/saas-*.spec.ts` | SAFE | The cron controller mocks `handleExpiration`; the lifecycle specs do not compare their 2027-2028 dates with the clock. 25 suites, 147 tests pass unshifted and shifted to 2030. |
| `tenant-archive-admission.helper.ts` consumers | SAFE | 33 suites (job-drain, archive-effect-wiring, supabase guard, sync, queues, ...) pass shifted. The one failure in that set, `sync-upsert.service.spec.ts`, was the attendance-date bomb above, not the archive check. |
| `supabase/migrations/tests/*` | SAFE for the 37 files that use `now()`/`current_date` and a 2026-2029 literal and run in process; NOT RUN for `bpa_transport.postgres.test.mjs` and `r124_finance_writer_lock_concurrency.test.mjs` (they need `BPA_TRANSPORT_POSTGRES_URL` / `R124_POSTGRES_URL`, a real Postgres) | PGlite `now()` follows the shifted `Date`; all 37 pass with the clock at 2030-01-01. The other 150 files have no `now()` and were not run. |
| `apps/portal/src` | one bomb (above); the rest SAFE | `OfferWaitlistPanel`, `MentorshipReviewDialog` and `DraftPostingForm` have no test that reaches them with a fixed date; the four `AlumniConsentRecordView` tests were run shifted (only FR-012 failed). `DepartmentDelegations` was not re-run. |
| `apps/flutter/test` | NOT RE-CHECKED | not run here (no Flutter tooling allowed in this job). |

## SAFE (checked by reading; the date is data or the clock is injected)

| file:line | fixed date | why safe |
|---|---|---|
| `backend/src/teacher/FR-002.assignment-expiry.spec.ts:12,99` | `TODAY = 2026-11-10`, `2027-07-30` | `startOfTenantLocalDay` is `jest.mock`ed and returns `TODAY`. |
| `backend/src/attendance/tertiary-exceptions.service.spec.ts:20`, `feature-86-us-row-proofs.spec.ts:32`, `tertiary-activation-evidence-record.service.spec.ts:16` | `now = 2026-11-10` and 2027 expiries | `now` passed to every call. |
| `backend/src/staff/employment-relationships-exit.service.cov.spec.ts:7` | `FUTURE = 2026-12-01` | `NOW` is passed (lines 133, 143). |
| `backend/src/tenancy-lifecycle/commercial-offer.cov.spec.ts:16` | `valid_to 2026-12-31` | only `createDraft` is called; it compares `valid_to` with `valid_from`, not with now. |
| `backend/src/library/library-routes-fr-001.spec.ts:122`, `library-licences.service.cov.spec.ts:58,123` | `2030-01-01`, `2026-12-01` | DTO-validation or stored data; the `expires_at <= Date.now()` seat check (`library-licence-seats.service.ts:54`) is not exercised with these values. |
| `backend/src/misc/misc-ip-whitelist.service.spec.ts:216`, `misc-security.service.spec.ts:163,179` | `2026-12-31`, `2027-01-01` | `create` is called on a Prisma mock; the date is only checked to be a `Date`. `check()` (which uses `now`) is not given these dates. |
| `backend/src/alumni/alumni-self-consent.service.spec.ts:58` | `window_end 2026-12-31` | ports are `jest.mock`ed; the call is a delegation check. |
| `backend/src/grades/transcript-official-record-fr015.spec.ts:71` | `retrieval_expires_at 2026-12-10` | the spec covers issuance writes; `now >= retrieval_expires_at` lives in `transcript-retrieval.service.ts`, not called here. |
| `backend/src/attendance/dto/attendance-session.dto.spec.ts:13`, `attendance-record-update-day.spec.ts:39`, `attendance.service.spec.ts:354`, `attendance-sessions.service.spec.ts:241`, `attendance-write-authz.helper.spec.ts:38` | `2026-03-20`, `2026-08-15` | `jest.useFakeTimers().setSystemTime(..)`. |
| `backend/src/sync/dto/sync-push-attendance.dto.spec.ts:25` | none (relative `yesterday`) | built from now. |
| `backend/src/attendance/attendance-correction.controller.response-shape.spec.ts:41` | `committed_at: new Date()` | relative to now. |
| `backend/src/lms/lms-forums.service.spec.ts:288` | `D = 2026-01-02` | appeal window is checked against the transition's real `created_at`; the spec passes today (2026-12-03) with a 14-day window, so the fixed `D` is not the compared value. |
| `backend/src/admissions/us-04-5-offer-issue-and-response.spec.ts:330`, `fr-006-admission-offer.spec.ts:224`, `fr-007-offer-response.spec.ts:332` | `2099-12-15` | far future by design. |
| `backend/src/timetable/BP-0515.exception-proof.spec.ts:27`, `timetable-version-exception.*.spec.ts:28,32` | `2099-01-31` | far future by design. |
| `supabase/functions/_shared/import-row-validation_test.ts`, `bulk-create-users/user-validation_test.ts` | `2027-01-01` | the tenant day is passed in. |
| `supabase/migrations/tests/timetable_versions.test.mjs:499` | none | `now() + interval '30 days'`. |
| `supabase/migrations/tests/admission_offers.test.mjs:76`, `admission_offer_expiry.test.mjs:63`, `admission_capacity_reservations.test.mjs:71` | `2026-12-31`, `2026-11-10`, `2026-12-15` | stored and read back; the migration SQL has no `now()` comparison against these columns. |
| `supabase/migrations/tests/release_authority_control_plane.test.mjs:67,293` | `2026-01-01Z .. 2027-01-01Z` | I searched the release-authority migrations for a comparison of `effective_to` with `now()` and found none. |
| `scripts/check-security-txt-expiry.test.mjs:11,26-35,44-47` | `NOW = 2026-11-30`, `2027-04-01` | clock injected. |
| `scripts/feature-80-fr-012-scanner-evidence.test.mjs:16` | `NOW = 2026-11-12` | clock injected. |
| `scripts/test-evaluate-recovery-rehearsal.FR-002.mjs:74` | `now: 2026-12-17` | clock injected. |
| `apps/flutter/test/core/auth/adr012_run_native_sign_out_test.dart:28,81`, `f8_auth_notifier_sign_out_test.dart:30,113` | `_issuedAt 2026-11-28`, `2026-11-20` | `logoutClockProvider.overrideWithValue(() => _issuedAt)`. |
| `apps/flutter/test/core/api/bp_file_transfer_rows_test.dart:24-27`, `feature26_flutter_rows_test.dart:371` | `2026-11-12T10:05Z` | `usableAt(at)` takes the instant as an argument; the second is a `toString` check. |
| `apps/flutter/test/features/files/fr_007_capability_custody_test.dart:187` | `DateTime(2030)` | `toString` check only. Line 53 uses `DateTime.now().add(10 min)`. |
| `apps/flutter/test/features/timetable/timetable_freshness_test.dart` | `2026-11-10` | `now:` passed to every call. |
| `apps/portal/src/pages/alumni/success-stories/__tests__/US-45.6.test.tsx:61-62` | `2099-01-31`, `now = 2026-11-12` | clock injected into `publishBlockers`. |
| `apps/portal/src/tests/components/settings/PlanBar.test.tsx:101-116` | `renewalDate 2026-12-31` | rendered as text only (`PlanBar.tsx:43`). |
| `apps/portal/src/components/staff/employment/ExitScheduler.tsx:82` and tests `FR-006/FR-007` | `2027-02-01` | `effective_at` appears in a mock response that is displayed; the "must be now or later" check is not triggered by a typed fixed date. |

## Proposed mechanical check (not built)

Name: `check-test-clock-hygiene`, a review-time lint over test files.

Rule: report a test file when ALL of these hold:

1. it contains a fixed date literal at or after (today - 1 year), matching
   `20(2[6-9]|3\d)-\d\d-\d\d`, `new Date('20..')`, `DateTime(.utc)?(20..`, or an
   epoch literal of 10 or 13 digits starting `17`/`18`/`19`; and
2. it passes none of the injection markers: `useFakeTimers`, `setSystemTime`,
   `fakeAsync`, `withClock`, `now:`, `wallClock:`, `clock:`, `overrideWithValue(` on
   a `*Clock*` provider, a `NOW`/`now` const used as a call argument; and
3. a source file it imports (two hops, relative and `@/` imports) contains a
   wall-clock read in a comparison (`Date.now()`, `new Date()`, `DateTime.now()`,
   `now = new Date()` as a default parameter) next to `<`, `>`, `gt:`, `lt:`,
   `isBefore`, `isAfter`, or a TTL/expiry name.

Wire it as a ratchet like `.semgrep-baseline`: the count may only fall, and a new
hit fails the pull request. The prototype used in this sweep (steps 2 and 3 above,
about 150 lines of Python) found the 8 bombs and about 90 files to read, which is
a workable review load.

Cheaper secondary rule that needs no import graph: forbid a fixed date literal
in the same line as `expires_at`, `valid_to`, `valid_until`, `lease`, `deadline`,
`retention` unless the file contains an injection marker. It catches rows 2, 4, 5,
6, 7 and the Flutter incident shape.

Expected false positives:

- A date that is only data (echoed, stored, rendered, DTO shape checks). This is the
  large majority; condition 3 is what keeps them out. Without condition 3 expect
  roughly 2,400 files.
- Default-parameter clocks that are overridden in a way the marker list does not
  recognise (a helper such as `payroll-test-fixture.ts` that fixes the clock for
  many specs). Mitigation: allow a file-level `// clock: injected via <helper>`
  annotation, reviewed like an `eslint-disable` would be.
- Past-only dates in "must be expired" tests (`PAST`, `2001-01-01`). These are safe
  forever; the rule should skip a date that is the argument of a name containing
  `PAST`, `expired`, `old`, or is before today minus one year.
- Far-future sentinels (`2099-..`). Skip years 2090 and later.
- Calendar arithmetic tests (`shiftCalendarDay('2026-12-31', 1)`, DST dates such as
  `2027-03-28`) where no wall clock is involved. Condition 3 removes them unless the
  imported module also reads the clock for something unrelated.
- Misses (false negatives): clocks reached through Nest dependency injection or a
  module-level singleton, a PAST date combined with a long TTL (the Flutter shape:
  fixed date plus `Duration(days: 7)`), and SQL `now()` compared with a fixture
  inside a trigger. The SQL case needs a separate check over
  `supabase/migrations/tests/*` and the migration functions.

## Not done

- No fix was applied to any test. The brief was a reading job and the machine was
  running a full gates run.
- Dart classes with an injectable clock were matched by name to tests that pass
  `clock:` / `wallClock:` / `now:`; tests that pass a clock under another
  parameter name would be misread as not injecting. None of the unmatched ones
  turned out to be a bomb.
