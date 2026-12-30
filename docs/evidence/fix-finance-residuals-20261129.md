# Finance residuals, triage rows 65, 77, 91a, 92d (2026-11-29)

Source: `w-triage-open-findings-b-1129/docs/evidence/triage-open-findings-b-20261129.json`
(entries with line 65, 77, 91 part a, 92 part d). Clause ids below are existing
ids or NEW-CLAUSE; no clause id was added.

## Row 65: increment_usage_counter writes count_value only

- Still true on this tree: yes. `supabase/migrations/20260709130000_increment_usage_counter.sql`
  inserts and updates `count_value` only; `backend/src/platform/platform-quota-breaches.helper.ts`
  reads `qc.current_value`; the only other writer (`entitlements-quota-usage.helper.ts`, R78)
  already adds the same increment to both columns.
- Clause: NEW-CLAUSE (closest: INV-AUTHZ-020 metering boundary). General text: "Every
  writer of a usage counter MUST advance every column a reader of that counter
  consumes, by the same increment, in one atomic statement; a counter column a
  reader trusts and no writer advances is a silent zero."
- Decision (spec comment in the migration): the two columns stay EQUAL for counters
  written through the increment paths, matching the R78 backend writer.
- Test: `supabase/migrations/tests/r124_usage_counter_current_value.test.mjs`,
  title "R65 increment_usage_counter adds to count_value AND current_value on insert and conflict"
  (PGlite; also: signature and SECURITY DEFINER unchanged; superseded function leaves
  current_value 0).
- Fix: NEW `supabase/migrations/20261129120400_usage_counter_current_value.sql`
  (CREATE OR REPLACE, same signature, SECURITY DEFINER, search_path, grants).
- Siblings swept: only `increment_usage_counter` and the backend helper write
  `usage_counters` increments (grep of migrations, functions, backend/src).
  The edge callers (send-whatsapp, ai-*) pass through the RPC and need no change.
- Mutation: old function body put back, then restored (lines in the final report).
- Gates: `node scripts/check-migration-rls.mjs` and `check-migration-review.mjs` PASS (no new table).
- Wire shape: none.
- Open question: existing rows written by the old function keep `current_value = 0`
  (task: no change to existing rows beyond the test). Candidates: (a) leave, rows are
  per-month and age out (cost: current-month edge-metered counters under-report
  until month end); (b) a one-off backfill `current_value = count_value` where
  `current_value = 0` (cost: a data migration needing owner review, wrong if billing
  ever wrote its own `current_value`).

## Row 77: school-fee M-Pesa initiation (parts a, b, c)

### a. No admission, Safaricom fallback host
- Still true: yes. `financial-mpesa.service.ts` had
  `callbackUrl: this.mpesaCallbackUrl || \`${baseUrl}/callback\`` and no admission
  before the gateway read, the reservation row or the Daraja call.
- Clause: features/feature-55 FR-001 (BP-BLUEPRINT-0411-PROVIDER-CALLBACK-001); no
  INV id is cited by the row, NEW-CLAUSE text: "A provider initiation MUST be refused
  before any row or outbound call unless the callback destination that will
  receive its outcome is an admitted one; no default host may stand in."
- Test: `backend/src/financial/financial-mpesa-callback-admission.row-77.spec.ts`
  (7 refusal cases: unset, empty, blank, http, not a URL, both Safaricom hosts;
  each expects the 503 `MPESA_NOT_CONFIGURED`, zero fetch, zero gateway read,
  zero charge validation, a Proxy prisma never touched; one admitted-URL case).
- Fix: `financial-mpesa-callback-admission.helper.ts` (shape admission: https, a
  hostname, not `*.safaricom.co.ke`) called first in `initiateMpesaPayment`; the
  fallback is gone. `financial-mpesa.service.ts` is 191 lines (cap 200).
  `financial.service.spec.ts` default ConfigService stub now supplies an https
  callback URL (fixture only; no assertion removed; 538 tests in src/financial and
  subscription-mpesa pass).
- Subscription M-Pesa unchanged (not touched).
- Open question (product, no document decides it): the helper admits by SHAPE. It
  does not prove MPESA_CALLBACK_URL names an admitted BrightPath callback route,
  because no school-fee M-Pesa callback contract is admitted (O-55-6 says the legacy
  Edge target is never deployed). Candidates: (1) keep shape admission (cost: a
  correctly-shaped but wrong URL still sends); (2) refuse school-fee M-Pesa
  initiation always, like subscription M-Pesa, until a contract is admitted (cost:
  school-fee M-Pesa is off in every environment); (3) require the URL to match a
  catalogue-registered callback path plus secret like
  `secretBearingCallbackUrl` (cost: needs the callback route and secret scheme
  designed first).

### b. Other initiation paths, admission before side effect
All five were traced; each already admits before any row or outbound call. One
spec each now proves it (and a mutation removing the admission fails the SMS and
card specs):
- card: `backend/src/finance/finance-card-initiation-admission.row-77b.spec.ts`
  (`admitCollect` precedes `reserveInvoicePaymentAttempt` and the intent call).
- SMS: `backend/src/communication/sms/sms-admission-before-effect.row-77b.spec.ts`
  (`admitSms` precedes the budget lock, any row and the provider send).
- WhatsApp: `backend/src/communication/whatsapp/whatsapp-admission-before-effect.row-77b.spec.ts`
  (the disabled adapter refuses with 503, no fetch).
- push: `backend/src/notifications/notification-push-admission.row-77b.spec.ts`
  (unconfigured channel rejects before any token read or FCM call).
- email: `backend/src/communication/email/email-admission-before-effect.row-77b.spec.ts`
  (no effect context or no boundary bound: non-delivery, no fetch, no database).
- Open question: push has no provider-decision (catalogue) admission once Firebase
  credentials exist; only configuration gates it. Candidates: (1) accept
  configuration as the gate for the wake-hint push (feature 26 FR-027: no content
  leaves) (cost: none now); (2) add a catalogue operation and decision for push
  (cost: a new operation identity, evidence and a profile row).

### c. Raw parsers for the other callback prefixes
- Still true: yes. `app-setup.ts` mounted plain `express.raw` (inflate default true,
  parser answers 413/415/400) on `/integrations/callbacks`, `/payments/providers`
  and `/integrations/video/webhooks`; only the communication prefix used
  `inflate:false` and the uniform refusal.
- Clause: features/feature-55 FR-002 ("MUST NOT reveal which check failed").
- Test: `backend/src/app-setup-callback-raw-parser.row-77c.spec.ts`, over HTTP through
  the real `configureApp` (3 routes x exact bytes, oversized, Content-Encoding; plus
  receipts routes keep JSON). 6 of 10 failed before the fix.
- Fix: shared `common/provider-callback-raw-parser.helper.ts`; the communication helper
  now delegates to it (same exports); `app-setup.ts` uses it for the three prefixes
  (mount count and order unchanged, `app-setup.spec.ts` passes).
- Verifying services already refuse a missing body uniformly (video: `bodyOk`;
  payment providers: `Buffer.isBuffer`; integrations: `verifyProviderCallback`).
- Wire shape: no schema change; HTTP behaviour: an oversized or encoded callback body
  is no longer answered 413/415 by the parser but by the service's normal refusal.

## Row 91a: finance-collection / finance-adjustments named sibling school

- Still true: partly. The guards derive scope from grants and never read a named
  school (existing `finance-collection-scope.fr-001.spec.ts` asserts the forged names are
  ignored). The open part was that no spec proved each handler that accepts a school
  refuses a sibling. A mirror of `SchoolCapabilityGuard`'s refusal was tried and
  reverted: it contradicts that existing FR-001 contract test (resolves true with forged
  names), which may not be edited.
- Decision recorded in the guard comment: derivation suffices; each handler that
  names a school refuses or narrows it before any database access.
- Clause: INV-TENANCY-002 and ADR-006 (a grant in one school never reaches a sibling).
- Tests: `finance-collection-named-school.row-91a.spec.ts` (guard derives; due-policy
  record and current, fee-item create, supersede, list, ledger reconciliation) and
  `finance-adjustments-named-school.row-91a.spec.ts` (principal ignores a named sibling;
  no feature-18 request DTO declares a school field).
- Siblings swept: every `*.dto.ts` under finance-collection and finance-adjustments
  naming `organization_id`/`school_id`; other `organizationScope =` guards outside these
  modules were not changed (finance-student-record narrows to a record-derived school
  after RolesGuard's named-school check).
- Mutation: removing `assertSchoolInScope` (fee create, due-policy record/current) and the
  reconciliation refusal fails 5 of 7.
- Wire shape: none.

## Row 92d: finance-writer-callgraph fails 2 of 21 under load

- Still true: yes, with a different cause than recorded. Run alone on a loaded host
  (own PostgreSQL 17 from Homebrew, whole migration chain replayed, same jest-integration
  config as the runner, no docker): `Tests: 2 failed, 19 passed, 21 total` (685 s). Both
  failures are "Exceeded timeout of 60000 ms for a hook" in `beforeEach(resetFixture)`:
  the fixture TRUNCATE ... CASCADE over the whole schema (2 to 6 s idle, tens of seconds
  loaded). No product `$transaction` option is involved, so no product code changes.
- Choice: the hook alone gets a 300 000 ms budget (`RESET_FIXTURE_HOOK_TIMEOUT_MS`); every
  case keeps the config timeout and all assertions are untouched. The call graph is still
  proven because every case still runs the production writers and asserts their exact
  state; only the fixture reset's wait is longer. Duration reported separately: full
  file 789 s under load, 21/21.
- Clause: INV-MONEY-011/015, INV-CONC-001 (the spec's own header).
- Mutation: hook budget 1 ms fails the case; restored passes.

## Checks run
tsc (build config) 0 errors, prettier and eslint --max-warnings=0 clean on every changed
backend file, vacuous ratchet PASS, spec traceability PASS, gitleaks no leaks,
migration RLS and review gates PASS.

Semgrep invariants ratchet: FAIL with 3 findings, all
`brightpath-no-empty-identity-coercion` in `backend/src/sync/sync-record-delete-scope.helper.ts`
(lines 39, 60, 84). That file is not touched by any commit of this job (it arrives with the
base commit dac8036f68), and no changed file of this job has a finding. Not fixed here
(outside the four rows); the CTO must route it.

Local PostgreSQL 17 (Homebrew binaries, own temp data dir on port 55432, stopped after
use) replaced the docker runner for row 92d; the Supabase stack and docker were not used.
