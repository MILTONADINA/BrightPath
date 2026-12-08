# BrightPath: Platform Invariants Specification

> The normative, clause-addressable rules the audit loop enforces. Status:
> **Active — this is the loop's source of truth, not a summary of it.** Enforced
> by: `scripts/check-spec-traceability.mjs` (gate `[41]`) Related:
> [SECURITY_SPEC.md](SECURITY_SPEC.md) ·
> [API_DESIGN_SPEC.md](API_DESIGN_SPEC.md) · [UX_SPEC.md](UX_SPEC.md) ·
> [../../../CLAUDE.md](../../../CLAUDE.md)

---

## Why this file exists

For 119 rounds the audit loop worked defect-first: find a bug, fix it, write a
regression test, move on. That found a great deal, but it has three failure
modes this document exists to close.

1. **A fix with no rule behind it fixes an instance, not a class.** Round after
   round re-found the same shape in a new file, because nothing wrote the shape
   down in a form the next round could search for.
2. **A gate with no rule behind it cannot be reviewed.** Forty-two gates
   accumulated as a pile of individually sensible checks. Nothing said which
   guarantee each one exists to protect, so nobody could tell a weakened gate
   from an intentionally narrowed one.
3. **A rule with no gate behind it is a good intention.** The invariants in
   CLAUDE.md are correct and were still violated dozens of times, because prose
   in a rules file is not a check.

Spec-driven development closes the loop in both directions: **no fix without a
clause, no gate without a clause, and every clause states what enforces it or
admits that nothing does.**

---

## How the loop uses this spec

Every round runs `DETECT → CLASSIFY → SPECIFY → FIX → VERIFY → RECORD`.
`CLASSIFY` and `SPECIFY` are the spec-driven additions.

**DETECT** — unchanged. Angles sweep the monorepo and produce candidate findings
with quoted code, quoted reachability, and a concrete failure.

**CLASSIFY** — every verified finding MUST name the clause it violates. A
finding that matches no clause is not thereby invalid; it is a **spec gap**, and
it is recorded as `NEW-CLAUSE` with a proposed normative statement.

**SPECIFY** — a `NEW-CLAUSE` finding gets its clause written into this file
**before or in the same commit as** its fix, never after. The clause states the
general shape, not the instance. If the general shape is mechanically checkable,
the round writes the check too and the clause cites it; if it is not, the clause
says `UNENFORCED` and the debt is visible and counted.

**FIX** — the fix satisfies the _clause_, not merely the reported instance. When
a clause is added, the round MUST also sweep for the clause's other violations,
because the reason the clause exists is that one instance was found and the rest
were not.

**VERIFY** — the regression test is mutation-proven: revert the fix, watch the
new test fail, restore, watch it pass. That mutation IS the conformance proof
for the clause, and the clause cites the test.

**RECORD** — the round entry in `scripts/masterpiece/state.json` carries a
`spec_clauses` list (clause id per finding) and `spec_clauses_added`.

### Rules of the spec itself

- A clause is **normative**: it says MUST or MUST NOT, about a general shape.
- A clause is **stable**: ids are never renumbered or reused. A retired clause
  is marked `SUPERSEDED BY <id>`, never deleted — the loop's history refers to
  it.
- A clause is **falsifiable**: it names the observation that would prove a
  violation.
- A clause is **justified**: its `Why:` field names the concrete risk or
  evidence that makes the rule worth its enforcement cost.
- `Enforced by:` is a promise the traceability gate checks. It resolves to a
  gate number that exists in `scripts/ci-local-gates.sh`, a file path that
  exists on disk, or the literal `UNENFORCED`.
- **Weakening a check requires editing its clause.** That is the point: a
  narrowed gate becomes a visible change to a normative statement rather than a
  quiet edit to a shell script.

---

## Clause index

| Domain        | Prefix         | Subject                                       |
| ------------- | -------------- | --------------------------------------------- |
| Truth         | `INV-TRUTH`    | what the product shows a user must be true    |
| Money         | `INV-MONEY`    | amounts, currencies, provider units           |
| Time          | `INV-TIME`     | calendar days, instants, timezones            |
| Tenancy       | `INV-TENANCY`  | tenant and organization isolation             |
| Authorization | `INV-AUTHZ`    | who may do what                               |
| Contract      | `INV-CONTRACT` | agreement between two surfaces                |
| Concurrency   | `INV-CONC`     | two writers, one truth                        |
| Storage       | `INV-STORAGE`  | externally stored bytes and mutation outcomes |
| Structure     | `INV-STRUCT`   | the shape of the codebase itself              |
| Security      | `INV-SEC`      | secrets, headers, guards                      |
| Verification  | `INV-VERIFY`   | the integrity of the checks themselves        |
| Scale         | `INV-SCALE`    | capacity of the shared request path under load |

---

## INV-TRUTH — what the product shows a user must be true

### INV-TRUTH-001 — An error MUST NOT be rendered as data

**Applies to:** backend, portal, flutter, edge

**Normative:** A failed read MUST
NOT be presented as a genuine empty result, a zero, or any other
legitimate-looking value. An error state MUST be visually and structurally
distinct from a genuine empty state.

**Falsified by:** a catch that returns
`[]`/`0`/`null` into a render path; a query whose `error` is never read; a 200
response emitted from a failure branch.

**Why:** the highest-frequency defect
class in the loop's history — seen 29+ times. A parent was told their child had
no department, a student was shown "Attendance Rate 0%", and an operator was
shown an empty support queue, all during outages.

**Enforced by:** gate `[8]` — `.claude/semgrep/brightpath-invariants.yml`
`brightpath-no-error-returned-from-query-loader` rejects a React Query loader
that answers its own failed read with `[]`, `0` or `null` instead of letting the
error reach the error state, and `brightpath-no-success-false-200-in-controllers`
rejects a controller that answers a failure with HTTP 200. Both rules carry
positive and negative fixture canaries — including a 404-shaped branch that DOES
read the error and must stay out — plus a live mutation proof in
`scripts/test_brightpath_semgrep_rules.py`. Behavioural and mutation coverage for
authoritative finance aggregates and their loading/error render states:
`apps/portal/src/tests/hooks/useAdvancedAnalytics.test.ts`,
`apps/portal/src/tests/components/finance/FinanceStats.test.tsx`, and
`apps/portal/src/tests/components/finance/FinanceSummaryCards.test.tsx`, plus
fail-closed invoice-page wire validation in
`apps/portal/src/tests/lib/api/invoice-list-pages.test.ts`. Backend finance
summaries reject internally inconsistent negative balances instead of emitting
a schema-shaped success, as proved by
`backend/src/finance/invoice-stats.helper.spec.ts` and
`backend/src/finance/invoices-analytics.service.spec.ts`. The onboarding
profile-status read answers a database failure with an error, not with the
unassigned-profile body, as proved by
`backend/src/onboarding/onboarding.controller.spec.ts` ("surfaces a database
error instead of 200 nulls", INV-TRUTH-001); the portal
tenant poller keeps polling through that error (`apps/portal/src/tests/lib/api/setup.test.ts`).
The usage-meter write path refuses a failed counter write with an error rather
than a 2xx success, as proved by
`backend/src/finance/finance-tenant-billing-refusal.spec.ts` and
`backend/src/finance/billing.controller.spec.ts`.

### INV-TRUTH-002 — A displayed figure MUST be derived from the viewer's data

**Applies to:** portal, flutter

**Normative:** A number, label, or status shown
to a user MUST be computed from that tenant's data. A hardcoded constant MUST
NOT stand in for a measurement, and a placeholder MUST be visibly a placeholder
(an em dash, "coming soon"), never a plausible value.

**Falsified by:** a
literal in a stat card; a fallback that substitutes a plausible default for an
absent measurement.

**Why:** "Periods: 8" on an empty timetable, "Avg. Progress
0%", a hardcoded faculty name, "Programs: 0", and a transport tile that always
printed KES 0.

**Enforced by:** gate `[8]` — `.claude/semgrep/brightpath-invariants.yml`
`brightpath-no-literal-figure-in-stat-display` rejects a numeric or numeric-string
literal passed to the measured value of a stat/metric/summary display
(`value`, `count`, `total`, `amount`), which is the clause's own falsifier: a
literal in a stat card. Its canary set includes the legitimate neighbour — a
value derived from `students.length` — which must stay outside the rule, and
`scripts/test_brightpath_semgrep_rules.py` mutation-proves the rule can fail.

### INV-TRUTH-003 — A user-visible control MUST have a real effect

**Applies to:** portal, flutter

**Normative:** Every interactive control MUST be
traceable to an effect. A control with no effect MUST be removed or disabled
with a stated reason, never left looking operable.

**Falsified by:** state
captured by a control and read by nothing.

**Why:** an inert registrar search
box, a platform revenue range selector that filtered nothing, an attendance Undo
with an empty callback.

**Enforced by:** gate `[8]` — `.claude/semgrep/brightpath-invariants.yml`
`brightpath-no-effectless-control-handler` rejects a rendered control whose
`on*` handler is an empty function, the shape that leaves a control looking
operable with no effect; `apps/portal/src/tests/pages/admin/DataImport.test.tsx`
pins the removal it prompted (the standalone import page no longer hands the
step a no-op skip handler, while `onNext` still reaches it). Removal of a
delivery “Retry” control
whose endpoint only changed local status without scheduling delivery is covered
by `apps/portal/src/tests/components/communication/MessageDeliveryStatus.test.tsx`.
Removal of the bank OAuth, account-type, and opening-balance controls whose
contracts were explicitly unavailable or discarded is covered by
`apps/portal/src/tests/components/finance/ConnectBankAccountDialog.test.tsx`
and `apps/portal/src/tests/components/finance/ManualEntryTabContent.test.tsx`.
Removal of the unimplemented bank-feed sync and transaction controls is covered
by `apps/portal/src/tests/pages/finance/BankAccountsPage.test.tsx`. Removal of
unimplemented platform operations and API-key issuance/regeneration controls is
covered by `apps/portal/src/tests/routes/published-capability-truth.test.ts` and
the retained legacy cleanup/read-only diagnostics are covered by
`apps/portal/src/tests/pages/admin/APIKeysManagement.test.tsx` and
`apps/portal/src/tests/pages/platform/ApiKeysManagement.test.tsx`.
Repository-wide control-to-effect coverage remains detection-only.

### INV-TRUTH-004 — A capped response MUST NOT be read as complete

**Applies to:** backend, portal, flutter, edge

**Normative:** A server-side cap
(`take`, `limit`, a page size) MUST NOT be treated as authoritative emptiness or
totality. Completeness MUST be explicit — `meta.hasMore`, `meta.total`, or a
cursor the caller follows to exhaustion.

**Falsified by:** a `.limit(N)` whose
result is then summed, counted, or diffed as if it were the whole set.

**Why:**
seen 7+ times; most recently report queries truncating at 500 rows and Flutter
grade histories silently stopping after page one.

**Enforced by:** `scripts/scan-capped-result-completeness.mjs` at gate `[5a]`
(all four application surfaces, exact-fingerprint debt ratchet, corpus floors,
parser self-tests, and tracked-source mutation proof); gate `[5]` separately
rejects unbounded Prisma reads, with a documented marker for the cases where
completeness is required. The workflow implementation and its mutation proof
are also covered by `scripts/code-quality-subgates.py` and
`scripts/test_code_quality_subgates.py`. Regression specs for capped reads
whose completeness is made explicit: `backend/src/attendance/attendance-read-contract.spec.ts`
(attendance session list `meta.hasMore`; bulk entry response returns every
requested record x student pair).
`scripts/test_code_quality_subgates.py`. The onboarding invitation list and the
onboarding-state read return one cursor page with `meta.total`/`hasMore`, proved
by `backend/src/onboarding/onboarding-otp.service.spec.ts` and
`backend/src/onboarding/invitations-list-pagination.spec.ts`. The bounded student record reads
(certificates, achievements, transcript history) return `{ data, meta }` pages
whose `meta.hasMore` / `meta.nextCursor` are proven by
`backend/src/students/students-read-bounds.spec.ts` and
`backend/src/students/students-transcript.service.spec.ts`. Academic list completeness regression
specs: `backend/src/academic/research-projects.service.spec.ts`,
`backend/src/academic/program-enrollments.service.spec.ts`,
`backend/src/academic/courses.service.spec.ts`,
`backend/src/academic/terms.service.spec.ts`, and
`backend/src/academic/academic-timetable-init.service.spec.ts`. The class-materials page contract
(`GET /academic/materials`: bounded page, exact `meta.total`, cursor followed to
exhaustion) is pinned by `backend/src/academic/academic-class-materials-pagination.spec.ts`. The `GET /users` directory envelope
(bounded, newest-first, with a same-predicate total) and the profile-role sweep
keyset are regression-tested by `backend/src/users/users-directory-completeness.spec.ts`.

### INV-TRUTH-005 — A placeholder MUST NOT become persisted state

**Applies to:** portal, flutter

**Normative:** Seed, sample or example rows
rendered when a store is empty MUST be visibly non-persistent and MUST NOT be
written back on the first save. A screen that hydrates its editor with invented
rows and then persists the whole editor state has manufactured records the
operator never authored.

**Falsified by:** a component whose empty-state
fallback is a literal array, and whose save path writes the current state rather
than the user's edits.

**Why:** R120 — the platform Environment Variables page
displayed four invented variables when the store was empty and persisted them on
the first edit; the Email Templates manager did the same with four templates.

**Enforced by:** gate `[8]` — `.claude/semgrep/brightpath-invariants.yml`
`brightpath-no-seeded-editor-fallback` rejects an absent store answered with a
literal array of object rows (`saved ?? [{ ... }]` / `saved || [{ ... }]`), the
fabrication the R120 fix removed from the Environment Variables page (which now
reads `savedVariables ?? []`). An honestly empty store (`?? []`) is the negative
canary and must stay outside the rule, and
`scripts/test_brightpath_semgrep_rules.py` mutation-proves the rule can fail.

### INV-TRUTH-006 — A completeness fix MUST NOT become an unbounded materialisation

**Applies to:** backend, portal, flutter, edge

**Normative:** Where a capped
read is replaced to satisfy INV-TRUTH-004, the replacement MUST either aggregate
inside the database (groupBy/count/sum/raw GROUP BY) or carry an explicit
ceiling on the rows materialised that the request cannot exceed — and exceeding
that ceiling MUST be reported as an error, never silently truncated. An
exhaustive pager whose total is a function of a caller-supplied range or of
tenant size, with no ceiling and no streaming, trades a wrong answer for an
outage.

Authentication and registration option inventories are completeness reads, not
user-facing list pages. They MUST preserve every applicable credential while
using bounded owner/tenant-scoped database pages, the non-caller-widenable
materialization ceiling, and one stable database snapshot under INV-TRUTH-007.
A page limit MUST NOT silently remove an allowed or excluded credential.

**Falsified by:** a `for(;;)` cursor loop accumulating rows into memory
with no ceiling, reachable from a caller-widened range.

**Why:** R121 — R120's
own INV-TRUTH-004 sweep replaced attendance-trends' 10,000 row cap with an
unbounded pager on a 365-day tenant-wide read with a nested include. The
convention already existed: `EXPORT_MAX_ROWS` errors rather than truncating.

**Enforced by:** `scripts/scan-unbounded-materialization.mjs` (gate `[51]`)
classifies every condition-less loop on all four surfaces, asserts corpus and
pager floors, proves both positive and negative cases in `--selftest`, and
ratchets unbounded and silently-truncating shapes independently.
Passkey inventory completeness, scope, snapshot configuration, overflow and
later-page failures are covered by
`backend/src/auth/passkey-credential-inventory.helper.spec.ts`, with real option
generation exercised by `backend/src/auth/passkey-authentication.helper.spec.ts`
and `backend/src/auth/passkey-registration.helper.spec.ts`.
The actual cross-connection snapshot and tenant/owner predicates are exercised
by `backend/src/auth/passkey-credential-inventory.postgres.integration.spec.ts`,
separately floored by the owned PostgreSQL runner at gate `[17]`. This minimal
read-boundary fixture is not a full-schema migration or provider ceremony proof.

### INV-TRUTH-007 — A logical snapshot MUST be stable, complete, and authority-scoped

**Applies to:** backend, portal, flutter, edge

**Normative:** A result assembled
across pages, filters, cache reads, or asynchronous refreshes MUST bind one
stable source generation and the complete authority context that produced it.
Cache identity MUST include tenant, user, and organization where those values
affect visibility; a late older load MUST NOT replace newer authority; and
independently mutable pages or status buckets MUST NOT be installed or summed as
one authoritative snapshot unless mutation is detected and the read restarts.
Credential rotation or session re-confirmation for the same authenticated
identity MUST NOT by itself be treated as an authority transition. It MUST
compare a server-derived version covering the complete effective authority;
that version MUST include role-row provenance, the caller profile's tenant and
organization/school scope, and student-self plus guardian-student relationship
facts wherever those relationships authorize cached records;
an unchanged version preserves mounted observers and in-progress client state,
while a changed or unverifiable version invalidates them. A new-identity
sign-in, sign-out, cross-identity event, explicit profile-or-role update event,
or explicit authority refresh MUST still invalidate every prior-authority
observer, query, and mutation snapshot.
Known truncation and committed local rows MUST remain explicit until an
authoritative complete read reconciles them.

**Falsified by:** a same-tenant
school transfer reusing the prior school's cache; an older response overwriting
a newer cache generation; offset pages with different snapshot tokens replacing
a cache; a capped directory losing its `hasMore` state; or parallel status reads
being concatenated as one set; a same-user background token refresh erasing an
unsaved form even though the authority tuple did not change; or ADMIN@school-A
remaining on school-A snapshots after a remote same-role move to school B
because the refresh compared role names but not their organization provenance.
It is also falsified by an equal-role profile organization reassignment or a
removed guardian-child link preserving cached data from the old scope.

**Why:** R123 found all five shapes in Flutter
class, grade, clinic, message, timetable, security, and invoice reads. Each
could show a valid-looking but mixed, stale, incomplete, or cross-school result
even though every individual HTTP response was internally valid.

**Enforced by:** behavioral coverage in
`apps/flutter/test/core/offline/class_cache_pagination_test.dart`,
`apps/flutter/test/features/grades/data/grade_entry_snapshot_cache_test.dart`,
`apps/flutter/test/features/grades/providers/grade_entry_offline_snapshot_test.dart`,
`apps/flutter/test/features/clinic/clinic_completeness_contract_test.dart`,
`apps/flutter/test/features/clinic/clinic_student_directory_sync_test.dart`,
`apps/flutter/test/features/messaging/data/message_recipient_directory_test.dart`,
`apps/flutter/test/features/payments/data/payment_api_invoices_test.dart`,
`apps/portal/src/tests/lib/finance-authority-cache.test.ts`,
`apps/portal/src/tests/contexts/AuthContext.test.tsx`,
`apps/portal/src/tests/contexts/useSessionManager.test.ts`,
`backend/src/auth/current-user-authority.helper.spec.ts`,
`backend/src/events/events.gateway.spec.ts`,
`backend/src/financial/financial.service.spec.ts`, and
`backend/src/clinic-visits/clinic-visits.service.spec.ts` plus
`backend/src/students/students.service.spec.ts`. The users-directory profile-role
sweep (offset-free id keyset, complete snapshot under concurrent renames) is
covered by `backend/src/users/users-directory-completeness.spec.ts`. Edge report materializations are
covered by `supabase/functions/_shared/stable-keyset-read_test.ts` and
`supabase/functions/_shared/report-pagination-wiring_test.ts`: they bind one
request-start creation cutoff, advance a unique keyset, and publish only after
two consecutive complete passes match. Refund review pagination is covered by
`backend/src/finance/refund-list-generation.helper.spec.ts`,
`backend/src/finance/refunds-query-pagination.spec.ts`, and
`apps/portal/src/tests/lib/api/financial-refunds.test.ts`; these proofs bind the
generation to every mutable value emitted by a refund page and reject a mixed
continuation generation. Portal invoice pages and authoritative fee analytics
are covered by `apps/portal/src/tests/lib/api/invoice-list-pages.test.ts` and
`apps/portal/src/tests/hooks/useAdvancedAnalytics.test.ts`; they reject
malformed pages instead of installing them and do not combine independently
mutable overdue and collection reads into one snapshot. Backend invoice-page
generations are bound to every emitted scalar and relation by
`backend/src/finance/invoice-list-generation.helper.spec.ts`; complete student
statements and payment-plan schedules are exercised by
`backend/src/finance/finance-students.service.spec.ts` and
`backend/src/finance/payments.service.spec.ts` under one repeatable-read
transaction instead of publishing a partial or fabricated set.

### INV-TRUTH-008 — One analytics result MUST describe one documented cohort

**Applies to:** backend, portal, flutter, edge

**Normative:** Every total,
count, percentage, average, and breakdown presented as one analytics result MUST
use the same documented population and cutoff. A time window MUST bind one
cohort key (for example settlement day or invoice issue day) across all fields
that the client compares as parts of that result.

**Falsified by:** a collected
total filtered by invoice issue day beside a payment count and method breakdown
filtered by settlement day.

**Why:** R123 found the payment panel able to show
“Total Collected 0 — From 1 payment” beside a nonzero method chart for a January
invoice paid in March.

**Enforced by:**
`backend/src/finance/payment-analytics.helper.spec.ts` proves the invoice-issue
cohort on obligations, net settlements, method counts and timing, and proves the
displayed collected total is the exact sum of that same method query.
`apps/portal/src/tests/hooks/useAdvancedAnalytics.test.ts` proves the portal
does not splice a separately mutable overdue response into the authoritative
collection cohort.

### INV-TRUTH-009 — A failed user mutation MUST have a visible outcome

**Applies to:** portal, flutter

**Normative:** A state-changing action that
rejects MUST report the failure to the user while preserving enough input to
retry. Logging alone MUST NOT leave a rejected mutation indistinguishable from a
control that did nothing. A local validation rejection MUST also preserve the
input, expose the actionable field or form error, and prevent the mutation from
being sent. Error formatting MUST consume the installed validator's supported
issue contract and MUST NOT throw while handling an ordinary invalid input.
Tests MUST exercise real invalid values and assert the rejected result or
visible error; accepting either a rejection or an exception proves nothing.

**Falsified by:** a submit handler whose catch branch
only writes to a console, a mutation with no error state/toast while the
dialog remains open, or an invalid-input error handler that crashes or returns
an empty field-error map because it reads a removed validator property.

**Why:** R123 found communication draft and recipient
writes returning the Send button to idle with no indication that no message had
been dispatched. R124's real M-Pesa form test exposed a Zod error formatter
crashing on invalid credentials; shared validation tests explicitly tolerated
that crash, allowing green tests to preserve the wrong outcome.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/communication/CommunicationDialog.test.tsx`,
`apps/portal/src/tests/components/integrations/MpesaIntegrationCard.behavior.test.tsx`,
and `apps/portal/src/tests/lib/validations/index.test.ts`. The obsolete Zod
property shape is rejected by `brightpath-no-obsolete-zod-errors` in
`.claude/semgrep/brightpath-invariants.yml` (gate `[8]`); positive/negative
canaries and rule-removal mutation proof live in
`scripts/test_brightpath_semgrep_rules.py`.

### INV-TRUTH-010 — Production identity and destinations MUST be intentional

**Applies to:** portal, marketing, flutter

**Normative:** User-visible
production copy MUST use the canonical product name or an explicit tenant-brand
value. A production navigation, support, media, or contact destination MUST
resolve to an owned destination and MUST NOT retain a template domain,
placeholder URL, or superseded product identity.

**Falsified by:** shipping
`SchoolHub` after the product is named BrightPath, or linking a help action to
an `example.com` tutorial that does not exist.

**Why:** R124 found legacy
SchoolHub copy across the portal and a plausible help video control whose
destination was only a template placeholder.

**Enforced by:**
`apps/portal/src/tests/production-readiness/product-identity.test.ts`.

### INV-TRUTH-011 — Configuration ownership MUST match the control presented

**Applies to:** portal, flutter

**Normative:** A configuration control MUST
round-trip through the authoritative tenant contract, or be visibly disabled
with the actual deployment-owned value and an explanation of who can change it.
A local-only value MUST NOT be shown as tenant configuration and MUST NOT
produce a success acknowledgement.

**Falsified by:** an editable webhook
verification token or environment selector whose value is discarded on save
while the dialog reports success.

**Why:** R124 found tenant WhatsApp controls
for deployment-wide environment and verification-token values that neither the
DTO nor storage persisted.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/integrations/WhatsAppConfigDialog.test.tsx`.

### INV-TRUTH-012 — A compact indicator MUST distinguish unknown from zero

**Applies to:** portal, flutter

**Normative:** A badge, count, dot, icon, or
other compact status indicator MUST render a failed or not-yet-known read
differently from a successful zero. When a last confirmed value is retained, the
UI MUST identify it as stale or provide a retry affordance rather than silently
presenting it as current.

**Falsified by:** hiding an unread badge both when the
authoritative count is zero and when the unread-count request rejects.

**Why:**
R124 found the portal header turning notification outages into the same visual
state as a clean inbox.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/layout/AppHeader.test.tsx`.

### INV-TRUTH-013 — Compared analytics quantities MUST use compatible units

**Applies to:** backend, portal, flutter, edge

**Normative:** Quantities
combined into a ratio, percentage, utilization, or comparison MUST describe
compatible units and populations. A value labelled as bounded MUST remain within
its documented bounds for every accepted input; a different unit may be shown
only with a distinct label rather than reused as the denominator.

**Falsified by:** dividing loaned physical copies by catalog titles and calling the result
utilization, allowing one title with many copies to render 500%.

**Why:** R124
found library statistics comparing active copy loans with title count while
labelling both values as books.

**Enforced by:** behavioral coverage in
`backend/src/library/library.service.spec.ts` and
`apps/portal/src/tests/components/library/LibraryStatisticsTab.test.tsx`.

### INV-TRUTH-014 — Success MUST follow completion of the claimed effect

**Applies to:** portal, flutter

**Normative:** A user action MUST NOT report
success, close its retry surface, or discard its inputs until every fallible
stage needed for the claimed effect has completed successfully.
Promise-returning exporters and other client effects MUST be awaited so their
rejection remains observable to the initiating UI.

**Falsified by:** starting an
asynchronous workbook build without awaiting it, then showing an
exported-success toast and closing the dialog.

**Why:** R123 found fee exports
reporting success and clearing their filters before the workbook existed; a
rejected lazy import produced no file and could not reach the authored error
branch.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/fees/FeeProfilesTab.test.tsx`,
`InvoiceExportDialog.test.tsx`, and `PaymentExportDialog.test.tsx`.

### INV-TRUTH-015 — Unknown authoritative state MUST remain visibly unknown and non-actionable

**Applies to:** portal, flutter

**Normative:** A screen that reads authoritative
state before rendering or mutating it MUST distinguish loading, failure,
absence, and a successful value. Until the read succeeds, controls that would
persist, derive, or act on that state MUST be disabled or refuse the action with
an explicit explanation and a retry affordance. Literal defaults MAY initialize
a new record only after a successful absent result; they MUST NOT stand in for a
failed read.

**Falsified by:** rendering a failed MFA read as "Off"; allowing a
settings form seeded with defaults to overwrite an unread stored document; or
offering Save after a prerequisite directory rejected and was rendered as
genuinely empty.

**Why:** R124 found the same failed-read-to-default-to-write
chain in monitoring, school, notification-channel, validation, security, quota,
student-selector, plan-usage, and upgrade-plan screens.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/settings/MFAStatusCard.test.tsx`,
`apps/portal/src/tests/components/settings/SchoolSettings.test.tsx`,
`apps/portal/src/tests/components/settings/NotificationChannels.test.tsx`,
`apps/portal/src/tests/components/settings/ValidationSettings.test.tsx`,
`apps/portal/src/tests/components/settings/SecuritySettings.test.tsx`, and
`apps/portal/src/tests/components/settings/UpgradeRequestDialog.test.tsx`.

### INV-TRUTH-016 — A searched register MUST expose its searched population and completeness

**Applies to:** backend, portal, flutter, edge

**Normative:** Search over a
paginated or capped register MUST execute against the authoritative server-side
population and return enough metadata to state the number matched and whether
more results exist. A client MUST NOT search only its currently materialized
page and label a miss as authoritative emptiness.

**Falsified by:** filtering
the newest 100 audit events in the browser and printing "No activities found"
when an older matching row exists.

**Why:** R124 found the Audit Log search
presenting page-local absence as a tenant-wide answer, with no visible page or
total.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/settings/AuditLog.test.tsx` and
`apps/portal/src/tests/lib/api/audit-log-pagination.test.ts`.

### INV-TRUTH-017 — A measured or scheduled claim MUST come from its authority

**Applies to:** backend, portal, flutter, edge

**Normative:** A measured value,
version, rating, reset boundary, renewal, or other scheduled fact MUST be
rendered only when supplied or derived by the authoritative contract. A client
MAY omit an unknown claim, but MUST NOT invent a plausible value from a local
default, browser clock, or unrelated field.

**Falsified by:** assigning every
resource version `1.0` and rating `0`, or claiming that a quota resets at
browser-local month end when the server did not return the tenant billing-period
boundary.

**Why:** R124 found both plausible literals on shared resources and a
quota reset sentence synthesized from the viewer's calendar.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/resources/SharedResourceCard.test.tsx`,
`apps/portal/src/tests/hooks/useQuota.test.ts`, and
`apps/portal/src/tests/components/quota/QuotaWarningBanner.test.tsx`.

### INV-TRUTH-018 — Generated artifact claims MUST match their inputs and content

**Applies to:** portal, backend, edge

**Normative:** A generated or downloaded
artifact MUST receive the identity and scope inputs its UI claims to use, and
its surrounding copy MUST describe only content the generator actually produces.
Personalization, branding, role, or section claims MUST be removed until those
inputs affect the artifact.

**Falsified by:** always generating the teacher
guide while advertising a role-specific school-branded guide containing sections
absent from the PDF.

**Why:** R124 found the Settings guide invoking its
generator with no role or school input while making both personalization claims.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/settings/UserGuideSection.test.tsx` and
`apps/portal/src/tests/lib/user-guide-pdf.test.ts`. The backend report-card
PDF's printed score, letter and overall grade are derived from the same rounded
figure, proven by `backend/src/academic/report-cards/report-cards-grading-integrity.spec.ts`.

### INV-TRUTH-019 — An async-derived default MUST seed after its source succeeds

**Applies to:** portal, flutter

**Normative:** A recommended or preselected
default derived from asynchronous data MUST be installed after that data loads,
unless the user has already made a choice. The initial empty render MUST NOT
permanently freeze the selection, and a later refetch MUST NOT overwrite user
edits.

**Falsified by:** initializing selected preset IDs from the pre-load
empty array and never selecting the recommended rows when the query resolves.

**Why:** R124 found the department-presets wizard opening with zero selected
despite promising a preselected recommendation.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/staff/DepartmentPresetsWizard.test.tsx`.

### INV-TRUTH-020 — Time-labelled figures MUST be selected in time order

**Applies to:** backend, portal, flutter, edge

**Normative:** A figure or series whose label identifies a time window MUST
bucket and order rows by a sortable representation of that window. Arrival
order, display-label order, and map insertion order MUST NOT select the current,
previous, first, or last period.

**Falsified by:** deriving MRR from the last bucket in an API-ordered list when
the API returns newest rows first.

**Why:** R124 found an owner revenue report presenting the oldest observed
month as MRR and drawing its trend backwards.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/owner/billing/RevenueReportCard.test.tsx`.

### INV-TRUTH-021 — A backend aggregate MUST derive every claimed metric

**Applies to:** backend endpoints and services that return counts, totals,
rates, balances, statuses, or other measured figures

**Normative:** Every metric claimed by a backend response MUST be computed from
the authoritative tenant-scoped data that defines it. A literal placeholder,
stale comment, or fabricated fallback MUST NOT be returned as a plausible
measurement. If the authority is unavailable, the request MUST fail explicitly
rather than substitute a valid-looking value.

**Falsified by:** returning `activePathways: 0` without querying pathway
selections, or returning any fixed count while rows that should change that
count exist.

**Why:** R123 found the JSS statistics endpoint claiming that no pathway
selection table existed and returning zero even though the applied schema and
the sibling write workflow both used `student_pathway_selections`.

**Enforced by:** behavioral nonzero and query-contract coverage in
`backend/src/institution/services/institution-stats.service.spec.ts`.

### INV-TRUTH-022 — A growing management list MUST page at both boundaries

**Applies to:** operational and administrative lists whose row count grows with
tenant or platform activity

**Normative:** Every such backend list MUST expose a
stable continuation with a page size no greater than 100, and every interactive
browser consumer MUST request one bounded page at a time rather than materialise
the full history. Counts presented as population totals MUST be computed by the
database independently of the loaded page and filters MUST execute server-side.

**Falsified by:** an unbounded `SELECT ... ORDER BY`, a browser fetch that walks
all cursors merely to render a table, or a KPI derived from `loadedRows.length`.

**Why:** Support tickets, payment plans, refunds, invoices, reminders, and
similar histories grow for the lifetime of a tenant. Unbounded reads eventually
turn ordinary administration into a timeout or memory failure, while deriving
totals from a page reports a plausible but false population.

**Enforced by:** `backend/src/platform/platform-support-ticket-page.helper.spec.ts`,
`backend/src/finance/payment-plan-completeness.spec.ts`,
`backend/src/finance/refunds-query-pagination.spec.ts`,
`backend/src/finance/finance-fee-reminders.service.spec.ts`,
`backend/src/grades/grades-capped-lists.spec.ts` (grade enrollment, assessment,
assessment-grade and workflow lists walked to exhaustion via `meta.nextCursor`),
`backend/src/academic/research-projects.service.spec.ts`,
`backend/src/academic/terms.service.spec.ts`,

`backend/src/finance/finance-message-templates.service.spec.ts`,
`backend/src/finance/finance-procurement.service.spec.ts`,
`backend/src/finance/finance-growing-list-pagination.spec.ts`,
`backend/src/finance/finance-cursor-pages.dto.spec.ts`,
`apps/portal/src/tests/pages/platform/SupportTicketsDashboard.test.tsx`,
`apps/portal/src/tests/components/communication/MessageTemplates.test.tsx`,
`apps/portal/src/tests/hooks/usePaymentPlans.test.ts`,
`apps/portal/src/tests/hooks/useInvoicesContinuation.test.ts`,
`apps/portal/src/tests/hooks/queries/useRefundsContinuation.test.ts`,
`apps/portal/src/tests/hooks/useFeeReminderRulesContinuation.test.tsx`, and
`backend/src/attendance/attendance-read-contract.spec.ts` (attendance session
directory: bounded page, `meta.nextCursor`, newest-first keyset order) with
`apps/portal/src/tests/components/attendance/AttendanceSessionsList.test.tsx`
(Load more follows the cursor), and
`apps/portal/src/tests/hooks/useCourseCredits.test.ts` /
`apps/portal/src/tests/lib/api/grades.test.ts` (course-enrollment cursor forwarding).
`apps/portal/src/tests/hooks/useFeeReminderRulesContinuation.test.tsx`,
`backend/src/onboarding/invitations-list-pagination.spec.ts`,
`backend/src/onboarding/invitations-list-school-scope.spec.ts`,
`backend/src/onboarding/onboarding-otp.service.spec.ts`,
`apps/portal/src/tests/components/staff/PendingInvitationsTab.test.tsx`,
`backend/src/students/students-read-bounds.spec.ts`,
`backend/src/students/students-list-projection.spec.ts`,
`apps/portal/src/tests/lib/students-api.test.ts`,
`apps/portal/src/tests/hooks/useStudentServices.test.ts`, and
`backend/src/users/users-directory-completeness.spec.ts` (the users directory
page envelope: bounded, newest-first, cursor-continued, with a same-predicate total).

### INV-TRUTH-023 — Optimistic durable state MUST expose acknowledgement and recovery

**Applies to:** optimistic client state that represents durable workflow
progress

**Normative:** Optimistic navigation MAY proceed while connectivity is
absent, but the UI MUST distinguish pending, acknowledged, and rejected state;
it MUST retain a durable retryable intent, surface permanent rejection, and
emit completion/success semantics only after authoritative acknowledgement.

**Falsified by:** catching a 403/500 after local advancement and reporting the
step complete, or discarding the only retry intent on reload.

**Why:** Optimistic onboarding previously advanced the visible workflow even
when the authoritative write failed. The user then had no indication that the
state was pending or rejected and no durable operation from which to recover.

**Enforced by:**
`apps/portal/src/tests/hooks/useOnboardingState.test.ts`, plus the group-school
idempotency, retained partial-result, and ambiguous invitation-delivery cases in
`apps/portal/src/tests/lib/api/group-onboarding.test.ts` and
`apps/portal/src/tests/pages/onboarding/GroupSchools.test.tsx`.

### INV-TRUTH-024 — A rendered collection MUST match its current source

**Applies to:** portal and native collection controls whose members or order can
change while the control remains mounted

**Normative:** A collection rendered from current application state MUST contain
exactly the current source members in the current source order. Registration or
caching MAY optimize rendering, but removed members MUST be unregistered and
reordered or re-added members MUST NOT retain historical registration order.

**Falsified by:** a select that first registers email and SMS options, then keeps
the removed email option after an SMS-only render or keeps an earlier order after
the source array is reordered.

**Why:** R124 found the shared portal Select accumulating every option ever
mounted, which let filtered-out message templates remain selectable and made
re-added options drift from JSX order.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/ui/SelectContext.test.tsx`.

### INV-TRUTH-025 — Provider dispatch configuration MUST be complete

**Applies to:** backend and edge provider initiators

**Normative:** Before reserving an operation or making any external provider
request, an initiator MUST validate every credential, endpoint, sender identity,
callback destination, and account identifier consumed by that dispatch. Missing
production configuration MUST produce an explicit unavailable response; an
unset value MUST NOT be stringified into a request or replaced by a sandbox
default in production.

**Falsified by:** sending `"undefined"` as an API passkey, reserving a payment
before discovering that its shortcode is absent, or silently using a test
shortcode in production.

**Why:** R124 found the M-Pesa initiator checking only three of the five values
used by its Daraja request, allowing absent secrets and account identity to reach
the provider as plausible request fields.

**Enforced by:**
`supabase/functions/initiate-mpesa-payment/provider-config_test.ts`,
`backend/src/finance/finance-gateway-settings.util.spec.ts`, and
`backend/src/finance/finance-gateway-settings.service.spec.ts`. Platform-owned
subscription dispatch is additionally proven by
`backend/src/finance/subscription-mpesa-provider.helper.spec.ts` and
`backend/src/finance/subscription-stripe-provider.helper.spec.ts`. The Stripe
server/browser key-pair and public capability projection are proven by
`backend/src/finance/platform-stripe-configuration.helper.spec.ts`,
`backend/src/finance/subscription-stripe-payment.service.spec.ts`, and
`backend/src/platform/platform-public-settings.service.spec.ts`.

### INV-TRUTH-026 — Integer measurements MUST remain exact

**Applies to:** backend, portal, flutter, edge

**Normative:** An integer measurement, cardinality, usage counter, sequence, or
write count read from a database or wire contract MUST be decoded and compared
as an exact integer before it participates in a correctness decision. Its
storage or transport spelling MUST NOT be coerced through IEEE-754 arithmetic
when it can exceed the safe-integer range. Projection to a JSON or JavaScript
number is permitted only after the value is proven to be a non-negative safe
integer and the published contract intentionally uses that bounded number.
Malformed, negative, fractional, or unsafe projections MUST fail closed; they
MUST NOT be rounded, clamped, or paired with an equally rounded counter.

**Falsified by:** applying `Number(...)` to a PostgreSQL `COUNT(*)::bigint`
before comparing affected and expected rows; treating two distinct counters
above `Number.MAX_SAFE_INTEGER` as equal after both round to the same double; or
emitting an unbounded bigint count as a JSON number without a safe-range proof.

**Why:** R124 found captured-cash reversal proofs and operational usage counts
crossing exact database cardinalities through JavaScript numbers. At the first
unsafe boundary, adjacent integer counts collapse to the same IEEE-754 value,
so an incomplete reversal can masquerade as exact.

**Current conformance proof:** Shared exact decoding and safe projection are
exercised by
`backend/src/finance/finance-defensive-branches-c.coverage-r124.spec.ts`; the
live captured-cash proof in
`backend/src/finance/captured-cash-quarantine.helper.spec.ts` distinguishes
adjacent PostgreSQL counts beyond `Number.MAX_SAFE_INTEGER`.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires a cross-surface exact-
integer flow sweep and an adjacent-beyond-safe-integer mutation before this
clause may be recorded as conforming.

### INV-TRUTH-027 — Every promise in portal production code MUST be accounted for

**Applies to:** portal

**Normative:** Every promise-valued expression in portal production source
(`apps/portal/src`, excluding tests and generated Supabase files) MUST be
awaited, returned, explicitly handled (`.catch`, or `.then` with a rejection
handler), or explicitly discarded with the `void` operator. A `void` discard SHOULD carry a
comment stating why discarding the outcome is safe when that is not evident
from the callee (for example a TanStack invalidation or a navigation); the gate
does not enforce the comment. A promise MUST NOT be
passed where a void-returning callback is expected, or used as a condition,
unless its rejection is handled. The type-aware ESLint rules
`@typescript-eslint/no-floating-promises` (`ignoreVoid`) and
`@typescript-eslint/no-misused-promises` enforce this in
`apps/portal/eslint.config.js`. Existing violations are shrink-only debt held as
a multiset of file + rule + normalized source-line fingerprints in
`apps/portal/.floating-promises-baseline.json`; a removed site MUST NOT offset a
new one, and a baseline MUST NOT grow. JSX handler attributes
(`checksVoidReturn.attributes`) are checked at full strength: the portal config
sets `no-misused-promises` to `error` with no carve-out.

**Falsified by:** a bare `queryClient.invalidateQueries(...)` or `navigate(...)`
statement in portal production code, a `void` over a mutation or API write whose
failure is neither handled nor surfaced, a
planted floating promise that the gate does not report, or a new site masked by
a fixed one elsewhere.

**Why:** An unhandled rejection in the portal is a silent UI failure: the user
sees a stale list or a page that never navigated, with nothing logged against the
action. A measurement of the portal at the time of this clause found 1,931
floating and misused-promise sites in total (many of them `invalidateQueries`
and `navigate`), with no rule to stop the count rising; the backend
already enforces the same rule through `lint:ci --max-warnings=0`. The portal
`typecheck` gate cannot substitute, because its solution tsconfig lists no files.

**Enforced by:** `scripts/portal-floating-promises-ratchet.mjs` (gate `[59]`),
whose `--selftest` plants a floating promise in a temp copy and proves the gate
fails, then passes once it is restored.

**Limits:** The gate proves promises are accounted for, not that a `void` reason
is true or that the handling shows the user a failure (see `INV-TRUTH-009`).

### INV-TRUTH-028 — A public product claim MUST be supported by the release profile

**Applies to:** marketing site pages: visible and accessible copy, the page
title and page metadata; the declared FR-011 portal, release and school-facing
copy corpus in `docs/evidence/outcome-copy-scope.json`

**Normative:** Public marketing copy and page metadata MUST NOT present a
payment or communication provider, a price, plan, free tier or trial, a
supported country, curriculum or examination body, an institution type, a
response-time guarantee or a capability as available unless the applicable
approved release profile enables it. A planned capability MAY be described
only when it is unmistakably labelled planned and unavailable, without implying
a date, price, geography or provider (`BP-TRUTH-AC-001`, `BP-PLATFORM-AC-001`).
While no profile is approved, the draft profile in
`docs/product/release-profiles/` is the ceiling for every such claim. The
privacy and terms pages are legal texts that MUST be reconciled by the
qualified legal owner (`OWNER-LEGAL-001`); until that decision they are neutral
placeholders that MUST be `noindex` and absent from the sitemap. The mechanical
check reads them, which is not an approval of their content.

For feature 97 FR-011 (`OWNER-OUTCOME-001`, `O-97-1`), release, marketing,
portal and school-facing copy MUST make no unsupported outcome, efficacy,
adoption, value or time-saving claim. Gate `[21]` MUST execute the shared
outcome vocabulary over every declared corpus, after its hostile `--selftest`.
Every corpus has an independent positive file floor; a missing, empty,
unparseable or underscanned corpus MUST fail. Portal scope follows local static
and lazy module imports from its entry point and separately scans locale JSON
and declared static files; reconnecting legacy copy brings it into the scan.
The profile's single exact absence sentence for `BP-PILOT-OUTCOME-001`, with
whitespace folded, is its only permitted mention; a changed or duplicate
mention MUST fail, and the rest of the profile is still scanned.
The owner MUST confirm the complete release/school-facing corpus (including
external material) and review written school consent for every school reference
or testimonial before whole-row FR-011 credit. A clean mechanical scan grants
neither consent nor claim permission. Runtime/API content, images, computed
text, non-English claims and vocabulary-avoiding wording remain review duties;
they MUST NOT be represented as mechanically proved.

**Falsified by:** while no approved profile enables the claim, gate `[21]`
detects on any checked page or in its metadata: a named payment or
communication provider (M-Pesa, MTN MoMo, Airtel Money, Orange Money,
Flutterwave, Paystack, Stripe, Africa's Talking, WhatsApp and the other names
in the vocabulary); an amount with a listed currency symbol, ISO code, local
abbreviation or currency word, per-learner or per-period pricing, a price
lead-in such as "plans start at", or a named plan tier; "free", "no cost", "no
credit card" or any trial; any of the 54 African states or Western Sahara (the
portal's country list), or a listed alias or demonym; a listed curriculum or
examination body (KCSE, WAEC, IGCSE, Cambridge, CBC and others); a response,
turnaround or uptime promise ("within 24 hours", "24/7", "99.9% uptime", "SLA");
a dated teaser ("coming soon", "Q1 2027"); a country or market count
("across 54 countries", "pan-African"); a certification or compliance claim
("ISO 27001", "GDPR", "certified", "compliant"); an AI or machine-learning
feature; an outcome promise ("improves results by 40%", "guaranteed"); an
offline-capability claim ("works fully offline", "offline-first"); or an adoption
claim ("trusted by", "500 schools", "testimonials"). Look-alike hyphens, no-break
spaces, full-width forms and invisible characters are folded before matching.
Only review detects a provider,
examination body or country outside that vocabulary, a non-African country, a
capability or institution type presented as available, a claim inside an image,
and wording that avoids the vocabulary; `BP-TRUTH-AC-001` governs those at the
LB-27 review of the profile.

**Why:** The launch-blocker census (LB-27) found the pricing page advertising
a free plan, per-student prices, a 30-day trial and mobile-money acceptance, the
features page naming KCSE, BECE, WASSCE and Africa's Talking, and page keywords
naming three countries, while no release profile was approved and the draft
profile enables only manual payments for one school. The first version of this
check matched a short list of names on four pages and read three meta tags. An
independent review then rendered four regressions it passed: a 30-day trial on
the home page, a KES price on the pricing page, two countries on the features
page and a country in the site-wide title.

**Enforced by:** gate `[21]`, which runs `pnpm --filter marketing test:e2e`.
Its contract cases (apps/marketing/src/lib/public-claims.test.ts) prove that
each detected class above is caught, that today's approved copy is not, and
that the country list mirrors the portal's. Its Playwright case "public pages
make no claim the draft release profile does not support"
(apps/marketing/e2e/marketing.spec.ts) applies the closed vocabulary in
apps/marketing/src/lib/public-claims.ts to every App Router page, including the
two legal placeholder pages and the not-found page. It reads the title, the visible text,
every DOM text node, every meta content value, JSON-LD, and the alt,
aria-label, title and placeholder attributes. The gate's floors (26 contract
and 20 browser tests) and its exact-title check fail when a case is skipped,
renamed or deleted. Wording outside the vocabulary passes this gate.

The same gate also runs `node scripts/check-outcome-claims.mjs --selftest`
before `node scripts/check-outcome-claims.mjs`, plus the floored Node tests in
`scripts/check-outcome-claims.test.mjs`. The FR-011 vocabulary includes
"improves outcomes", "saves five hours", "reduce administrative workload",
"proven efficacy", "time-saving", "delivers measurable value", "adopted by"
and "schools trust BrightPath". It distinguishes operational capacity counts,
record-saving actions (including "Save time zone"), explicit "not proven"
status and price discounts from benefit/adoption assertions; marketing's
existing stricter pricing, assurance and count rules remain unchanged. The
scanner reads source literals, accessible attributes, joined static JSX and
concatenations, JSON and document text without executing application modules.
Markdown/MDX also retains its raw text and quoted accessible HTML attributes
while scanning conservative inline-normalized views: emphasis, strong,
strikethrough, code spans, link/image labels, embedded HTML and static JSX
string fragments cannot hide a closed-vocabulary claim by splitting a word.
Both joined-inline and spaced-block views are required. Location-specific
regressions cover the declared privacy, terms and Play Store Markdown corpora.
Its tests seed hostile claims and malformed/missing inputs. The gate `[84]`
repo-contract test in
`backend/src/common/canonical-controls-fr-011-fr-014.repo-contract.test.ts`
executes the actual gate `[21]` fragment and requires both selftest and corpus
output; removing the scanner invocation MUST fail that wiring proof. Its
running FR-011 title retains `NOT_PROVEN` for owner corpus/consent obligations.

### INV-TRUTH-033 — A teacher dashboard's required count MUST use the marking enrolment window

**Applies to:** backend (`GET /attendance/stats/teacher/:teacherId`)

**Normative:** The required-student count for a register on a teacher dashboard MUST be the set the marking guard (`validateStudentEnrollmentsForClass`) would require for that register's class and date: enrolled on or before the register date, not completed before it, and not deleted before it. It MUST NOT depend on the current enrolment status or on the student's current soft-delete state, because a historical register keeps the students it was marked for.

**Falsified by:** a required count filtered by `student_enrollments.status` or `students.deleted_at`; a count for a historical register that is decided by today's roster rather than the register's date.

**Why:** C22. The dashboard's required-count predicate diverged from the marking rule. A register that held entries for a student who later withdrew compared its entry count against a smaller required count and read as not marked.

**Enforced by:** `backend/src/attendance/attendance-teacher-dashboard-scope.spec.ts`

### INV-TRUTH-036 — A mutation of an official record MUST write its audit row in the same transaction

**Applies to:** backend (every authoritative policy publication and every create,
update, status change and soft-delete of an official record, including attendance)

**Normative:** A mutation of an official record MUST write its audit row inside
the same database transaction as the mutation. If the audit insert fails, the
mutation MUST roll back; it MUST NOT commit without its audit row. The audit row
MUST name the acting user and the tenant, and MUST describe the change by field
names or status values, never by the personal values written.

An authoritative attendance mutation (policy publication, configured commit,
correction or reopen when implemented) MUST commit exactly ONE searchable
`audit_logs` row binding actor, action, resource type and id, tenant and school.
No free text, policy configuration or mark payload may be copied into that row.
An intent replay MUST NOT append another fact. A policy draft creates no audit
fact (CTO-ATTENDANCE-AUDIT-001). A TransitionRecord is retained independently and
MUST NOT be treated as the searchable audit row.

**Falsified by:** a PATCH, status change or DELETE of an official record that
commits with no `audit_logs` row; an audit row written after the transaction
commits; an audit row that copies a changed personal value.

**Why:** INV-VERIFY-068 rates an unaudited mutation of an official record as high.
An audit row written after the commit can be lost with the request, and one
written outside the transaction can record a change that was rolled back.

**Enforced by:** `backend/src/students/student-record-writes.spec.ts` (the PATCH,
status change and DELETE of a student each write their audit row, and the PATCH
audit names changed fields without the value written);
`backend/src/attendance/attendance-authoritative-audit.spec.ts` (publication,
commit and correction bind the searchable fact, replay once, and roll back on
audit-write or transaction-commit failure; draft creation writes no audit fact).

### INV-TRUTH-037 — A placement MUST resolve only an active section, in a fixed order

**Applies to:** backend (every placement of a learner into a class section)

**Normative:** A placement of a learner into a class section MUST choose only an
active section, and MUST order the candidate sections deterministically. A class
with no active section MUST refuse the placement, not fall back to an inactive
section.

**Falsified by:** a placement section lookup with no active-status predicate, or
with no ordering, so that the chosen section depends on row order.

**Why:** the placement lookup had no active predicate and no ordering, so a
learner could be placed into a section that is not open, and which section was
chosen depended on storage order.

**Enforced by:** `backend/src/students/student-school-placement-order.spec.ts`

### INV-TRUTH-040 — A backend write path MUST NOT fabricate a value for an unknown fact in an official record

**Applies to:** backend (staff records written by onboarding principal acceptance, staff creation, staff profile provisioning and staff import)

**Normative:** A backend write path that persists an official record MUST NOT substitute a placeholder, sample or default value for a fact the caller did not supply. An unknown fact MUST be stored as null, or the write MUST be refused. A supplied value MUST be stored as supplied. For `staff.date_of_birth` the column is nullable (`supabase/migrations/20261108220000_staff_date_of_birth_nullable.sql`); the migration deliberately does not rewrite existing rows, because a real person can share the placeholder date.

**Falsified by:** a staff insert that writes `new Date('1990-01-01')` (or any literal date) when `date_of_birth` is absent; a write that defaults an unknown field to a plausible value so the record looks complete.

**Why:** dob-a. Four backend paths stored 1990-01-01 as the date of birth of every principal, staff member and imported staff record that lacked one, so official HR records asserted a birth date nobody had recorded. The NOT NULL column forced the invention.

**Enforced by:** `backend/src/onboarding/onboarding-principal-invitation.helper.spec.ts`, `backend/src/staff/staff-core-create.helper.spec.ts`, `backend/src/misc/misc-staff-profile-provisioning.helper.spec.ts` and `backend/src/misc/misc-staff-import-write.service.spec.ts`. Each asserts that the written `date_of_birth` is null when none is supplied; the staff-core and profile-provisioning specs also assert that a supplied date is stored. The import-record step has no supplied-date input (`StaffImportStaffRecordDto`), so its positive control is covered by the profile step that accepts one.

---

### INV-TRUTH-034 — An aggregate over official results MUST NOT count an ungraded result as zero

**Applies to:** backend (report cards and every official grade average, total or letter)

**Normative:** An average, total or letter derived from official results MUST exclude a result whose value is unknown (null); it MUST NOT substitute 0 with full weight. A subject with no known result MUST render as not graded and MUST NOT contribute to any overall figure.

**Falsified by:** a null assessment percentage counted as 0 with full weight, pulling a printed subject score to 40 from an 80; or an overall average that includes a not-graded subject as 0.

**Why:** The academic convergence review found the report-card subject average treating an ungraded assessment as a numeric 0 with full weight, so an official card printed a materially lower score than its graded results supported.

**Enforced by:** `backend/src/academic/report-cards/report-cards-grading-integrity.spec.ts`

### INV-TRUTH-035 — An official register delete MUST leave an audit record

**Applies to:** backend (every hard delete of a row in an official register)

**Normative:** A hard delete of a row in an official register MUST write an audit record naming the tenant, the acting user, the resource type and id, and the action. The audit write MUST NOT be swallowed: a failed audit write MUST surface to the caller, and a delete of a missing row MUST write no audit record.

**Falsified by:** removing a research register entry with no `audit_logs` row; or catching an audit insert failure and still returning success.

**Why:** The academic convergence review found the research register delete removing an official entry with no audit trail, so a removed register line could not be traced to the user who removed it.

**Enforced by:** `backend/src/academic/research-projects-record-integrity.spec.ts`

---

### INV-TRUTH-038 — A period-scoped official record MUST print the record that governs the period

**Applies to:** backend

**Normative:** A printed official record scoped to one period (a report card or
transcript for one term) MUST resolve each printed attribute from the record that
governs the requested period. When the period-keyed link is absent, the lookup
MUST fall back to the enrollment governing that period's academic year, and MUST
NOT print a placeholder while such a governing record exists.

**Falsified by:** a report card for a student enrolled in the requested year
printing `N/A` as the class because the enrollment carries no term key.

**Why:** Enrollment writers leave `term_id` NULL, so every single card printed
`N/A` for the class; the period-keyed read matched nothing.

**Enforced by:** `backend/src/academic/report-cards/report-cards-term-class.spec.ts`.

## INV-MONEY — amounts, currencies, provider units

### INV-MONEY-001 — Money MUST be rendered with the currency it is in

**Applies to:** portal, flutter

**Normative:** A money figure MUST be formatted
with a currency resolved from the data. A default denomination parameter,
fixed-unit custom formatter, translated amount label, or Flutter string
interpolation MUST NOT supply it.

**Falsified by:** a formatter called with an
amount and no currency; a custom formatter or rendered string that combines a
fixed unit with a dynamic amount.

**Why:**
`formatCurrency(amount, currency = "KES")` mislabelled every non-KES tenant, and
the failure is invisible on a KES tenant — so it survived review.

**Enforced by:** `scripts/check-portal-money-currency.mjs` (gate `[39]`).
`apps/portal/src/tests/pages/admin/TransportRoutesList.test.tsx` and
`apps/portal/src/tests/pages/transport/TransportDashboard.test.tsx` additionally
prove that tenant-scoped transport money uses a non-KES source currency and
renders currency unavailable when that source is absent.

### INV-MONEY-002 — Decimal money MUST NOT be arithmetic'd as a float

**Applies to:** backend, portal, flutter, edge

**Normative:** `@db.Decimal`
columns serialise to JSON **strings**. They MUST be parsed with an exact
representation (integer minor units or arbitrary-precision decimals) before arithmetic, and MUST NOT be
`+`-concatenated, `parseFloat`-ed, or summed as IEEE doubles.

**Falsified by:**
`amount: number` on a Decimal-backed field; `parseFloat` on a money field;
an unjustified `Number(...)`, `Math.round(...)`, or `Decimal.toNumber()`
conversion at a money boundary; `double` accumulation of ledger values.

**Why:** the Flutter invoice ledger lost
cents through `double`; string concatenation has produced totals like `"100200"`
for 100 + 200.

**Enforced by:** `.claude/semgrep/brightpath-invariants.yml` via
gate `[8]` on the TypeScript backend, portal and edge spellings, with both its
patterns and declared include roots proven by
`scripts/check-semgrep-money-patterns.mjs`;
`scripts/check-flutter-money-scale.py` covers the Dart exact-value companion.
Both detector proofs run locally in gate `[38]` and in
`.github/workflows/gate-integrity.yml`.
`apps/portal/src/tests/lib/api/financial.test.ts` additionally proves that
invoice Decimal strings survive the API boundary byte-for-byte and reconciles
statement totals through integer minor units; coercing those rows to `Number` or
summing the strings with `+` makes the proof fail.
`backend/src/transport/transport-assignments.service.spec.ts` proves transport
monthly revenue remains a fixed-decimal string and that `0.10 * 3` is exactly
`0.30`; the paired portal transport tests prove the exact wire value reaches a
currency-labelled renderer without a float conversion.
`backend/src/finance/finance-analytics-decimal.spec.ts` and
`backend/src/platform/revenue-math.util.spec.ts` prove exact Decimal arithmetic
beyond the safe integer range and rejection of malformed/non-finite values.
`backend/src/finance/finance-response-schema-generation.spec.ts` exercises the
actual recursive Swagger projection of concrete finance response schemas,
including decimal-string money, nested arrays and bounded pagination; it does
not replace whole-document freshness or runtime response conformance.

### INV-MONEY-003 — A cross-currency aggregate MUST NOT be shown as one amount

**Applies to:** backend, portal, flutter

**Normative:** `invoices.currency` and
`payments.currency` are per **row**. A total spanning rows MUST either be scoped
to one currency, or reported per currency, or rendered as "Mixed currencies". It
MUST NOT be stamped with any single denomination.

**Falsified by:** a `SUM` over
a money column with no currency predicate whose result is then formatted with a
currency.

**Why:** KES 300,000 + USD 10,000 was shown as "KSh 310,000".

**Enforced by:** `backend/src/finance/finance-analytics.service.spec.ts`
exercises a mixed KES/USD/unknown-unit cohort through the real collection-rate
query and requires separately denominated totals as the tenant unit changes.
Removing the currency predicate fails the check. INV-MONEY-001's gate catches
the rendering half, while behavioral mixed-cohort rejection is covered by
`apps/portal/src/tests/lib/api/financial-analytics-boundaries.test.ts`,
`apps/portal/src/tests/components/owner/billing/RevenueForecastCard.test.tsx`,
and `apps/portal/src/tests/components/parents/FeeStatus.test.tsx`.
These checks protect the named boundaries, not an exhaustive aggregation sweep.

### INV-MONEY-004 — Provider unit rules apply to the provider amount only

**Applies to:** backend, portal, flutter, edge

**Normative:** A payment provider's
minor-unit rule (Daraja takes whole KES; Stripe treats KES/TZS as ordinary
two-decimal currencies) constrains the amount sent to or received from **that
provider**. It MUST NOT be applied to invoice or ledger values, and a fractional
amount MUST be rejected rather than rounded.

**Falsified by:**
`Math.round(amount)` on a value bound for a provider; a provider's unit rule
applied to `total_amount`/`amount_paid`.

**Why:** M-Pesa rounded fractional KES
and charged an amount the Decimal invoice never stated; the Flutter client
applied the whole-KES rule to ledger balances and left completed payments stuck
pending.

**Enforced by:** `supabase/functions/_shared/stripe-amount_test.ts` proves both
provider directions: whole-only Stripe currencies reject fractional provider
minor units on receipt, ordinary currencies retain their two-decimal rule, and
the conversion never mutates invoice or ledger amounts.
`apps/portal/src/tests/lib/payments/gateway-payment-eligibility.test.ts` and
`apps/portal/src/tests/components/fees/mpesa-amount.test.ts` prove that the
portal applies Daraja's whole-KES constraint to the chosen charge while a
fractional invoice balance can still admit a smaller whole-KES partial charge.
The tenant-subscription path's exact Stripe conversion and no-rounding M-Pesa
refusal are exercised by
`backend/src/finance/subscription-stripe-provider.helper.spec.ts` and
`backend/src/finance/subscription-collection-reservation.helper.spec.ts`.

### INV-MONEY-005 — A statutory rate MUST come from the payer's configuration

**Applies to:** backend, edge

**Normative:** A tax, levy or statutory rate
applied to a money amount MUST be resolved from the payer's stored
configuration. An absent, unreadable or never-configured tax configuration MUST
resolve to NO tax (disabled, rate 0). It MUST NOT fall back to a
jurisdiction-specific default.

**Falsified by:** a hardcoded percentage used
when a tenant's tax row is missing.

**Why:** R121 — subscription invoices
applied a hardcoded 16% Kenyan VAT to any tenant that had never configured tax,
on a platform serving 54 countries. A default rate does not merely compute the
wrong total; it stamps an invoice line asserting a tax the payer never
configured and may not owe.

**Enforced by:** `backend/src/common/invariants/money-statutory-rate-config.repo-contract.test.ts`
— an absent or unreadable configuration resolves to disabled/rate 0 and an
unconfigured payer is invoiced the listed price with no tax line (behavioural,
through `normalizeTaxConfig` and `buildPlanInvoiceData`), a stored rate is still
applied, and a repository-wide scan refuses a positive statutory rate default in
any `backend/src` module.

### INV-MONEY-006 — Currency identifiers MUST be canonical at ingress

**Applies to:** backend, portal, flutter, edge

**Normative:** A currency used as
a storage or query key MUST be trimmed, uppercased, and validated against the
platform's supported ISO-4217 catalog at the first authoritative write boundary.
Readers MUST normalize legacy values until stored data has been migrated. An
unknown or case-variant code MUST NOT silently create a second monetary unit or
make same-currency rows disappear.

**Falsified by:** persisting `kes` and later
comparing it case-sensitively with `KES`, or accepting an arbitrary three-letter
token as an accounting unit.

**Why:** R123 found lowercase tenant currency
making otherwise valid financial analytics return zero while the ledger rows
remained present.

**Enforced by:** behavioral coverage in
`backend/src/common/canonical-currency.decorator.spec.ts`,
`backend/src/settings/dto/update-tenant-localization.dto.spec.ts`, and
`backend/src/financial/financial-currency.helper.spec.ts`.

### INV-MONEY-007 — A payment destination MUST support the charge currency

**Applies to:** backend, portal, flutter, edge

**Normative:** A payment
destination may be offered or recorded only when it is active, belongs to the
payer's authorized tenant, and accepts the exact currency of the obligation.
Cross-currency settlement is permitted only through an explicit FX contract that
records the quoted rate, source and destination amounts, fees, and resulting
ledger unit; it MUST NOT be assumed.

**Falsified by:** showing a KES bank
account for a USD invoice, or recording a client-supplied destination identifier
without loading and currency-checking it.

**Why:** R123 found the payer dialog
choosing the first tenant bank account and stamping the invoice currency even
when the actual destination used another unit, making reconciliation assert
money the bank never received.

**Enforced by:**
`backend/src/finance/bank-transfer.service.spec.ts` and
`apps/portal/src/tests/components/fees/BankTransferDialog.test.tsx`.

### INV-MONEY-008 — A payment demand MUST represent positive outstanding debt

**Applies to:** backend, portal, flutter, edge

**Normative:** A dunning or payment-demand message MUST be dispatched only when
the authoritative obligation is in an outstanding status and its exact derived
outstanding amount is positive in the obligation currency. A refused demand
MUST NOT be recorded as sent.

**Falsified by:** sending a reminder for a draft or settled invoice, quoting a
zero or negative outstanding amount, or writing a sent reminder log after that
payability check fails.

**Why:** R124 found the direct payment-reminder Edge route dispatching a
plausible fee demand for settled and draft invoices whose derived outstanding
amount was zero.

**Enforced by:**
`supabase/functions/send-payment-reminder/payability_test.ts`.

### INV-MONEY-009 — Every money-bearing API row MUST identify its unit

**Applies to:** backend, edge, portal, flutter

**Normative:** Every API row that carries a monetary amount MUST also carry the
canonical currency for that exact row, or be nested inside an envelope whose
single currency is provably authoritative for every row. A client MUST NOT infer
the unit from a tenant default when the source row can name a different unit.

**Falsified by:** returning an invoice balance without its invoice currency, or
formatting a row with the tenant default merely because the row omitted its
unit.

**Why:** R123 found the student fee list returning exact per-invoice amounts but
dropping each invoice's currency, so non-default obligations were rendered as
money in the wrong unit.

**Enforced by:** behavioral coverage in
`backend/src/finance/finance-dashboard.service.spec.ts` and
`apps/portal/src/tests/lib/api/financial.test.ts`.

### INV-MONEY-010 — A financial document MUST reconcile its displayed components

**Applies to:** backend, portal, flutter, edge

**Normative:** A generated invoice, receipt, statement, or other financial
document MUST identify the currency of every displayed money component and MUST
display every discount, tax, credit, reversal, or adjustment needed to reconcile
those components exactly to its displayed total. A document MUST NOT omit a
persisted component while presenting the resulting net total as if the visible
lines explained it.

**Falsified by:** an invoice PDF displaying fee items and a discounted total
without displaying the discount, or a subscription PDF labelling only its total
with a currency while its subtotal and tax remain unitless.

**Why:** R123 found school and subscription PDFs whose plausible totals could
not be reconstructed from their visible lines, and whose intermediate money
figures did not identify their units.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/finance-pdf-money.helper.spec.ts` and
`backend/src/finance/finance-pdf.service.spec.ts`.

### INV-MONEY-011 — Mismatch quarantine MUST record authenticated captured money

**Applies to:** backend and edge provider reconciliation

**Normative:** When an authenticated provider callback proves that captured
money differs from the expected local amount, the quarantined cash record MUST
store the exact provider-authenticated captured amount and its canonical unit.
The expected amount MAY remain as audit evidence, but MUST NOT remain the
authoritative available, refundable, receipted, or reconcilable cash amount.
Malformed or absent capture evidence MUST remain non-settled and retryable. A
provider status observation that proves only lifecycle state MUST NOT substitute
the locally requested amount or currency for authenticated capture evidence.
An authenticated capture MUST NOT receive a provider-success acknowledgement
unless one exact local claim was settled or a checked durable recovery record
explicitly classifies the cash for review and preserves its provider reference,
captured amount, canonical currency, and authenticated account provenance. An
ordinary receipt/dedup log, an unowned row, or a missing local target is not a
settlement or recovery claim and MUST remain retryable.

Every authenticated refund, dispute, cancellation, or reinstatement MUST also
remain bound to the provider-authenticated gross capture, currency, account,
and remote-object identity from which its delta is derived. A local payment
amount, even when internally coherent, MUST NOT substitute for the provider's
original capture evidence when applying a later provider financial effect. A
contradictory local/provider original MUST fail before any local allocation,
invoice, payment, or effect-ledger state advances.

**Falsified by:** changing a mismatched payment to completed and unallocated
while leaving `payments.amount` equal to the original request instead of the
authenticated callback amount; or a cleanup job treating a status-only success
response as permission to complete and credit the locally requested amount; or
returning HTTP success for a signed capture whose provider reference resolves
to no exact local payment and no explicitly reviewable recovery record.

**Why:** R123 found amount-mismatch quarantine exposing the requested amount as
captured cash to reconciliation and notification consumers. R124 found delayed
cleanup paths discarding provider amount and currency, then using the requested
local values after observing only a completed status. The R124 hostile replay
sweep also found signed capture events acknowledged when their local claim was
missing, leaving neither settlement nor an actionable captured-cash record.

**Enforced by:** behavioral and mutation coverage in
`supabase/functions/_shared/mobile-money-amount-mismatch_test.ts` and the MTN
webhook suite.

### INV-MONEY-012 — A debt template MUST apply to the debtor it charges

**Applies to:** backend and edge invoice-generation workflows

**Normative:** Before a fee, levy, subscription rule, or other debt template is
materialized into an obligation, the authoritative write MUST prove that every
applicability predicate carried by that template matches the debtor's current,
tenant-scoped eligibility facts. A caller-selected cohort MUST NOT override a
template's grade, programme, organization, term, plan, or equivalent scope. A
global template MUST be explicit; a missing applicability field MUST NOT be
silently treated as a match when the template names one.

**Falsified by:** selecting grade-B students in a bulk request and applying a
fee template restricted to grade A because preflight checks only that both IDs
belong to the tenant.

**Why:** R124 found bulk invoice generation loading the selected fee and each
student independently without comparing the fee's grade scope to the student's
live enrolment grade.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/bulk-invoice-fee-applicability.spec.ts`.

### INV-MONEY-013 — Every admitted obligation MUST remain exactly settleable

**Applies to:** backend, portal, flutter, and edge payment entry points

**Normative:** If an authoritative writer can create a positive obligation at
a currency and storage scale, every supported settlement path offered for that
obligation MUST accept its exact remaining positive amount, or obligation
creation MUST reject that scale before committing. A generic provider minimum,
whole-unit default, or unrelated route MUST NOT strand a valid sub-unit balance.

**Falsified by:** admitting a `0.50` invoice balance into a two-decimal ledger
while the routed manual-payment and bank-transfer DTOs reject every amount below
`1.00`.

**Why:** R124 found valid sub-unit invoices that the production payment dialogs
could display but no routed payment action could settle.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/finance-subunit-settlement.spec.ts` and
`apps/portal/src/tests/lib/payments/gateway-payment-eligibility.test.ts`.

### INV-MONEY-014 — Every financial asset MUST have a reachable redemption path

**Applies to:** backend, portal, flutter, and edge financial instruments

**Normative:** A production workflow MUST NOT mint or admit a spendable credit,
voucher, wallet balance, overpayment, or other financial asset unless an
authorized production-reachable workflow can discover its exact balance and
apply, redeem, refund, or otherwise settle it with durable idempotency and the
same tenant and organization scope. An internal service method or dead UI is not
a redemption path.

**Falsified by:** processing a refund into an active credit note when no mounted
controller, client contract, or screen can list or apply that credit note.

**Why:** R124 found the refund lifecycle successfully minting credit-note value
that remained permanently unusable outside an unexposed service primitive.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/credit-note-redemption.controller.spec.ts`,
`apps/portal/src/tests/components/finance/CreditNotesCard.test.tsx`, and the
corresponding generated-client contract checks.

### INV-MONEY-015 — A financial lifecycle summary MUST agree with its live constituents

**Applies to:** backend and edge financial lifecycle writers, readers, reports,
exports, and aggregates

**Normative:** A terminal, completed, settled, refunded, or otherwise summary
financial state MUST be derivable from and agree with the complete set of live
installments, allocations, credits, reversals, or other constituent rows that
authoritatively define that state. A writer MUST NOT create or retain a summary
state that contradicts those constituents. A reader MUST reject the whole
affected cohort, or deterministically repair it only when the constituents are
the authoritative lifecycle source, before publishing a status, count, total,
schedule, page, or export. The proof or repair and the claimed result MUST use
one repeatable-read snapshot or the same locked write transaction as
appropriate. Cancelled-parent semantics remain distinct and MUST NOT be
silently treated as completed merely because no live work was materialized.
For a spendable credit asset, the sum of its complete active application cohort
and every exact source-effect reversal or correction debit MUST NOT exceed its
original amount, and its remaining balance and lifecycle status MUST equal the
exact original-minus-applications-minus-source-debits result. Each non-
application debit MUST carry one durable source identity and amount, remain
bound to the payment/refund/correction that destroyed that value, and be
counted exactly once; a scalar balance change is not debit evidence. An
application MUST NOT be counted on an invoice while the same amount remains
available on the source credit asset.

**Falsified by:** reporting a payment plan as `completed` while any live
installment is `pending` or `overdue`; deriving completion from only the loaded
page of installments; or publishing a settled/refunded parent while an
authoritative allocation remains unapplied or unreversed.

**Why:** the finance integrity sweep found that vocabulary and sum checks
accepted a `completed` plan with a live non-paid installment, while the status
reconciler only healed the opposite `active`-with-all-paid direction. The
contradictory parent therefore looked final even though its authoritative
schedule was not.

**Enforced by:** complete-cohort SQL and emitted-row guards in the
`payment-plan-schedule-integrity.helper` and
`payment-plan-list-generation.helper`; behavioral and mutation coverage in
`backend/src/finance/payment-plan-completeness.spec.ts` and
`backend/src/finance/payment-plan-summary-contract.spec.ts`; lifecycle writer
coherence is additionally exercised by
`backend/src/finance/payment-installments.service.spec.ts` and
`backend/src/finance/payment-plan-invoice-link.helper.spec.ts`. Credit-asset
source debits and their invoice/payment cohort are exercised by
`backend/src/finance/overpayment-refund-roundtrip.spec.ts`,
`backend/src/finance/overpayment-correction.spec.ts`, and the executable
PGlite and real-PostgreSQL predicate suites collected with independent floors
by gate `[17]` through `scripts/run-migration-regression-gate.sh`; its
real-PostgreSQL runner owns an isolated version-17 instance rather than
accepting an environment-dependent skip, and invokes the production captured-
cash reversal helper through a real Prisma transaction rather than substituting
a SQL-shaped mock. The same runner separately replays the full applied schema
and executes the high-risk manual-payment, receipt, installment,
reconciliation, provider-settlement, quarantine, overpayment, ordinary-refund,
and Stripe-reservation production call graphs through PrismaPg with an exact
test floor.

### INV-MONEY-016 — Reversal headroom MUST conserve the authenticated capture

**Applies to:** backend and edge refund, dispute, cancellation, reinstatement,
and provider-operation reservation workflows

**Normative:** Before reserving or applying a financial reversal, the writer
MUST lock the source payment and derive one exact fixed-precision headroom from
the provider-authenticated gross capture and the complete durable reversal
cohort. Non-rejected manual refunds, cumulative provider refunds, active
disputes, and unresolved or successful outbound provider reservations MUST
together never exceed that gross capture. A failed or rejected effect releases
headroom only after its terminal outcome is durably recorded; a reinstated
dispute releases exactly its previously active amount. Replays and different
arrival orders MUST converge to the same constituent identities and balance.

No writer may cap, clamp, or silently discard an excess reversal. Conflicting,
malformed, missing, or lagging representations MUST fail closed unless an exact
durable constituent ledger resolves the same identity without double-counting
it. Manual and provider entry points MUST enforce the same equation before any
external provider request or local reversal asset can commit.

Manual payment reversals MUST serialise with money writes on the source payment
row. The reversal source binding and the payment money guard each take that row
lock (FOR NO KEY UPDATE) before they read the payment amount or check for live
or applied reversals. A reversal insert and a payment money update, each open
while the other reads the payment, MUST NOT both commit a mismatched pair.

**Falsified by:** accepting a manual `20.00` refund and an active `40.00`
dispute, then reserving a provider refund above `40.00` against a `100.00`
capture; or releasing dispute headroom twice when a reinstatement event is
replayed.

**Why:** R124 found provider-refund reservation accounting only for prior
provider refunds and its own reservations, while the manual request path
ignored active disputes. Each path could therefore authorize a locally valid
reversal whose combined durable cohort exceeded the captured cash.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/stripe-refund-reservation.helper.spec.ts`,
`backend/src/finance/refund-exact-money.spec.ts`,
`backend/src/finance/refunds.service.spec.ts`,
`backend/src/finance/refund-create.applied-reversal.spec.ts` (applied payment
reversals reduce manual-refund headroom), and
`supabase/functions/stripe-webhook/financial-lifecycle-behavior_test.ts`.
Manual payment reversals are enforced in the database by migrations
`20261107120200_payment_reversal_ledger.sql`,
`20261107130000_payment_reversal_applied_requires_allocation.sql`,
`20261108090000_payment_reversal_insert_and_note_guards.sql`,
`20261108100000_payment_reversal_source_binding.sql`,
`20261108150000_payment_reversal_source_binding_complete.sql` (reversal bound to
its payment's currency, organization, completed and live status), and
`20261108150100_payment_reversal_payment_money_lock.sql` (payment money columns
immutable while a reversal is requested or applied, for every role), and
`20261108210000_payment_reversal_money_binding_row_lock.sql` (binding and money
guard serialise on the payment row; the money guard is SECURITY DEFINER so an
authenticated money update gets the guard's error, not a payment_reversals
permission error). Their migration tests, payment_reversal_ledger.test.mjs and
payment_reversal_source_money_binding.test.mjs under supabase/migrations/tests/,
the real-PostgreSQL race proof payment_reversal_money_binding_race.postgres.test.mjs
(run by scripts/run-r124-finance-postgres-regression.sh on PostgreSQL 17), are
required by and run through the migration regression gate
`scripts/run-migration-regression-gate.sh` (gate `[17]`), which the r122 wiring
test pins. Application-side behaviour is covered by
`backend/src/finance/payment-reversal.service.spec.ts` and
`backend/src/finance/finance-payment-reversals.controller.spec.ts`.

### INV-MONEY-017 — Derived money storage MUST have one write contract

**Applies to:** database migrations, the canonical ORM schema, and every
backend or edge writer that changes stored money from which another money
column is derived

**Normative:** The applied database schema, ORM schema, and production writers
MUST agree whether a derived money column is database-generated or
writer-maintained. A writer MUST NOT send a value for a generated column. A
writer-maintained derived column MUST be written in the same atomic operation
as its source money and MUST equal the exact fixed-precision derivation after
that operation. A migration that changes either contract MUST convert the
column explicitly and backfill every existing row to the same derivation before
the new writers can run.

**Falsified by:** defining `invoices.balance` as `GENERATED ALWAYS` in the
replayable baseline while production invoice-credit writers include `balance`
in `UPDATE`; or declaring it plain in Prisma while a writer changes
`amount_paid` without storing `total_amount - amount_paid` in `balance`.

**Why:** the R124 real-PostgreSQL production call-graph sweep found that the
replayable baseline rejected every ordinary invoice-credit path with PostgreSQL
`428C9`, even though the live applied contract intentionally requires writers
to maintain the plain balance column.

**Enforced by:** the canonical conversion and exact backfill in
`supabase/migrations/20260826090000_finance_relation_coherence_materializations.sql`,
the plain `balance` field in `backend/prisma/schema.prisma`, and gate `[17]` via
`scripts/run-migration-regression-gate.sh`, whose mandatory PostgreSQL phase
runs the catalog-contract assertion plus actual PrismaPg production writer
calls in
`backend/src/finance/finance-writer-callgraph.postgres.integration.spec.ts`.

### INV-MONEY-018 — A money-moving transition MUST commit its audit row with the money change

**Applies to:** backend finance writers that change payment, invoice credit,
refund or reversal state (refund processing, receipt verification, payment
reconciliation, manual payment creation, payment reversal requests and
decisions, refund approve/reject decisions and refund soft delete)

**Normative:** A transaction that changes money state MUST write its audit row
with the transaction client inside that same transaction, so the money change
and its audit row commit or roll back together. Such a writer MUST NOT use the
fire-and-forget `AuditService.log` path, and MUST NOT write its audit after the
transaction commits. An audit insert failure MUST fail the money change; it MUST
NOT be swallowed as if the audit record were written (INV-SEC-010).

**Falsified by:** a money-moving finance writer that calls `auditService.log(...)`
or writes its audit after commit for a state change, or a test that commits a
refund, receipt flip, reconciliation, payment creation or reversal decision
while its audit insert is rejected.

**Why:** finance-d audit found the processed-refund, receipt-flip, reconcile,
manual-payment-create and reversal-decision writers recording audit through the
fire-and-forget logger on a separate connection, so a committed money change
could persist with no audit row and an audit failure was silently dropped.

**Enforced by:** `backend/src/finance/refund-process-audit-transaction.spec.ts`,
`backend/src/finance/refund-create.audit-transaction.spec.ts`,
`backend/src/finance/finance-invoice-actions.service.spec.ts`,
`backend/src/finance/payments-write.service.spec.ts`,
`backend/src/finance/payment-reversal.service.spec.ts`,
`backend/src/finance/refunds-workflow.service.spec.ts` and
`backend/src/finance/refunds.service.spec.ts`; W2-06a generic invoice PATCH
collection refusal is enforced by
`backend/src/financial/invoice-update.attack.W2-06a.spec.ts` and
`backend/src/financial/invoice-update.helper.spec.ts` (collection remains with
payment / receipt / reconciliation writers, never an unaudited metadata PATCH).

### INV-MONEY-026 — A money effect MUST fence its admission in the effect transaction

**Applies to:** every effectful money mutation, including settlements, payments,
refunds, reversals, adjustments, payroll exports and provider callbacks.

**Normative:** Every effectful money mutation MUST re-validate the admission
facts it relied on INSIDE the same database transaction that commits the
effect. Tenant lifecycle, principal/tenant authority generation and the current
in-scope grant MUST remain valid through commit, using database locks shared
with revocation writers or an equivalent atomic version predicate. Request-time
guards, a cached principal and an unlocked re-read do not establish this fence.
A missing admission stamp MUST NOT bypass it. A generation-zero subject MUST
also be fenced against the first concurrent generation insertion.

Under restriction no NEW money effect or tenant reconciliation WRITE may
commit. Earlier committed facts remain durable; their read boundary must
separately authorize the tenant's finance roles. A read is not a reconciliation
write, and durable storage alone does not prove HTTP retained readability.
Same-intent replay creates no new effect and MUST preserve its original fact.

**Falsified by:** restriction, principal-generation revocation or in-scope grant
revocation committing after authorization but before an admitted settlement,
with that settlement still committing; or an effect with no admission stamp.

**Why:** SEC-038 reproduced all three races with real PostgreSQL and synthetic
admission. The CTO authorized the effect repair and the read/write restriction
boundary; synthetic admission is component proof, not production activation.

**Implementation:** The settlement transaction calls the finance effect-fence
helper. Sibling coverage and retained-read gaps are explicitly inventoried in
`docs/evidence/pg-fences-sec038-repair.md`; this bounded enforcement does not
assert universal finance or G2.6/G3.3 closure.

**Enforced by:**
gate `[17]` (the owned PostgreSQL effect-fence component), with
`backend/src/tenancy-lifecycle/pg-effect-fence.postgres.integration.spec.ts`.

### INV-MONEY-023 — A refund MUST spend the one settlement headroom under a distinct approver

**Applies to:** backend and edge refund writers, migrations, and the admission
of every legacy refund route

**Normative:** A refund MUST be one appended fact against exactly one
conclusively settled source, in that source's currency and in the same tenant
and organization scope, and it MUST NOT be updated or deleted; the only
permitted mutation is its single `requested` -> `applied` or `rejected`
decision transition. Every refund MUST spend ONE headroom equation that counts
every refund AND every reversal against that settlement — applied and
requested alike — and a writer MUST NOT introduce or read a second
headroom model that counts only one kind. A refund above the remaining headroom
MUST fail closed; no writer may cap, clamp or silently discard the excess, and
a rejected request MUST release exactly its own reservation so replays and
different arrival orders converge to the same constituent identities and
headroom. Every applied refund MUST name a decider who is not its requester,
and no amount threshold, role label, absent policy or split request may waive
that separation. A refund against a provider-settled capture MUST be written
only by the admitted provider refund operation, and a manual refund MUST NOT
carry a provider-success state.

**Falsified by:** approving a refund whose headroom counts only approved
corrections while a reversal is already applied to the same settlement;
deleting or editing a refund row instead of deciding it; applying a refund
whose decider is its requester; releasing a rejected request's reservation
twice when the rejection is replayed.

**Why:** the 2026-11-25 ledger refund design found two divergent settlement
headroom computations in the tree — feature-18's correction headroom counts
only approved corrections while the ledger trigger counts refunds and
reversals — so two writers could each spend the same value, and the live
`refunds` table additionally carries a soft-delete route that an append-only
fact retires.

**Enforced by:** the deferred `ledger_assert_headroom` constraint trigger, the
`ledger_adjustments_guard_transition` append-only and one-decision trigger and
the `ledger_adjustments_decision_shape` separation-of-duties constraint in
`supabase/migrations/20261110124523_19_finance_collection_fees_ledger_provider.sql`,
run by gate `[17]`; behavioural and mutation coverage in
`backend/src/finance-collection/ledger/refund-reversal-dispute-race.us-19.9.spec.ts`
and `backend/src/finance-collection/ledger/ledger-headroom.helper.cov.spec.ts`.
The ledger refund service and its refusal specs, named in feature-18 FR-029,
extend the same enforcement when that operation lands.

### INV-MONEY-025 — A caller-supplied id list on a money read MUST be bounded before any query

**Applies to:** every backend finance route argument that parses a
caller-supplied list of record ids (comma-separated query value, repeated
query key or body array) and feeds it to a database predicate, including
`backend/src/finance/finance-route-args.helper.ts`

**Normative:** A finance route MUST refuse with 400, before any database read,
a caller-supplied id list whose entry count — counted as received, before any
de-duplication — exceeds the platform page maximum (`PAGE_LIMIT_MAX`, 100). A
list at or under the cap MUST still be served. No parser, service or helper may
truncate, silently drop or page past the excess instead of refusing it.

**Falsified by:** a request such as
`GET /finance/payments/by-invoices?invoiceIds=<101 UUIDs>` (or the same UUID
repeated 101 times) that reaches the payment read, its `IN (...)` integrity
probe or its complete-set read instead of answering 400; or a 100-id list that
is refused.

**Why:** C03 hypothesis IFE-63 (input plan F-06) found `uuidListArg` split the
comma list with no count cap, so one authenticated request could expand an
arbitrarily large raw `IN (...)` list and a complete-set read in one
transaction.

**Enforced by:** `backend/src/finance/finance-payments-attack.spec.ts`
(IFE-63 cases: 101 ids and 101 duplicates answer 400 with the read never
called; exactly 100 ids reach the scoped read).

### INV-MONEY-027 — A contradicting re-delivery of a provider event MUST dispute every intent the event id has named

**Applies to:** provider callback and reconciliation evidence intake
(`backend/src/finance-collection/provider/**`) and any future writer that
de-duplicates provider evidence by provider event id

**Normative:** When a provider event id already recorded for an admitted
account arrives again with a different canonical digest, the writer MUST NOT
create a second evidence row or settle anything, and MUST mark as disputed
(`contradictory_evidence`) every intent either delivery names: the intent the
recorded evidence attached to AND the intent the new bytes reference. The
dispute marker MUST be scoped to the admitted tenant and school, so a
re-delivery naming another tenant's reference can never mark or reach that
tenant's intent. The choice of intent MUST NOT depend only on fields the
conflicting bytes control.

**Falsified by:** an event id that settled intent A re-delivered, correctly
signed, with its merchant reference dropped, re-pointed or malformed, leaving
intent A with no dispute marker.

**Why:** C24 / IFE-11 showed the callback intake looked up the intent only
from the conflicting bytes, so a contradicting re-delivery that dropped or
changed the merchant reference silently left the settled intent undisputed.

**Enforced by:** `backend/src/finance-collection/provider/provider-callback.ife-10-13.spec.ts`
(IFE-11 re-pointed merchant reference and IFE-12 cross-tenant replay cases), and
`backend/src/finance-collection/provider/provider-reconcile.fr-026.spec.ts`
(conflicting status event attached to another intent).

### INV-MONEY-041 — Staff receipt verification MUST NOT impersonate provider settlement

**Applies to:** backend staff receipt-verification writers and provider-method
payment status transitions

**Normative:** A staff receipt-verification request MUST NOT complete, fail,
reject or otherwise overwrite the status of a provider-method payment. The
persisted payment method MUST be checked under the payment's transaction lock
before any status write, invoice credit or credit reversal, including an
already-completed replay. Such a request MUST return 409 without changing the
payment or its invoice. Provider settlement and reversal remain owned by their
authenticated provider reconciliation workflows; manual cash and cheque receipt
verification MUST remain available to authorized staff.

**Falsified by:** a finance or bursar receipt-verification request completing a
pending provider payment before its callback, or rejecting a captured provider
payment and reversing its invoice credit while the provider still holds the
capture.

**Why:** W2-07a found that staff receipt verification checked the local status
but not the payment method, allowing both invented provider success and local
reversal without provider evidence (feature-19 FR-010, FR-011 and FR-023).

**Enforced by:** HTTP attack and manual-receipt preservation coverage in
`backend/src/finance/receipt-completion.attack.W2-07a.spec.ts`, with mutation
proofs for both completion and non-money-status guards.

### INV-MONEY-043 — Aid MUST spend the obligation's shared exact headroom

**Applies to:** backend aid-credit, legacy payment, allocation, credit and waiver
writers, their obligation-headroom readers and database backstops.

**Normative:** Aid credits MUST consume the same exact obligation headroom as
legacy recorded payments, net allocations, credits and waivers, including
requested reservations. Every writer MUST serialize its check and write with
the shared tenant finance writer lock. An aid credit MUST fit both the award's
remaining redeemed headroom and the obligation's remaining headroom; an excess
MUST fail with `FINANCE_HEADROOM_EXCEEDED` before any credit or audit fact is
written. Integer aid minor units MUST be converted exactly using their
explicit currency's exponent, never floating-point arithmetic or a fixed
divisor. Subsequent allocation, credit and waiver readers MUST count the
committed aid credit without editing invoice totals, paid values or balances.
Legacy positive-payment finalization MUST recheck this same headroom and
refuse the whole application, not clamp it. Provider-confirmed captured excess
MUST remain durable as unlinked cash in the existing quarantine/recovery
contract. Database INSERTs of aid and every competing obligation writer MUST
serialize independently of caller participation in the tenant advisory lock.
Stale repeatable-read snapshots MUST retry rather than accept excess; deferred
checks MUST retain atomic unwind/reservation transitions.

**Falsified by:** applying aid to a fully paid or already credited/waived
obligation, or accepting a later credit or waiver that spends headroom already
consumed by aid, losing captured excess on refusal, or concurrent non-advisory
writes committing combined credits above the obligation total.

**Why:** W2-09a found award-only validation and a shared obligation computation
that omitted `aid_credits`, letting distinct writers spend the same value.

**Enforced by:**
`backend/src/finance-adjustments/aid-awards.attack.W2-09a.spec.ts` with red/green
attacks and mutations of the obligation check, aid accounting, legacy-payment
finalization, captured-cash recovery and writer lock; gate `[17]` through
`scripts/run-migration-regression-gate.sh`, which requires the isolated
PostgreSQL aid proof with a 32-test floor in the finance PostgreSQL runner.

**Database proof:**
`supabase/migrations/20261206234500_aid_obligation_headroom.sql` and
`supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs` exercise both
arrival orders and non-advisory cross-writers in isolated PostgreSQL 17 at
READ COMMITTED and REPEATABLE READ, with aid-accounting and serialization
mutations. This focused fixture proof does not establish whole-chain replay or
production migration approval.

### INV-MONEY-042 — Every payment-prompt alias MUST enforce exact operation admission

**Applies to:** backend mobile-money prompt routes, including legacy aliases

**Normative:** Every route that can dispatch a mobile-money payment prompt MUST
require its own current PROMPT admission for the server-derived tenant, leaf
school, provider, account, environment, country and currency. A collection or
refund approval, paid entitlement, configured callback or alternate wire shape
MUST NOT substitute for that admission. With no PROMPT decision, denial MUST
precede gateway configuration reads, pending-payment writes and provider calls.
The admitted server-derived facts MUST be bound to the actual dispatch
configuration. An account, environment or other admission-fact mismatch between
admission and dispatch MUST refuse before any pending-payment creation or
provider call; a second configuration read MUST NOT substitute an unadmitted
account or promote a sandbox admission into live dispatch.
Admission MUST NOT replace the caller's invoice-school and family authorization
under INV-TENANCY-002: only route-authorizing roles effective in the invoice's
school may bypass family ownership; an empty effective role set MUST deny.

**Falsified by:** an undecorated legacy alias sending an STK push with only a
callback configured, or a school-A bursar charging a school-B invoice because
an unfiltered staff role bypasses the parent-child check, or a configuration
change dispatching a different shortcode or environment than the admitted one.

**Why:** W2-08a found that the legacy snake-case STK-push alias omitted the
feature-75 FR-005 / US-75.3 admission boundary and trusted raw staff role strings
instead of their school-scoped role rows (ADR-006).

**Enforced by:**
`backend/src/financial/financial-mpesa-charge.attack.W2-08a.spec.ts` (HTTP alias
admission, no-effect denials, exact-admission success, cross-school and mixed-role
service attacks, and admission-to-dispatch account/environment drift), together
with `backend/src/finance/FR-005.legacy-prompt-admission.spec.ts` and
`backend/src/finance/prompt-dispatch-admission.W2-08b.http.spec.ts` for canonical
M-Pesa and the three contained MoMo HTTP seams (account/environment drift,
immutable dispatch snapshots, exact typed 409 stale authority, and retries).

---

## INV-TIME — calendar days, instants, timezones

### INV-TIME-001 — A calendar day MUST come from the tenant's timezone

**Applies to:** backend, portal, flutter, edge

**Normative:** A school day, due
day, or reporting day MUST be derived from the tenant's configured IANA
timezone. It MUST NOT come from UTC, from the server's zone, or from the
device's zone.

**Falsified by:** `new Date().toISOString().slice(0, 10)`;
`new Date(x) < new Date()` used to decide whether a `@db.Date` has passed.

**Why:** invoices due _today_ were labelled "Overdue" from 00:00 UTC — the whole
working day in Nairobi; attendance marks were rejected as "future" and dropped
rather than queued; a travelling teacher would overwrite the adjacent day.

**Enforced by:** `backend/src/common/invariants/time-tenant-calendar-day.repo-contract.test.ts`
— a repository-wide scan of `backend/src`, `apps/portal/src`, `apps/flutter/lib`
and `supabase/functions` refuses a calendar day derived from the CURRENT clock
(ISO slice/split of `new Date()`, a device-zone `format(new Date(), 'yyyy-MM-dd')`,
Dart `DateTime.now().toIso8601String().substring(0, 10)`); the one reviewed
exemption is `downloadDayLabel()` (a download filename label, never compared,
bucketed or sent), and a behavioural check proves the tenant-zone day differs
from the UTC day at the R121 boundary. Also
`backend/src/students/child-consent-time.spec.ts` (minor age is the same in two
zones, and the age uses UTC calendar days),
`backend/src/students/student-record-writes.spec.ts` (PATCH date_of_birth refuses
a future day on the tenant calendar), and gate `[8]`
`.claude/semgrep/brightpath-invariants.yml` (day-vs-instant comparison and
device-clock weekday rules, zero-baseline ratchet).

### INV-TIME-002 — A date claim MUST be checked against the correct model

**Applies to:** every surface, and every audit finding

**Normative:** Before any
date or money fix, the column's actual type (`@db.Date` vs `@db.Timestamptz`,
`@db.Decimal` vs `Int`) MUST be verified in `backend/prisma/schema.prisma` **on
the model in question** and against the applied DDL, not on a same-named column
of another model.

**Falsified by:** a fix or a finding citing a schema line from
the wrong model.

**Why:** round 52 shipped two false-positive regressions from
exactly this.

**Enforced by:** `scripts/check-prisma-applied-native-types.mjs`
(gate `[47]`) compares every Prisma native date/money type whose column exists
in the baseline plus vendored applied DDL; applied-column existence is gate
`[43]` (whole migration chain before ship, production ledger under `--prod-ledger`
at ship time; OWNER-2026-11-08-LOCAL, INV-CONTRACT-008).

### INV-TIME-003 — A calendar day spanning a read-modify-write MUST be resolved once

**Applies to:** portal, flutter, backend

**Normative:** When a flow reads data
for a day, lets the user edit it, and then writes it back, the day MUST be
resolved ONCE and carried through the write. Each end MUST NOT recompute "today"
independently.

**Falsified by:** a loader that reads `today` and a saver that
reads `today` again, with no day travelling between them.

**Why:** R120 — the
Flutter attendance screen resolves the tenant day when it loads the roster and
resolves it AGAIN when it saves. A teacher editing at 23:59 tenant time who
saves after midnight posts day D's unchanged roster under D+1, creating or
overwriting tomorrow's attendance. Getting the timezone right (INV-TIME-001)
does not make two separate reads agree.

**Enforced by:** gate `[85]` — `scripts/check-attendance-day-resolution.mjs`
reads the attendance editor library (`attendance_marking_body.dart` and every
`part` of it) and fails unless the tenant day is resolved exactly ONCE, that one
resolution sits in the file that captures the load result's day, the captured
field is consumed by the write path, and no file in the library reads the device
clock. Its `--selftest` proves the R120 shape (a saver that resolves the day a
second time), an absent resolution, an uncarried capture, a device-clock read, a
moved library (file floor) and an absent library are all rejected.

### INV-TIME-004 — A delayed fact MUST use authority from its captured day

**Applies to:** backend, portal, flutter, edge

**Normative:** When an offline or
delayed mutation records a historical fact, membership or eligibility that
changes over time MUST be evaluated against the fact's captured tenant-calendar
day. Current membership MUST NOT invalidate a fact authored while the subject
was eligible, and a future membership MUST NOT authorize an earlier fact.

**Falsified by:** rejecting yesterday's attendance solely because a student was
transferred today, or accepting attendance dated before the student's enrollment
began.

**Why:** R123 found one post-capture transfer poisoning an otherwise
valid offline attendance roster because replay checked only current enrollment.

**Enforced by:** `backend/src/sync/sync-attendance-entries.spec.ts`, the online
serializable-commit assertions in
`backend/src/attendance/attendance-mark.service.spec.ts`, the direct-entry
captured-date assertions in
`backend/src/attendance/attendance-bulk.service.spec.ts` and
`backend/src/attendance/attendance-entries-enrollment.helper.spec.ts`,
`backend/src/attendance/attendance-register-update.spec.ts` (a PATCH that moves a register's day re-validates its entries' enrolment on the new day), and
`apps/flutter/test/features/attendance/screens/attendance_partial_commit_replay_test.dart`.

### INV-TIME-005 — Calendar input MUST be a real, ordered day range

**Applies to:** backend, portal, flutter, edge

**Normative:** A contract
accepting calendar-day keys MUST validate the actual Gregorian day, not only its
textual shape. When two bounds form one range, the start MUST be on or before
the end. Impossible or reversed values MUST be rejected before a query or
mutation is constructed; runtime date normalization MUST NOT silently
reinterpret them as another day.

**Falsified by:** accepting `2026-02-30`, or
applying `from=2026-03-31` with `to=2026-03-01` and returning a plausible empty
report.

**Why:** R123 found finance analytics accepting both shapes and silently
producing normalized or empty cohorts that operators could trust as genuine.

**Enforced by:** `backend/src/finance/dto/payment-analytics-query.dto.spec.ts`
and `backend/src/finance/payment-analytics.helper.spec.ts`.

### INV-TIME-006 — Tenant periods MUST be gap-free half-open intervals

**Applies to:** backend, edge

**Normative:** A tenant-calendar period stored in
an instant column MUST use the half-open interval
`[period_start, next_period_start)`. Its upper bound MUST be the exact start of
the following period and every current-period predicate MUST compare the
observation instant strictly below that bound. An inclusive `23:59:59`, `.999`,
or other precision-truncated endpoint MUST NOT represent an instant period.

**Falsified by:** persisting local month-end at `23:59:59.000` and selecting the
row with `period_end >= NOW()`.

**Why:** R124 found WhatsApp usage disappearing
from the plan-usage dashboard during the final 999 milliseconds of a
tenant-local month; PostgreSQL timestamps carry more precision than the
JavaScript endpoint used to construct the row.

**Enforced by:**
`supabase/functions/send-whatsapp/usage-period-timezone_test.ts`,
`backend/src/common/tenant-timezone.util.spec.ts`, and
`backend/src/analytics/stats.service.spec.ts`.

### INV-TIME-007 — A tenant-calendar decision MUST wait for timezone resolution

**Applies to:** portal, flutter

**Normative:** A client decision based on the
tenant's current calendar day MUST not run while the tenant timezone is loading.
The dependent action MUST remain disabled until the timezone contract settles,
and the comparison MUST use the shared tenant-day helper rather than the browser
day.

**Falsified by:** enabling an overdue-only export while locale
configuration is loading, then comparing a DATE due date with the viewer
device's day.

**Why:** R124 found financial exports producing different overdue
rows for two viewers of the same tenant near a day boundary.

**Enforced by:**
behavioral coverage in the Financial Report Card tests and
`apps/portal/src/tests/lib/date/tenant-day.test.ts`.

---

### INV-TIME-008 — A @db.Date column MUST store the calendar day the client wrote

**Applies to:** backend, edge

**Normative:** A value written to a `@db.Date` column from a client-supplied
datetime carrying an offset MUST be stored as the calendar day the client wrote.
The day MUST be validated as a real Gregorian day before any ordering check. The
offset MUST NOT be applied before the day is taken, and no runtime conversion may
shift the day.

**Falsified by:** storing `2026-03-01T00:30:00+02:00` as `2026-02-28` in a
`@db.Date` column, or accepting `2026-02-30` as a calendar day.

**Why:** Research proposal and submission dates, academic year bounds and term
bounds were stored one day early for offset clients, because the converted Date
carried the previous UTC day.

**Enforced by:** `backend/src/academic/academic-calendar-dates.spec.ts`.

## INV-TENANCY — tenant and organization isolation

### INV-TENANCY-001 — Every backend query MUST carry an explicit tenant_id

**Applies to:** backend

**Normative:** The backend Prisma client connects as
`service_role` and **bypasses RLS**. An explicit `tenant_id` in every `WHERE` is
therefore the only tenant isolation on that path, and it MUST be present on
every read and write of a tenant-scoped table. The predicate MUST be in the
query that reaches the database: a prior read, an earlier guard, or a role check
that established the tenant before this statement is not a substitute, because
the statement itself still matches every tenant's rows.

**Falsified by:** a Prisma call
on a tenant-scoped model with no `tenant_id` in its filter, outside the closed
`IDENTITY_LIFECYCLE` class below.

**Why:** RLS is not
a backstop here; there is nothing beneath the query.

**Closed class `IDENTITY_LIFECYCLE`.** One class of cross-tenant READ is
sanctioned because the decision it feeds is legitimately global and is the only
safe way to avoid an orphaned live login: deprovisioning a user
(`DELETE /users/:id`, `users-deprovision.helper.ts`), staff offboarding
(`staff-offboarding.helper.ts` and its immediate-exit report helper) and GDPR
identity erasure (`gdpr-identity-erasure.helper.ts`) must decide whether ANY
role grant remains anywhere before archiving the shared profile, revoking
sessions outside the actor's tenant, or banning the auth user. Only those three
flows qualify; nothing else, and the class is closed (no wildcard, no
per-directory exemption). An identity in this class MUST satisfy BOTH
conditions:

1. **The response is uniform.** The HTTP response, and anything returned to or
   logged for the actor (including the tenant audit row and the erasure
   receipt), MUST be byte-identical whether or not a grant remains in another
   tenant. The cross-tenant count may select effects; it may never select a
   response field, status word, report line, credential or audit field. A route
   that used to return the archived profile returns the tenant projection
   `{ id, removed: true }` instead.
2. **Cross-tenant effects happen only when no grant remains anywhere.** Ending
   sessions outside the actor's tenant, anonymizing the shared profile,
   clearing identity-wide preferences and banning the auth user are permitted
   only in the branch that proved the identity holds no grant in any tenant. A
   tenant-scoped count of zero NEVER authorizes a cross-tenant write on its
   own.

Each sanctioned identity is named one at a time in
`scripts/tenancy-identity-lifecycle-allowlist.json` (class `IDENTITY_LIFECYCLE`,
clause `INV-TENANCY-001`), with the flow, the reason and a pinned `file:line`
naming the uniform-response test that proves condition 1. The catalogue is
content-addressed: `ALLOWLIST_SIZE` and `ALLOWLIST_SHA256` in the gate are
pinned, so adding, changing or removing an entry requires editing the check in
the same reviewed diff, and an entry whose identity no longer occurs fails as
stale.

**Enforced by:** gate `[91]` of `scripts/ci-local-gates.sh`, which runs
`scripts/check-tenancy-invariants.mjs --selftest` and then the probe over
`backend/src` (7,253 files, 9,065 calls on tenant-scoped models): a call on a
tenant-scoped model (the schema's `tenant_id String…` models) whose `where` —
or, for `create`/`createMany`, whose literal `data` — is an object literal
carrying no tenant scope, is a finding.

Tenant scope is decided on the **AST**, never on words in the call text (R141).
The filter carries the tenant only when it has a property key naming `tenant_id`
(including a compound unique such as `tenant_id_id` or
`user_id_tenant_id_organization_id_role`), a `tenant`/`tenants` relation filter,
a spread or a filter supplied by a call/variable (unreadable, so not proven
absent — the same treatment the probe gives an unreadable top-level `where`), or
a key whose value itself names the tenant, recursing into `AND`/`OR` and nested
relation filters (`school: { tenant_id }`). `OR` is decided conjunctively: one
unscoped branch re-admits every other tenant's row. A **comment is not a
predicate** — until R141 the probe skipped any call whose text contained the word
`tenant`, so `// ... the uncapped tenant-role deletion below` over
`where: { user_id: targetUserId }` exempted the deprovision authorization read
(`users-deprovision.helper.ts:54`), and deleting its `tenant_id: tenantId`
passed the gate and the users suite. The selftest plants that exact call text and
pins both directions; the call's identity is a `FIX` row in the triage below, so
the deletion is a permanent gate failure.

The probe reports only filters it can read: a `where` or `data` supplied as a
variable or built by a helper is not read, so its absence of a finding is not
proof of a predicate, and it is never reported as safe. The occurrences the probe
already reports are exact identities in
`scripts/tenancy-invariants-baseline.json` (219 recorded), which may only shrink:
a new identity fails, and an identity that no longer occurs fails until the
baseline is tightened. The occurrences in the closed `IDENTITY_LIFECYCLE` class
(10 sanctioned decisions) are not debt at all: they are removed from the ratchet
by the pinned catalogue above, the gate's selftest proves that a sanctioned
identity passes, that the same shape in a file the catalogue does not name
fails, and that a catalogue edit without a re-pin fails.

The shapes the R141 AST decision surfaced (304, invisible to the shortcut) are
triaged one at a time in `scripts/tenancy-blindspot-triage.md`, in the same
`identity | class | file:line reason` form, with classes `BASELINE` (provably
safe: the row was just read scoped in the same function, the read is the
identity→tenant context resolution keyed by the `auth_users` identity id, the
model is keyed by an identity/tenant-unique value, or the read IS a worker's or
platform operator's cross-tenant decision), `FIX` (a real missing predicate,
fixed; the identity must be absent) and `IDENTITY_LIFECYCLE` (must also be a
sanctioned allowlist entry). The triage is content-addressed
(`TRIAGE_SIZE`/`TRIAGE_SHA256`), a `BASELINE` row that stops occurring fails, and
a `FIX` row that comes back fails — that is what keeps the record from becoming a
wildcard. Each row's first `file:line` citation must also name the query it
justifies (`triageCitationProblems`): the citation must be in the identity's own
file and the cited line, or one of the three after it, must hold the
`model.method` call on the AST (a `FIX` row may instead cite the predicate it
added, inside that now-scoped call; a `TENANCY-003` row must cite its
declaration), so a citation left behind when code moves fails the gate. The enrollment update
write keyed by tenant and id is
proven by `backend/src/grades/grades-enrollments-tenancy.spec.ts`; the
soft-delete write carries the tenant and live-row predicates and is covered by
`backend/src/students/student-soft-delete.helper.spec.ts`; the bulk grade
upsert's unique selector is pinned by `backend/src/grades/grades-bulk-upsert.spec.ts`,
which fails if a same-key row owned by another tenant is written; the promotion
back-link write is pinned by
`backend/src/enrollments/enrollment-promotion-claim.spec.ts`.

### INV-TENANCY-002 — Organization scope is not tenant scope

**Applies to:** backend, edge

**Normative:** `user_roles` rows are
**school**-scoped and a tenant holds many schools. A capability and the
organization it applies to MUST come from the **same role row**. A role row for
school A MUST NOT authorize an action on school B, and a role row with
`organization_id IS NULL` is the only tenant-wide grant.

**Falsified by:** a
role query selecting `role` without `organization_id`, followed by a check that
only compares `tenant_id`.

**Why:** a school-A principal could download every
school-B student's submissions, and a school-A finance role could reach school
B's billing.

**Enforced by:** gate `[91]` of `scripts/ci-local-gates.sh` (the projection
probe described at the end of this section), plus organization-scope resolution
and finance relation predicates covered by
`backend/src/common/organization-scope.helper.spec.ts`,
`backend/src/classes/classes-grade-levels.attack.W2-10a.spec.ts` (W2-10a: grade-level
PATCH authorizes the current school before the destination, requires tenant-wide
authority for NULL-school mutations, preserves source-school predicates on the
write, and retains the fee-catalog lock and live-fee reparent denial),
`backend/src/finance/finance-organization-scope.helper.spec.ts`,
`backend/src/finance/finance-student-record.guard.spec.ts`,
`backend/src/finance/net-payment-analytics.helper.spec.ts`, and
`backend/src/finance/payment-analytics.helper.spec.ts`; `backend/src/grades/grades-upsert-audit.spec.ts` (the grades bulk save's existing-row pre-read predicates tenant_id); the onboarding invitation
acceptance path keeps a tenant-wide grant from a stale legacy
`school_id` (`backend/src/onboarding/onboarding-invitation-acceptance-legacy-school.spec.ts`); boarding role-scope
propagation, two-school reads/writes, raw-SQL scope binding, and tenant-wide
preservation are covered by
`backend/src/boarding/boarding-organization-scope.spec.ts` and
`backend/src/boarding/boarding-catering.service.spec.ts`, while raw warden
ownership and organization-aware catering natural keys are covered by
supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs, whose
suite the migration regression gate `[17]` runs.
The four tenant-global communication settings/permission handlers reject
school-scoped authority in
`backend/src/communication/communication-settings.controller.spec.ts`; SSE
attendance delivery preserves role-row school scope and tenant-wide grants in
`backend/src/events/events.service.spec.ts`,
`backend/src/events/events.gateway.spec.ts`; the onboarding invitation list
filters by the caller's school capability rows in
`backend/src/onboarding/invitations-list-school-scope.spec.ts`. Durable producer DDL structure
is checked by
supabase/migrations/tests/r124_durable_realtime_producers.test.mjs through
the migration regression gate `[17]`; that structural check is not runtime
tenant-isolation or deployment evidence.
Edge reminder dispatch role-row pairing is covered by
`supabase/functions/send-payment-reminder/role-gate_test.ts`. Profile writes inside
role replacement are school-scoped and covered by
`backend/src/users/user-role-set-profile-scope.spec.ts`. The three users-convergence
tenancy findings are covered by `backend/src/users/users-tenancy-convergence.spec.ts`:
a deprovision never re-points a profile to another tenant and clears the departed tenant context when the only survivor is elsewhere (users-11), the POST role
grant applies the PUT path's school scope to its target (users-13), and a profile
created by a school-scoped admin is filed under that school so its creator can read
it back (users-14). The audit search
(GET /audit-logs) maps the caller's organization ids to schools.id before it
filters audit_logs.school_id, so a school administrator sees their own school's
rows, in `backend/src/audit/audit-search-school-id-space.spec.ts`. Student class
placement (PATCH `/students/:id/class` and the initial enrolment on POST
`/students`) refuses a student outside the caller's schools and a class or
section outside the student's school in
`backend/src/students/student-school-placement.spec.ts`. Student create and legacy import take the school from the authorizing role row and refuse a profile outside the caller's schools or without a student row (INV-TENANCY-024) in `backend/src/students/students-school-import.spec.ts`. The user role listing
drops tenant-wide (NULL-school) rows for a school-scoped administrator in
`backend/src/users/users-consent-and-scope-convergence.spec.ts`. Repository-wide,
gate `[91]` of `scripts/ci-local-gates.sh` runs
`scripts/check-tenancy-invariants.mjs --selftest` and then the probe over
`backend/src` and the portal/shared client surfaces: a `user_roles` read that
selects `role` without selecting `organization_id`, in a call that never names
an organization, is a finding — such a projection cannot compare an organization
it never selected, so it cannot honour "the capability and the organization come
from the same role row". A `user_roles` read filtered or projected by
`organization_id`, including the explicit `organization_id IS NULL` tenant-wide
grant read, is not reported. The eight occurrences that predate the check are
exact identities in `scripts/tenancy-invariants-baseline.json`, which may only
shrink: a new one fails.

### INV-TENANCY-003 — A school-scoped label MUST be a school-scoped figure

**Applies to:** backend, portal, flutter

**Normative:** A figure a surface
labels with a school or organization scope MUST be filtered by that
`organization_id`. On a tenant that can hold more than one organization,
`tenant_id` alone MUST NOT stand in for school scope. A scope argument accepted
by a client API function MUST be transmitted to the server or removed from the
signature.

**Falsified by:** a `schoolId` parameter accepted and never sent; a
query filtered only by `tenant_id` behind a "school-wide" label.

**Why:** R121 —
"school-wide" attendance stats and trends were computed tenant-wide and the
`schoolId` argument was silently dropped, so a two-school tenant saw the other
school's attendance in its own figure.

**Enforced by:** gate `[91]` of `scripts/ci-local-gates.sh`, which runs
`scripts/check-tenancy-invariants.mjs --selftest` and then the probe: any
function, method, arrow function or constructor on the backend, portal or shared
client surfaces — and any Dart top-level function or method in
`apps/flutter/lib` — that accepts a `schoolId`/`school_id`/
`organizationId`/`organization_id` (or plural) argument and never references it
is a finding, because a scope argument accepted and not transmitted is the R121
shape (the reader believes the figure is school-scoped). A parameter property
(`constructor(readonly schoolId?: string)`) is stored, not dropped, and is not
reported. The transmission half of this clause is therefore gated. The
figure-filter half is exercised by
`backend/src/analytics/analytics-school-wide-attendance.spec.ts` and
`backend/src/analytics/advanced-analytics-overview-attendance-scope.spec.ts`
(a school-wide labelled figure and its trend line are filtered by the caller's
organization, not by `tenant_id` alone), and by the boarding list/detail/write/
statistic scope tests `backend/src/boarding/boarding-organization-scope.spec.ts`,
`backend/src/boarding/boarding-catering.service.spec.ts`, and
supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs, whose
suite the migration regression gate `[17]` runs.

### INV-TENANCY-004 — Every privileged relation in a join MUST prove tenant ownership

**Applies to:** backend, edge

**Normative:** A query executed with service-role
or other RLS-bypassing authority MUST constrain every tenant-owned relation
whose columns can affect the result, not only the base table. A single-column
foreign key is not tenant proof. An embedded relation MUST carry its own
`tenant_id` predicate (or be loaded through a separately tenant-scoped query),
and the returned ownership MUST fail closed when it cannot be established.

**Falsified by:** filtering a payment by tenant while embedding an unscoped
student, or filtering a student while embedding an unscoped profile.

**Why:**
R124 found service-role report and archive joins able to expose a poisoned
cross-tenant child reached through globally keyed foreign keys.

**Enforced by:**
`supabase/functions/download-submissions/index_test.ts` and
`supabase/functions/generate-pdf-report/report-query_test.ts`; the detailed
payment-plan relation guard is covered in
`backend/src/finance/payment-installments.service.spec.ts`; the research
register's embedded enrolment is tenant-proofed by
`backend/src/academic/research-projects-record-integrity.spec.ts`.

### INV-TENANCY-005 — Provider lifecycle authority MUST preserve account provenance

**Applies to:** backend and edge provider integrations

**Normative:** Every provider follow-up over a remote object MUST use the same
provider account whose authenticated event or create response established that
object's provenance. A tenant-account event MUST resolve lifecycle credentials
from that verified tenant and MUST NOT fall back to a platform or other tenant
account. Conversely, an object created by the platform account, including a
platform-created subscription PaymentIntent, MUST be authenticated only by the
platform webhook secret and MUST NOT accept a tenant-controlled signing secret.
The provider event's live/test-mode discriminator MUST be present with its exact
wire type and MUST equal the configured account mode before any local state can
advance. Local reconciliation MUST remain bound to the same verified account,
mode, and tenant (when the provider account is tenant-owned). Before any local
state or financial effect advances, the locked local row MUST also carry the
canonical payment method for that same provider; a provider reference alone is
not provenance and MUST NOT select a manual or different-provider row.

**Falsified by:** verifying a tenant Stripe webhook secret and then retrieving
its charge with the platform Stripe secret key; accepting a tenant-signed event
for a platform-created subscription PaymentIntent; treating a missing,
non-boolean, or wrong-mode `livemode` value as compatible; or accepting a local
tenant selected independently of the authenticated provider account; or using
a signed M-Pesa, MTN, Airtel, or Stripe reference to settle a same-reference
cash, manual, or different-provider payment.

**Why:** R123 found fee intents created in tenant-specific Stripe accounts while
refund and dispute lifecycle calls always used the platform account, leaving
real provider cash state unreconciled. R124 then found the inverse authority
break: platform-created subscription intents were allowed to authenticate with
a tenant-controlled endpoint secret, and a missing mode bit bypassed the only
account-mode check. The same sweep found reference-only local lookups that
could attach an otherwise authentic provider event to a row created by another
payment method.

**Enforced by:** gate `[12]`'s full Edge suite plus behavioral and handler-wiring
coverage in
`supabase/functions/stripe-webhook/tenant-signing-secret_test.ts`.

### INV-TENANCY-006 — Every provider alias MUST use one canonical tenant merchant configuration

**Applies to:** backend, edge, portal, and flutter provider integrations

**Normative:** Every alias that can create a tenant-bound provider effect MUST
resolve credentials, merchant or settlement account identity, environment, and
callback from the same canonical configuration owned by that payment tenant.
A live alias MUST NOT fall back to process-wide credentials, a default merchant,
or a parallel legacy settings store when the canonical tenant contract is
absent or incomplete; it MUST fail closed before contacting the provider.

**Falsified by:** one published M-Pesa route reading tenant gateway settings
while an equivalent published route charges the process-wide shortcode from
environment variables.

**Why:** R123 found two live M-Pesa aliases for the same tenant payment flow
able to charge different merchants and reconcile through different callbacks.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/finance-gateway-settings.service.spec.ts` and
`backend/src/finance/finance-momo.service.spec.ts`.

### INV-TENANCY-007 — Service-role provider correlation MUST resolve exactly one tenant

**Applies to:** backend and edge provider callbacks

**Normative:** A callback processed with service-role or other RLS-bypassing
authority MUST bind its authenticated provider correlation to exactly one
tenant-owned local attempt through a server-enforced globally unambiguous key or
equivalent verified account provenance. Tenant-local uniqueness, first-match
selection, and `.maybeSingle()` failure are not correlation authority. Zero or
multiple eligible attempts MUST remain visibly retryable and MUST mutate none.

**Falsified by:** looking up an MTN `payment_reference` without `tenant_id` when
the database enforces uniqueness only on `(tenant_id, payment_reference)`.

**Why:** R123 found the global MTN webhook relying on a uniqueness guarantee
that neither its DTO nor database provided, allowing the same provider reference
to name attempts in different tenants.

**Enforced by:** behavioral and mutation coverage in
`supabase/functions/mtn-webhook/notification-delivery_test.ts`.

### INV-TENANCY-008 — A global default MUST yield to the scoped override

**Applies to:** backend reads and statistics over nullable organization-owned
configuration

**Normative:** A row with `organization_id IS NULL` is a tenant-wide default,
not a second effective value. For a school-scoped read, a row owned by that
school MUST replace the global row with the same tenant-scoped natural key,
independently of which row was created first. Multi-school reads MUST resolve
the default independently for each authorized school. When one physical default
is materialized for multiple schools, every effective row MUST expose a stable,
school-distinct effective identity while retaining its physical source identity
and default/override provenance. Client render identity MUST use that effective
identity; any future mutation MUST instead identify the physical source by
source kind, source id, and organization scope. A genuinely tenant-wide
administrative view MAY retain both physical rows only when their ownership is
explicit in the response.

**Falsified by:** counting or listing both a global lunch plan and school A's
lunch plan for the same date in school A's dashboard; dropping the global plan
for school B merely because school A overrides it; or returning both rows to an
owner without `organization_id`/default provenance; or returning two
school-effective copies of one global row with the same client identity.

**Why:** The R124 takeover audit found boarding catering reads treating nullable
global meal plans as additive rows. Once school-specific natural keys were
enabled, the same meal could be double-counted and displayed twice, with
insertion order determining which policy users thought applied.

**Enforced by:** mutation-sensitive SQL coverage in
`backend/src/boarding/boarding-catering.service.spec.ts` and
`apps/portal/src/tests/lib/api/catering.test.ts`; both database creation orders
are pinned and executed by gate `[17]`
(`scripts/run-migration-regression-gate.sh`) in the R123 boarding ownership
suite.

### INV-TENANCY-009 — Every operational school MUST own one leaf scope

**Applies to:** organization initialization, owner school lifecycle, role and
domain ownership, backend/portal school directories, and database topology

**Normative:** A tenant is the subscription and network boundary. A group
tenant's root organization is an administrative container and MUST NOT own a
`schools` profile or school-scoped role/domain data. Every operational school
MUST instead have exactly one same-tenant non-group leaf organization and
exactly one `schools` profile paired to that leaf; a group school leaf MUST be a
direct child of the group root. School-scoped roles, staff, students, classes,
attendance, grades, and finance data MUST use that leaf `organization_id`.
A group root is never an operational school for a transactional record, even
when explicitly named by a tenant-wide caller. A school-resolution path MUST
refuse a group root with the same response as an unknown school, not expose
whether the group exists (ADR-006 decision 2).
Creating the pair and synchronizing its lifecycle MUST be atomic. Group-root
reads MUST traverse only their direct school leaves, and principal selection,
invitation, and assignment MUST resolve the selected school's leaf rather than
using the group root. A lost create response MUST be reconcilable through the
same stable operation identity and the exact original request without
authorizing a second pair; the same identity with different request content
MUST fail closed. Legacy data
MAY be backfilled only where the mapping is one-to-one and unambiguous; a shared
operational scope MUST fail migration admission pending an explicit mapping.

**Falsified by:** two school profiles sharing one organization; a school with a
null, foreign-tenant, or group-root `organization_id`; a group child school with
no canonical profile; a principal for school A receiving the group root or
school B scope; a group-root directory returning no child schools or an
unscoped tenant-wide set; a failed profile insert leaving an orphan leaf; a
lost response causing a second pair; or a migration guessing how to divide
students/staff/history already mixed under a shared scope; or reconciliation
returning a school created by different request content under a reused key.

**Why:** The R124 blueprint reconciliation found §§2.2/3.1 defining
organizations as schools while §3.4 called them optional administrative units.
The live authorization and domain model follows the former, but the migrated
group flow initially created several `schools` rows under the one group root.
That made separate schools cosmetic and provisioned each principal with
group-wide sibling access. The retired Edge path had the inverse split: it
created leaf organization rows without the operational school profiles consumed
by owner workflows.

**Enforced by:** atomic topology, exact-scope, replay-recovery, principal, and
lifecycle coverage in
`backend/src/exams/exam-slot-group-root.spec.ts` and
`backend/src/exams/exam-session-group-root.spec.ts` (SEC-031: named or derived
group roots, missing/foreign schools, every write role and tenant-wide callers),
`backend/src/owner/owner-schools.service.spec.ts`, group-root pagination coverage
in `backend/src/owner/owner-directory-pages.service.spec.ts`, fail-closed
tenant-to-leaf resolution in `backend/src/common/common-edge-coverage.spec.ts`, portal retained-ID
and reconciliation coverage in
`apps/portal/src/tests/lib/api/group-onboarding.test.ts`, and database migration
and hostile-write coverage through gate `[17]` and its mandatory, separately
floored portable and isolated-PostgreSQL runners in
`scripts/run-migration-regression-gate.sh`;
bulk-import discovery, admission, and per-row revalidation are covered by
`backend/src/import/bulk-import-job.service.spec.ts` and
`backend/src/import/bulk-import-processor.service.spec.ts`;
gate `[17]` runs both, rejects skipped or shrunken PostgreSQL evidence, and
destroys the runner-owned database container afterward;
transport custody-ledger writes on the vehicle's leaf `organization_id` scope
are exercised against real PostgreSQL by the transport custody proof
(bpa_transport.postgres.test.mjs under supabase/migrations/tests) that gate
`[17]` runs through the same runner, floored by
BPA_TRANSPORT_POSTGRES_TEST_FLOOR.
A retained (append-only) transport table is immune to TRUNCATE and to forged
INSERT as well as to row UPDATE/DELETE: row triggers do not fire on TRUNCATE and
Supabase's default privileges give `service_role` ALL, so each such table has
`service_role` stripped of TRUNCATE and a statement-level BEFORE TRUNCATE trigger
that raises for the owner too, and the evidence history (written only by a
SECURITY DEFINER AFTER trigger) leaves `service_role` SELECT only. The real
PostgreSQL proof in the same file asserts `service_role` TRUNCATE and history
INSERT fail and that an `INSERT ... ON CONFLICT DO UPDATE` evidence replacement
records one history row per write.

Sweep of the other append-only or audit tables in `supabase/migrations` for the
same gap (service_role TRUNCATE and forged INSERT; listed here, NOT fixed by the
transport change, each needs its own owner-reviewed migration):

- `bulk_import_row_effects` (20260904180000): immutable row trigger and
  SELECT/INSERT grants, but no REVOKE of `service_role`'s default ALL and no
  BEFORE TRUNCATE trigger, so TRUNCATE still succeeds.
- `user_consents` (20260529195500): documented append-only, no immutability
  trigger found, `service_role` keeps default ALL, no BEFORE TRUNCATE trigger.
- `audit_logs`, `security_audit_log`, `security_audit_events` (baseline): only
  `updated_at` triggers exist; no immutability or TRUNCATE trigger, and
  `service_role` keeps default ALL, so rows can be edited, deleted and truncated.

### INV-TENANCY-010 — Every public table MUST end the migration chain with RLS, a policy, and a declared scope

**Applies to:** every table that a `supabase/migrations/*.sql` file creates in
schema `public`

**Normative:** Replaying the migration chain in filename order, every table that
exists in schema `public` at the end MUST have `ENABLE ROW LEVEL SECURITY` and at
least one `CREATE POLICY`, whether they appear in the creating migration or a
later one. The table MUST also either carry a `tenant_id` column or be a member
of the closed control-plane catalogue, where each entry names one catalogue
class and a written reason. A table MUST NOT be exempted by omission, by a
class outside the catalogue, or by an entry that no longer matches a table.
Statically visible DDL is the only evidence: quoted identifiers,
`IF NOT EXISTS`, unqualified names, `LIKE`, `PARTITION OF` and `INHERITS` column
inheritance, `CREATE TABLE ... AS`, `SELECT ... INTO`, renames, `SET SCHEMA`,
drops, `DROP POLICY`/policy renames and literal DDL inside `DO` blocks (any
dollar-quote tag, or a single-quoted body) are replayed, while DDL under a
literally false `IF` branch proves nothing. DDL the replay cannot see fails
closed: an `EXECUTE ... CREATE TABLE` inside a `DO` block and any `CREATE TABLE`
inside a function or procedure body are refused, so such a table is written as
literal DDL; a dynamic or function-body `DROP POLICY`, `DISABLE ROW LEVEL
SECURITY`, `ALTER POLICY`, rename, `SET SCHEMA` or open `CREATE POLICY` is refused
the same way, except in the frozen `DYNAMIC_DDL_LEGACY` migration files (a stale
legacy entry fails). Dollar-quote tags may be any identifier, including
non-ASCII (`$é$`); `EXPLAIN [ANALYZE] CREATE TABLE ... AS`, `WITH ... SELECT ...
INTO` and `ALTER TABLE x * ...` are replayed as the statements they run. A
`TENANT_CHILD_VIA_PARENT` entry MUST name a replayed `public` parent table that
carries `tenant_id`. The lint fails closed on what it cannot read: an `EXECUTE`
operand is accepted only as one plain literal (or a `format()` template) whose
text carries no backslash escape in an `E'...'` string and no comment marker. A
`format()` placeholder is accepted only when every argument is a plain literal,
except that a `%I` or `%L` may take a variable when it does not name a `SELECT ...
INTO` target, a dropped or renamed column, or a function, view, rule or schema;
a `%s` never takes a variable, a dollar-quoted or an `E'...\...'` argument. A `DO`
block is read under every `LANGUAGE` spelling (bare, double-quoted or string, before or
after the body) and an unreadable `DO` form or an `E'...'` body with a backslash is
refused. Literal view options, `DROP tenant_id` and column renames are read from
text with every single-quoted (`E'...'` included), dollar-quoted and double-quoted run
masked, every `CREATE VIEW` in a statement is checked, and a `DROP tenant_id` or
rename inside any `IF` branch counts as run; `U&"..."` / `U&'...'`, `standard_conforming_strings` and `row_security`
settings and `SET search_path` statements are refused; a `$` glued to an
identifier is not a dollar quote and a bare carriage return ends a line comment;
non-ASCII identifiers are read; and a table created in, or moved by `SET
SCHEMA` to, any schema other than `public` is refused because the lint covers
`public` only. Role and privilege statements are accepted only in allowlisted
shapes: `GRANT ... ON ... TO` roles in {`authenticated`, `service_role`,
`postgres`}, any `REVOKE`, `ALTER DEFAULT PRIVILEGES` with either, and `ALTER
ROLE` attributes that only remove authority (`NOSUPERUSER`, `NOBYPASSRLS`, ...),
and, for the closed list of writer roles pinned in `PINNED_ROLES` (size-pinned by
`PINNED_ROLES_SIZE`; today only `bp_release_evidence_writer`, feature 40's
release-evidence writer), `CREATE ROLE <pinned role>` carrying `NOLOGIN` and
`NOBYPASSRLS` and no attribute other than authority-removing ones, plus exactly
the grants that list declares for it (whitespace-normalised: schema `USAGE` and
one column-scoped `INSERT` on one table). Role DDL is otherwise refused because a
role can carry authority (login, RLS bypass, broad grants, membership); a pinned
`NOLOGIN`, non-`BYPASSRLS` role holding only its declared grant carries none
beyond that grant. A pinned role with `LOGIN`, `BYPASSRLS`, any other attribute,
an extra or different grant, a co-grantee or role membership, and every unlisted
role, stay refused (2026-11-18 op-rls, CTO ruling on feature 40);
otherwise role DDL, role membership, `SET ROLE`, `SET SESSION AUTHORIZATION`, `REASSIGN
OWNED`, `ALTER SYSTEM/DATABASE`, `ALTER SCHEMA ... RENAME`, a grant to `anon`
or `PUBLIC`, `BYPASSRLS`, `GRANT ALL`, `NO FORCE ROW LEVEL SECURITY`, `OWNER
TO`, materialised views, a view not created or altered with `security_invoker =
true`, a redefinition of `get_user_tenant_id()` or of any function a policy
relies on (matched as an exact identifier: bare, double-quoted, mixed-case,
non-ASCII or schema-qualified, however the schema is quoted; `is_platform_admin`, `is_org_admin`, `user_org_ids`, `user_has_role`,
the `app_private` authority functions, `uid`, `jwt`, `role`, `current_setting`),
an `ALTER FUNCTION` on any of them other than a volatility marker, a `SELECT ...
INTO <table>` inside a function body or `EXECUTE` text, and `DROP tenant_id`
with or without the `COLUMN` keyword are refused. The
only exemptions are exact file + sha256 pairs frozen in
`TENANT_RESOLVER_LEGACY` (3), `AUTHORITY_FN_LEGACY` (6), `PRIVILEGE_LEGACY` (2)
and `DYNAMIC_DDL_LEGACY` (8) and `VARIABLE_FORMAT_LEGACY` (6, the base migrations whose
`EXECUTE format()` takes a variable `%s` or a sensitive `%I`); each list is pinned in size from both sides
(`*_LEGACY_SIZE`), and an entry whose file is gone, changed or no longer needs it
fails. The lint also
refuses a chain shorter than `MIN_MIGRATIONS` (150) migrations or `MIN_PUBLIC_TABLES`
(300) replayed public tables. A policy satisfies the policy requirement only if its
predicate is not constant-open and, on a tenant table, is literally one
allowlisted shape that binds the row to the caller: `tenant_id` compared with
the caller's tenant (resolver or `tenant_id` claim, never the `sub` claim or
`auth.uid()`), the caller's uid or `sub` claim compared with an owner column, a
`column IN (subquery)` or `EXISTS (subquery)` whose own WHERE binds the caller
(an `EXISTS` also ties a column of its own FROM to a column of the policy row,
or is the platform-role check on `user_roles`), or exactly one schema-anchored
authority call (`public.` or bare `is_platform_admin`, `is_org_admin`,
`user_org_ids`, `user_has_role` with literal arguments; `app_private.`
`can_admin_organization`, `can_manage_role_scope`, `can_manage_policy_template`,
`is_active_conversation_participant`), alone or as `column IN (call)`. A
permissive policy with neither `USING` nor `WITH CHECK` is not an allowlisted
shape. This lint is defence in depth; the backend's explicit predicates are
the authoritative tenant boundary. Violations that predate the
gate live in a shrink-only baseline: a new violation, a stale entry or a count
different from the pinned ceiling fails (above it is refused; below it requires
lowering the ceiling to match).

**G3.4 diagnostic evidence:** `preflight_g3_4_*.test.mjs` replays the whole
chain for each domain and derives a conservative query census from the typed
release catalogue's controller/import closures. It checks actual role attributes,
RLS, policy expressions and grants, executes browser-role CRUD refusals, and
temporarily grants schema/table access in a rolled-back transaction to exercise
RLS independently of ACL containment. Two tenants with two schools each are
seeded. The evidence distinguishes explicit deny-direct, service-only and absent
policies; default-deny behavior is not proof that the policy-existence requirement
above holds. This diagnostic does not establish hosted-provider conformance or
the completeness of dynamic query discovery. See
`docs/evidence/preflight-g3-4-rls-nonbypass-20261202.md` for review gaps.

**Falsified by:** a migration that creates a `public` table and never enables
RLS on it; a table with RLS enabled and no policy that is not baselined; a
tenant-less table absent from the catalogue; a catalogue entry for a table that
has `tenant_id`, is unknown, or has no reason;
a `DROP FUNCTION` or `DROP ROUTINE` (with or without `CASCADE`) of a protected
function; `ALTER TABLE <view> SET (security_invoker = false)` or `RESET
(security_invoker)`; a `CREATE OR REPLACE`, `ALTER`, rename or `DROP` of a
function that an earlier migration's policy calls; a control-plane catalogue
whose size or content differs from `ALLOWLIST_SIZE` / `ALLOWLIST_SHA256`.

**Closed contract (CTO ruling R-E, 2026-10-22):** The lint is defence in depth
against honest mistakes in reviewed migrations, not an analyser of adversarial
SQL, and is judged against exactly these four items; valid SQL outside them is a
follow-up note, not a defect. (1) It fails closed on what it cannot analyse:
`EXECUTE` of anything but one plain literal or a `format()` template, `SELECT ...
INTO <table>` inside a function body or `EXECUTE` text, and dynamic or
function-body DDL on policies, RLS, renames or schemas are refused; literal DDL
in `DO` and function bodies is replayed as the statement it runs. There is no
per-file annotation mechanism: the only exemptions are the frozen file + sha256
legacy lists, which is stricter than an annotation. (2) A new or replaced view,
and `ALTER VIEW` or `ALTER TABLE` on a view, is refused unless it is declared
`security_invoker = true`; `false`, `RESET` or absent is refused. (3) Protected
functions are `get_user_tenant_id`, the hardcoded authority functions, and every
function called by a `CREATE POLICY` in an earlier migration of the replayed
chain; creating or replacing, altering (including `SET search_path`), renaming
onto, or dropping one is refused outside the legacy lists. (4) `DROP tenant_id`
with or without the `COLUMN` keyword is replayed. Each item has a rejected
fixture and an accepted control in `scripts/check-migration-rls.test.mjs`.

**Narrowing of R-E item 1 (stated, not hidden):** the lint does not require a
per-file allowlist annotation and does not reject every `CREATE`, `ALTER`,
`DROP` or `GRANT` inside a function or `DO` body. It rejects the bodies it
cannot read (a non-literal `EXECUTE`, a `format()` whose placeholder is fed by a
variable and whose text is function, view, rule or schema DDL, `SELECT ...
INTO <table>`, `CREATE TABLE`, protection-removing DDL) and replays or guards
literal DDL, so a literal `ALTER TABLE ... ADD COLUMN`, `CREATE INDEX` or
`CREATE TRIGGER` in a body is accepted because it cannot change RLS posture. A
`format()` whose arguments are all literals is expanded and judged as the
statement it spells. Protected functions are protected from the first
`CREATE POLICY` or `ALTER POLICY` that calls them, within the same file as well
as in later files. `DROP SCHEMA`, `DROP OWNED`, `CREATE RULE` and a `.sql`
file whose name is not `YYYYMMDDHHMMSS_description.sql` are refused. A view's
`security_invoker` option is read from the statement header, never from its body.

**Why:** Backend Prisma uses `service_role` and bypasses RLS, so RLS is the only
protection for every other role. A table added without it is readable and
writable through PostgREST by any authenticated user across tenants, and nothing
else in the chain notices.

**Enforced by:** `scripts/check-migration-rls.mjs` (gate `[62]`), with its
catalogue in `scripts/migration-rls-control-plane-allowlist.json` and its
shrink-only baseline in `scripts/migration-rls-baseline.json`. The
`--selftest` carries positive and negative cases for every replayed DDL form,
including an always-true (`USING (true)`) policy on a tenant table and a
`CREATE SCHEMA ... CREATE TABLE`, and `scripts/check-migration-rls.test.mjs`
(wired in gate `[62]`) holds the mutation proofs.

**Limits:** Protection inside an `IF`/`ELSIF`/`ELSE` branch of a `DO` block is
credited only when the branch provably runs: it is the branch that created the
table, or it is guarded by an existence test on that table
(`IF EXISTS (.. pg_tables ..)`, `to_regclass(..) IS NOT NULL`) or by
`IF NOT EXISTS (.. pg_policy ..)` naming that policy. `ENABLE ROW LEVEL SECURITY`
inside a string literal is data, not a command. A conditional `DROP TABLE` hides
a table only under its own `to_regclass` test.

### INV-TENANCY-012 — A missing tenant or actor MUST be refused, never coerced to the empty string

**Applies to:** every `backend/src/**` controller, service and helper that reads
`tenant_id`, `tenantId`, `sub`, any `*UserId` / `*user_id` key, `actorId`,
`actor_id` or any other `actor*` key, `sender_id`, `creator_id`, `uploaded_by`,
`created_by`, `author_id`, any `initiated_by` / `sent_by` / `updated_by` /
`marked_by` / `approved_by` / `recorded_by` / `assigned_by` / `issued_by` /
`reviewed_by` / `processed_by` / `deleted_by` / `performed_by` key, `profile_id`
or `owner_id` from a JWT payload, request context, argument or
database row (the same key set the Semgrep rule matches)

**Normative:** An authenticated route that needs a tenant MUST obtain it through
`requireTenantId` (`backend/src/common/require-tenant-id.ts`), which throws 403
when the tenant is absent, and MUST obtain the acting user through
`requireActorId` (`backend/src/common/require-actor-id.ts`), which throws 401
when the actor is absent. Controllers may use the request-level delegates
`requestTenantId` / `requestActorId` in
`backend/src/common/request-identity.ts`, which enforce the same refusals.
A missing tenant or actor MUST NOT be coerced to `''`
by `?? ''` or `|| ''` (single or double quotes) and forwarded to a service,
query or audit record: Prisma runs as `service_role` and an empty string is a
valid-looking but unscoped value. Public and system callers that legitimately
have no tenant or actor MUST declare an honest optional type (`string |
undefined`) instead of `''`. Optional non-identity inputs such as a search
filter `q ?? ''` are outside this clause.

**Falsified by:** `<expr> ?? ''`, `<expr> || ''`, `<expr> ??= ''`,
`<expr> ||= ''`, the same with an empty template literal, or
`<expr> ? <expr> : ''`, in single or double quotes, where `<expr>` is a bare or
member expression, or a computed string key such as `user['tenant_id']`, ending
in `tenant_id`, `tenantId`, `sub`, `*UserId` / `*user_id` (for example `userId`,
`user_id`, `ownerUserId`), `actor*` (for example `actorId`, `actor_id`),
`sender_id`, `creator_id`, `uploaded_by`, `created_by`, `author_id`, the
`*_by` verbs `initiated`, `sent`, `updated`, `marked`, `approved`, `recorded`,
`assigned`, `issued`, `reviewed`, `processed`, `deleted` and `performed`
(camelCase or snake_case), `profile_id` or `owner_id`, optionally wrapped in
parentheses such as `(user.sub) ?? ''`
(for example `user.tenantId`, `req.user.tenant_id`, `app_metadata?.tenant_id`,
`req.user!.sub`, `args.userId`, `row.user_id`), in non-spec `backend/src/**/*.ts`;
a request with no tenant reaching a service with `''`; a request with no `sub`
recorded as an actor of `''`. Database-row projections such as
`row.user_id ?? ''` are NOT exempt: an absent owner column is a missing identity
and must stay `null`/`undefined`. Object literals that assign an empty string
(single/double quotes or an empty template literal) to a key matching
`[tT]enant_?[iI]d`, `[a-zA-Z]*[uU]ser_?[iI]d`, `[aA]ctor[a-zA-Z_]*`, `sender_?[iI]d`,
`creator_?[iI]d`, `uploaded_?[bB]y`, `created_?[bB]y`, `author_?[iI]d`,
`(initiated|sent|updated|marked|approved|recorded|assigned|issued|reviewed|processed|deleted|performed)_?[bB]y`,
`profile_?[iI]d`, `owner_?[iI]d` or `sub`
also falsify the gate, for example `{ tenantId: '' }` or `{ userId: "" }`, as do
destructuring defaults to an empty string for those keys, for example
`const { tenantId = '' } = user`, `{ tenantId: t = '' }` or `({ sub = '' }) =>`.

**Why:** Coercing a missing identity to `''` turns an authorization failure
into a silent unscoped read or an unattributed write, and the type system no
longer records that the value may be absent.

**Enforced by:** Semgrep rule `brightpath-no-empty-identity-coercion` in
`.claude/semgrep/brightpath-invariants.yml`, run by ratchet gate `[8]`
(`scripts/semgrep-invariants-ratchet.sh`) against a zero baseline, with a
positive and negative fixture in `scripts/tests/semgrep-gates-regression.sh`;
helper behavior is covered by
`backend/src/common/require-request-identity.spec.ts` and the request-level
delegation tests in `backend/src/common/request-identity.spec.ts`. The tenantless
permission-check refusal for an admin naming another subject is covered by
`backend/src/auth/auth.controller.spec.ts`.

delegation tests in `backend/src/common/request-identity.spec.ts`. The grades
enrollment refusal for a caller with no tenant is proven by
`backend/src/grades/grades-enrollments-tenancy.spec.ts`. Service-level
refusal of a tenant-less caller on the subscription read path is covered by
`backend/src/finance/finance-subscriptions.service.spec.ts` and
`backend/src/finance/finance-tenant-billing-refusal.spec.ts`.
The dev self-assign refusal of a
tenantless caller is covered by `backend/src/auth/auth-dev.controller.spec.ts`.


---

### INV-TENANCY-013 — A read MUST carry tenant, school and resource in the query

**Applies to:** backend (every by-id read, list and aggregate of a school-owned
record: students, classes and class sections, enrolments, counseling sessions,
school profiles, and the sibling reads that expose them)

**Normative:** A read keyed by a caller-supplied id MUST put the tenant, the
caller's school scope and the resource id in the same database predicate. The
school scope is derived server-side from the role rows that authorized the
route (ADR-006) and is never widened by the id, a path or query school id, or a
client claim. A record outside the caller's tenant or school MUST be
indistinguishable from a missing one: HTTP 404, never `200` with a null body,
never `403` naming a sibling school, and never a post-fetch filter. A caller
authorized only by a guardian or self relationship (parent, student) is decided
by that relationship, not by a school row. A caller with no school scope matches
nothing; a tenant-wide actor still stays inside its own tenant.

A list or aggregate (page, total, count, stats, export feed) over school-owned
rows MUST carry the same predicate: a principal whose authority is one school
(an ADR-006 leaf) sees only that school's rows and counts, and a tenant-wide
figure is produced only for a tenant-wide principal. Both are derived from the
server-side `organizationScope` of the rows that authorized the route, never
from a query parameter, a filter such as `class_section_id`, or a client claim;
a filter can only narrow inside the scope. A request with no scope lists and
counts nothing.

A teacher's authority over students is a teaching relationship, not the
school: a by-id read of a student, every sub-read of that student, every
lookup of one student's enrolment by a student id in the query string
(`GET /enrollments/check?studentId=`), and every
list or aggregate of students or of their enrolments (page, total, count,
stats, export feed) requires that the teacher is live staff of the student's
school and is the class teacher of, or holds a timetable assignment in, a
section the student is enrolled in for the current academic year. A by-id read
decides the relationship with the guardian module's check
(`teacherTeachesStudent`); a list or aggregate expresses the same relationship
as a query predicate in the single WHERE that produces the rows and the count
(`studentListScopeWhere`, `backend/src/common/student-list-scope.helper.ts`),
never a post-fetch filter and never one query per row, because a school-wide
list would disclose what the by-id 404 hides. A teacher who teaches no section
lists and counts nothing. The relationship is evaluated per role row: only a row whose school covers the student counts, so a
school-1 admin row never donates authority over a school-2 student that only a
school-2 teacher row covers. School-wide roles (admin, principal, deputy and
the other non-teacher staff roles the route admits) keep school scope without a
teaching link; learner roles stay with the guardian or self relationship and
never donate a school-wide scope to a list. A
teacher outside the relationship gets the same 404 as a missing student on a
by-id read and an empty result on a list or aggregate.

A guardian link is the authority for a parent reading a child (ADR-006
relationship grant), even when the guardian is linked to children in different
schools of one tenant; the link, not the school row, decides that read.

**Falsified by:** `GET /classes/:id` returning `200 {data: null}` for another
tenant's class; `GET /students/:id` returning a school-2 student to a school-1
teacher; `GET /organization/schools/:id/basic` returning a sibling school to any
role; an id lookup that fetches by `tenant_id` and compares the school after the
fetch; `GET /students/stats` or `/count`, `GET /enrollments`,
`GET /enrollments/stats`, `GET /student-enrollments` or
`GET /students/counseling/sessions` returning another school's rows or a
tenant-wide total to a school-1 principal; a teacher reading a same-school
student they do not teach; a teacher listing or counting same-school students
they do not teach.

**Why:** the per-role end-to-end suite reproduced all three on a two-school
tenant. Prisma runs as `service_role` and bypasses RLS, so the query predicate is
the only boundary (INV-TENANCY-001/002). Reads that already compared the school
after the fetch answered `403` for a sibling school, which confirms the record
exists.

**Enforced by:** `backend/src/enrollments/learner-batch/learner-batch-section-school.INV-TENANCY-013.spec.ts` (a learner batch may target only a class section whose class belongs to the batch school, at validation and in the commit-time section lock; a tenant-wide grade level never admits a sibling school's section); `backend/src/students/students-profile-access.spec.ts` (an unlinked child answers the by-profile read exactly like a missing one, and a linked parent still reads the record); `backend/src/content/documents-school-scope.INV-TENANCY-013.spec.ts` (`documents` carries no school column, so a caller whose route-authorizing rows are bound to schools lists, reads, downloads, edits and deletes only the documents they uploaded, and every other tenant document answers like a missing one with no signed URL and no access receipt; a tenant-wide grant keeps tenant-wide visibility and a missing scope fails closed); `backend/src/organization/organization-schools-with-counts.INV-TENANCY-013.spec.ts` (`GET /organization/schools-with-counts` is a school-administration read, not open to every authenticated role, and a school-bound principal lists and counts only its own schools); gate `[28]` (the canonical backend verification receipt, whose
backend jest run collects every spec named here) and gate `[6]` (backend
compile) hold the swept set below; no gate detects an unswept school-owned read
(see the coverage limit at the end of this list). The subject PATCH of an id missing from the caller's tenant is 404, never 200 `{count:0}`, pinned by `backend/src/academic/subjects-admin.controller.spec.ts`. The in-memory-WHERE evaluators in

(see the coverage limit at the end of this list). The grade-read school and
learner predicates are proven by
`backend/src/grades/grades-academic-standing-school.spec.ts`,
`backend/src/grades/grades-academic-reports-school.spec.ts` and
`backend/src/grades/grades-read-authorization-learner.spec.ts`;
`backend/src/grades/grades-gpa-calculate-school.INV-TENANCY-013.spec.ts` proves
`POST /grades/students/:studentId/gpa/calculate` answers a sibling-school
learner with the same 404 as a missing one and reduces only in-scope
enrolment rows, and
`backend/src/grades/transcript-fee-school-scope.INV-TENANCY-013.spec.ts` proves
the transcript fee reads (current obligation, retrieval access, student fee
total) carry the caller's school predicate. The in-memory-WHERE evaluators in
`backend/src/common/guards/school-scoped-resource.guards.spec.ts`,
`backend/src/classes/class-scoped-read.helper.spec.ts`,
`backend/src/organization/organization-school-basic.helper.spec.ts`,
`backend/src/students/students.service.spec.ts` and
`backend/src/students/students-profile.service.spec.ts` prove the sibling-school
and cross-tenant 404 plus the in-scope read; `backend/src/students/students-read-bounds.spec.ts`
proves the by-profile read is an explicit allowlist (no legacy `students.notes`); the same guards spec and
`backend/src/guardians/guardians-access-boundary.spec.ts` prove the teaching
relationship (class teacher, timetable, past year, no enrolment, no staff row,
per-row coverage, enrolments beyond one page);
`backend/src/common/guards/student-read-relationship.spec.ts` proves the
per-role-row authority (school-wide, teacher-bound, learner) and the section
roster counterpart; `backend/src/common/student-list-teacher-scope.spec.ts` (two schools, a class
teacher, a timetable-only teacher and a teacher who teaches nobody across
`GET /students`, `/students/count`, `/students/stats`, `GET /enrollments`,
`/enrollments/stats` and `/student-enrollments`),
`backend/src/students/students-school-scope-lists.spec.ts`,
`backend/src/enrollments/enrollments-school-scope-lists.spec.ts` and
`backend/src/classes/classes-school-scope-lists.spec.ts` evaluate the list and
aggregate WHERE against in-memory rows;
`backend/src/enrollments/enrollments-check-school-scope.spec.ts` proves the
`GET /enrollments/check?studentId=` school and teaching predicate and
`backend/src/students/students-counseling-scope.spec.ts` the counseling-session
list scope and `backend/src/students/students-profile-records.helper.spec.ts`
the certificate and achievement lists of a live student;
`backend/src/common/testing/in-memory-where.spec.ts` proves the evaluator those
specs rely on, and `backend/src/common/testing/build-excludes-testing.spec.ts`
that `tsconfig.build.json` keeps it out of the production build;
`backend/src/common/student-relation-scope.helper.spec.ts`,
`backend/src/enrollments/enrollment-class-counts.helper.spec.ts`,
`backend/src/enrollments/enrollment-existing-where.helper.spec.ts`,
`backend/src/enrollments/enrollment-write-scope.guard.spec.ts`,
`backend/src/enrollments/enrollments-controller-scope.spec.ts`,
`backend/src/enrollments/enrollments.controller.spec.ts`,
`backend/src/enrollments/enrollments.service.spec.ts`,
`backend/src/enrollments/student-enrollments-compat.controller.spec.ts`,
`backend/src/classes/classes.service.spec.ts`,
`backend/src/students/students-lifecycle.controller.spec.ts`,
`backend/src/students/students-list-page.helper.spec.ts`,
`backend/src/students/students-profile-access.helper.spec.ts`,
`backend/src/organization/organization.controller.spec.ts` and
`backend/src/organization/organization-school-write.service.spec.ts` pin the
tenant, school and resource predicate of the remaining reads in the swept set;
route wiring of the student/section/enrolment guards is pinned by
`backend/src/common/guards/school-scoped-resource.wiring.spec.ts` and the guard
chain over real routes by
`backend/src/common/guards/school-scoped-resource.route.spec.ts`; the published
400/401/403/404 responses and integer paging contract of those routes by
`backend/src/enrollments/enrollments-read-docs.spec.ts` and
`backend/src/common/dto/page-window.dto.spec.ts`, and
`backend/src/academic/subjects-by-id-tenancy.spec.ts` covers the subject by-id
read (`GET /subjects/:id`: 404 when missing or outside the tenant, never a 200
null body). These specs
are collected by the backend jest suite and cover the swept set only: the
students, enrolments, classes, school-profile and subject by-id reads. A school-owned read in
another module is not covered until its spec is added to this list.
The attendance, assignment-submission, school-parents and student-timetable
reads keyed by a learner, class or school id are added to the swept set by
`backend/src/attendance/attendance-stats-scope.INV-TENANCY-013.spec.ts`
(`GET /attendance/stats/student/:studentId`, `/stats/class/:classId` and
`/attendance/student/:studentId/records`: the
learner or class resolves in one predicate carrying tenant, the caller's
attendance school/teaching branches and the id, and a sibling-school,
other-tenant or missing id reads no school's policy),
`backend/src/assignments/assignment-submissions-student-scope.INV-TENANCY-013.spec.ts`
(`GET /assignments/submissions/student/:studentId`: a learner reads only their
own submissions; staff only a learner of a school their staff role rows cover;
the submission read carries tenant, learner and the learner's school),
`backend/src/organization/organization-school-parents-scope.INV-TENANCY-013.spec.ts`
(`GET /organization/schools/:schoolId/parents`) and
`backend/src/timetable/timetable-student-scope.INV-TENANCY-013.spec.ts`
(`GET /timetables/student/:studentId`). Each double answers only through the
predicates the query carries, so a dropped predicate returns foreign rows. These
routes refuse a sibling-school, other-tenant and missing id with one
identical `403` (the refusal their modules already used for a sibling school),
so the answer no longer tells an existing id from a missing one; moving them to
the `404` this clause names is an open conformance item, not yet done.
routes refuse a sibling-school, other-tenant and missing id with the `404` this
clause names, in each module's not-found shape (`Attendance learner not found`,
`Attendance class not found`, `Student not found`, `School not found`); each
spec renders the three refusals through the real `HttpExceptionFilter` with the
request held fixed (`backend/src/common/testing/inv-tenancy-013-refusal.spec-helper.ts`)
and asserts they are byte-identical. A caller with no role row for the route
(no attendance staff row, neither a learner record nor a staff row for
submissions, no timetable role row, or a route role `RolesGuard` rejects) stays `403`:
that is authorization, not scope. The same sweep moved the other attendance
reads that answered `403` for an out-of-scope id:
`GET /attendance/stats/teacher/:teacherId` (a missing, sibling-school or
over-matched teacher id is one `404 Attendance teacher not found`; a teacher
without a cross-teacher role stays `403`), proven by
`backend/src/attendance/attendance-teacher-scope-two-staff-rows.spec.ts`, and
the configured-session reads `GET /attendance/configured-sessions/:id`,
`/:id/roster`, `/:id/commit` (a session of a cohort the caller may not read is
the same `404 ATTENDANCE_SESSION_NOT_FOUND` as a missing session) and
`GET /attendance/configured-sessions?cohort_id=` (a missing, sibling-school or
unassigned cohort is one `404 Attendance class not found`), proven by
`backend/src/attendance/attendance-configured-read-scope.INV-TENANCY-013.spec.ts`.
No portal or Flutter caller of these reads branches on `403` versus `404`.
Configured-attendance writes (open, commit, correct) keep their `403` refusals.

students, enrolments, classes and school-profile reads. A school-owned read in
another module is not covered until its spec is added to this list. The caller-keyed permission check
(`POST /auth/roles/permissions/check`) is outside the swept set;
`backend/src/auth/roles-permissions-tenant-grant.spec.ts` proves it discloses no
other user's global grant.

### INV-TENANCY-020 — School-wide attendance figures are school-leadership figures

**Applies to:** backend (`GET /attendance/stats/school`, `GET /attendance/trends`, `GET /analytics/attendance/trends`, `GET /analytics/attendance/by-class`, `GET /analytics/attendance/summary`, `GET /analytics/charts/attendance-breakdown`, the `attendanceRate` field of `GET /analytics/dashboard/stats`, the `attendanceRate` field of `GET /analytics/advanced/overview`, and the `avgAttendance` field of `GET /analytics/grade-levels/overview`); the role list for every one of them is `ATTENDANCE_SCHOOL_WIDE_READ_ROLES`

**Normative:** A school-wide attendance figure (a school total, a school trend line, or a per-grade school average) MUST be served only to school-leadership roles: admin, school_admin, principal, deputy_principal and senior_master. A staff-read role that is not school leadership, including teacher and class_teacher, MUST NOT receive it. Such a caller uses the class-scoped or own-dashboard reads instead, each confined by INV-TENANCY-013. A grade-level overview MAY be served to every dashboard role for its counts, but its `avgAttendance` MUST be null for any grade whose school no school-leadership role of the caller covers, and no attendance aggregate may read students of a school outside that leadership scope. A covered grade with no attendance entries in the window MUST also return null, never 0: no data is not 0% attendance.

**Falsified by:** a `@Roles` set on either attendance route that admits `teacher` or `class_teacher`; a school total or trend served to a plain teacher; a grade-level `avgAttendance` number served to a caller with no leadership row for that grade's school (including a teacher or FINANCE caller, or a principal's teacher row at another school); a covered grade with no attendance entries served `avgAttendance: 0`; an advanced overview `attendanceRate` computed from a non-leadership role row (an HOD-only caller reading it, or a principal's teacher/HOD row at another school widening it); a covered advanced-overview caller with no entries served `attendanceRate: 0`; a school-wide total (`GET /attendance/stats/school`) whose window holds no marked entries served `attendanceRate: 0`; a trend day (`GET /attendance/trends`) with no marked entries served `attendanceRate: 0`.

**Why:** The two school-wide routes reused `ATTENDANCE_STAFF_READ_ROLES`, so any teacher read the school's Present/Absent/Rate and the trend line. INV-TENANCY-003 scoped those figures to the school, not to the caller's role. The authoritative role list is `ATTENDANCE_SCHOOL_WIDE_READ_ROLES` (`backend/src/attendance/attendance-access.ts`).

**Enforced by:** `backend/src/attendance/attendance-school-wide-roles.spec.ts` (backend route roles); `backend/src/analytics/analytics-school-wide-attendance.spec.ts` (analytics route roles and the dashboard attendance rate); `backend/src/analytics/stats-grade-levels-attendance-scope.spec.ts` (grade-level `avgAttendance` per leadership scope); `backend/src/attendance/attendance-school-wide-null-rate.INV-TENANCY-020.spec.ts` (school total and trend answer `attendanceRate` null with no marked entries, never 0); `apps/portal/src/tests/pages/attendance/school-attendance-no-data.INV-TENANCY-020.test.tsx` (the school attendance dashboard renders "No data" for a null rate); `apps/portal/src/tests/pages/attendance/school-wide-attendance-gate.test.tsx` (portal presentation gate, which issues no school-wide request for other roles); `apps/portal/src/tests/hooks/useAttendanceSummary.test.tsx` (the tenant attendance summary request is not issued by hod, teacher, class_teacher or finance); `apps/portal/src/tests/pages/primary/PrimaryDashboard.test.tsx` (grade-level `avgAttendance` placeholder, never 0%); `backend/src/analytics/advanced-analytics-overview-attendance-scope.spec.ts` (advanced overview `attendanceRate` per leadership-row scope, null never 0%); `apps/portal/src/tests/components/analytics/AnalyticsOverview.test.tsx` (advanced overview attendance placeholder, never 0%)

### INV-TENANCY-021 — A cross-teacher dashboard read MUST be confined to the caller's schools

**Applies to:** backend (`GET /attendance/stats/teacher/:teacherId`)

**Normative:** A read of another teacher's dashboard MUST be refused unless the caller's school scope covers the target teacher's school (`staff.organization_id`). The register aggregate MUST carry the caller's school predicate on the class of every register it counts. A tenant-wide caller is not school-confined. A self-read is decided by the self check and is confined to the caller's own schools.

**Falsified by:** a school-scoped principal receiving register counts for a teacher whose school is outside the caller's scope; a school-scoped teacher-dashboard aggregate with no class `organization_id` predicate.

**Why:** C12. The privileged branch of `assertAttendanceTeacherScope` returned before any school check, and `computeAttendanceTeacherStats` counted every register of the tenant. A school-A principal therefore read a school-B teacher's session and attendance-rate figures.

**Enforced by:** `backend/src/attendance/attendance-teacher-dashboard-scope.spec.ts`

### INV-TENANCY-025 — A child MUST link to an existing guardian only by explicit, school-scoped id

**Applies to:** backend (student create, the legacy CSV/record import, and any path that calls `StudentsCreateHelpersService.attachGuardian`)

**Normative:** A child's guardian link MUST reuse an existing guardian only when the caller names it by explicit `guardian_id`, the guardian belongs to the caller's tenant, and that guardian is already linked to a student of the school the create resolves to. Such an id that fails either predicate MUST answer like a missing guardian (HTTP 404). Without an explicit id, a phone or email match against an existing guardian MUST be refused with HTTP 409 and a hint; a match MUST NOT be linked silently and MUST NOT produce a duplicate guardian. A create with no matching contact creates a new guardian record.

**Falsified by:** a student create that links an existing guardian row found only by phone or email; an explicit guardian id linked from another tenant, or from a school where the guardian has no student link; a phone or email collision that links or silently duplicates the guardian.

**Why:** A guardian row bound to a parent login (`guardians.user_id`) is one family's identity. Linking a new child to it on a shared phone number gives that parent read access to the child, which the guardian link authorizes (INV-TENANCY-013's guardian-link authority).

**Enforced by:** `backend/src/students/students-guardian-link.spec.ts` (a phone or email collision is refused with 409 and not linked; a new guardian is created when nothing matches; an explicit `guardian_id` is linked only after a tenant and school scoped lookup; an out-of-scope explicit id answers 404)

### INV-TENANCY-024 — A student record MUST bind only to a profile holding the student role in its school

**Applies to:** backend (every write that sets `students.profile_id`: student create, the legacy CSV import, and any future linker)

**Normative:** A write that links a student record to a profile MUST prove from the database that the profile holds a `student` role row for the record's school, or a tenant-wide `student` row. The profile MUST also lie inside the school scope of the caller's authorizing role rows. A profile whose role rows are staff or guardian only MUST NOT be linked, and a profile outside the caller's schools MUST answer like a missing profile.

**Falsified by:** a student row whose `profile_id` points at a profile with no student role row, such as a guardian or a staff account imported as a learner.

**Why:** `ParentChildGuard` and `isStudentSelf` treat `students.profile_id == auth user` as self access. A non-student profile linked to a student record therefore reads that child's record as its own.

**Enforced by:** `backend/src/students/students-school-import.spec.ts` (a legacy import refuses a sibling-school profile and a profile without a student row in its school, and still imports an in-scope student profile)

### INV-TENANCY-034 — An exam read or write MUST carry the caller's school as well as the tenant, and a record of another school MUST answer as an unknown id

**Applies to:** backend (every route under `exams/`: sessions list/read/update/statistics, timetable create and read, seating generate/overwrite/read, student seating, invigilators, staff schedule, report stats and PDF, grade completeness and missing grades, term-scoped timetable slots list/create/update/delete, practice-test result recording; the practice-test module catalogue `kcpe_prep_modules` is tenant-wide curriculum content with no school column and stays tenant-scoped)

**Normative:** Backend Prisma bypasses RLS, so a query on an exam table MUST predicate the tenant AND the caller's school, derived from the route's authorized role rows (`requestRoleScope`), never from the request body. The school of `exam_sessions` is its required `organization_id`; of `exam_timetable_entries` and of invigilator rows the school of the entry's session; of `exam_seating` the learner's `students.organization_id`; of `staff` and `students` their own `organization_id`; of an assessment its class's `organization_id`; of a term-scoped `exam_timetable_slots` row its own nullable `organization_id`, which a slot left unattributed by the backfill holds as NULL and which then matches a tenant-wide caller only. A new slot is filed server-side under the school the request names (it MUST be one the caller holds), else the caller's only school, else the tenant's only school for a tenant-wide caller; any other caller is refused. A slot's invigilator MUST be staff of the slot's own school, even for a tenant-wide caller. Every id taken from a path, query or body (session, entry, learner, staff, assessment, class section) MUST be resolved inside that scope before it is read, written, overwritten or deleted, and a write MUST repeat the predicate on the write itself. A record of another school MUST answer 404 with the same shape as an unknown id, never 403 and never an empty 200 that proves the id exists. A caller whose scope is tenant-wide keeps tenant-wide access, and a caller of another tenant matches nothing. A learner-only caller is authorized by the guardian or self relationship and takes no learner school predicate, but its entry and session reads stay scoped.

**Falsified by:** an admin of school A who PATCHes, lists or reads school B's exam session in the same tenant; adds a timetable entry to, seats learners into, wipes the seating of, assigns an invigilator to, or reads the seating, invigilators or staff schedule of a school-B entry; seats a school-B learner on a school-A entry; lists, edits or deletes a school-B or unattributed term-scoped exam slot, files a new slot under school B or puts school-B staff on a school-A slot; records a practice-test result for a school-B learner; a school-A teacher who reads a school-B learner's exam seating; a report, PDF or completeness aggregate that counts school-B grades for a school-A caller.

**Why:** the exams module scoped every query by tenant only. Because the first-school release refuses these routes, the hole was invisible there; in the full runtime an admin of one school could rename or cancel another school's exams, destructively reseat their candidates and read learner names, admission numbers and marks (finding SEC-009, cases AZ-001, AZ-002 and AZ-003 of the 2026-12-03 attack confirmation report).

**Enforced by:** `backend/src/exams/exams-sessions-cross-school.spec.ts`, `backend/src/exams/exams-controller-cross-school.spec.ts` and `backend/src/exams/exams-operations-cross-school.spec.ts` (two schools of one tenant and a second tenant against an evaluating Prisma double, `exams-cross-school.prisma-double.spec-helper.ts`), the last also covering `ExamTimetableSlotsController`; and gate `[17]` of `scripts/ci-local-gates.sh`, whose `scripts/run-migration-regression-gate.sh` runs the slot school backfill proof exam_timetable_slots_school_scope.test.mjs under `supabase/migrations/tests/`.

### INV-TENANCY-023 — A write that re-targets an existing row by a composite key MUST predicate every key component

**Applies to:** backend (any write path that locates a stored row by a composite or natural key before it updates, restores or overwrites that row, for example the grades single-record upsert lookup)

**Normative:** A write that looks up an existing row to update, restore or overwrite MUST predicate the tenant and every field of the key that identifies the row, including subject and term where the key includes them, not a subset of them. A row that matches only part of the key is a different record: the write MUST treat it as absent and create or refuse, never mutate it. The lookup MUST run in the same transaction as the write. Predicating the full key MUST NOT deny a caller who was legitimately writing that same key before.

**Falsified by:** a single-record upsert whose existing lookup matches student, assessment and tenant but not subject or term, so a write for subject B overwrites the subject-A grade for the same assessment; a restore that resolves a tombstone belonging to a different key.

**Why:** the grades single-record upsert looked up the existing grade by student and assessment only. A write for a second subject in the same assessment silently changed the first subject's recorded mark, which is a cross-subject write on an official record.

**Enforced by:** `backend/src/grades/grade-upsert-one.helper.spec.ts`.

### INV-TENANCY-022 — An accepted invitation MUST NOT overwrite an account's established identity fields

**Applies to:** backend (invitation acceptance onto an existing profile)

**Normative:** An accepted invitation MAY fill an empty tenant, organization,
name or email field on the redeeming account's existing profile. It MUST NOT
replace a non-empty value of those fields with invitation data. A profile write
on acceptance MUST carry the tenant predicate, so a profile that belongs to
another tenant is refused rather than re-homed.

**Falsified by:** an acceptance update that sets `full_name` or
`organization_id` on a same-tenant profile that already holds them; an
acceptance that moves an existing profile to the invitation's school.

**Why:** An invitation token is a credential for a role grant, not authority to
rewrite the identity record the account already has. A redeemed invitation that
renamed the account or re-homed it to another school altered official identity
data the account owner never authored.

**Enforced by:** `backend/src/onboarding/onboarding-invitation-acceptance-integrity.spec.ts`

### INV-TENANCY-026 — A profile email MUST be the sign-in identity email and MUST NOT change through the directory

**Applies to:** backend (admin profile create, `PUT /profiles/:id`, and `PUT /user-roles/:id/account`)

**Normative:** The profile `email` is the address the account signs in with. An
admin create MUST store the auth identity's email and MUST refuse with 400 a
requested email that differs from it. A directory update MUST refuse with 400 any
email that differs from the stored profile email; an unchanged email is accepted
as a no-op. The directory MUST NOT call the auth provider to change the identity,
and the portal MUST present the email as read-only.

**Falsified by:** a profile row whose email differs from the auth identity email
as stored by an admin create; a directory update that persists a different
email; a directory edit that returns success while the profile and the auth
identity disagree.

**Why:** A directory email change never reached the auth account, so the user
could not sign in with the address the admin saw. Admin-typed input must not
become the identity record.

**Enforced by:** `backend/src/users/users-identity-email-binding.spec.ts`

### INV-TENANCY-027 — An admin MUST NOT attach an auth account to a tenant without a pending invitation

**Applies to:** backend (admin profile create, `POST /users`)

**Normative:** An admin MUST NOT create a profile for an existing auth account
unless a pending, unexpired invitation (`user_invitations_v2` with status `pending`
and `accepted_at` null) exists for that account's sign-in email in the caller's
tenant, matched case-insensitively. Otherwise the create MUST be refused with 400
and nothing is written. The refusal message carries no identifiers.

**Falsified by:** a successful admin create for an auth account that has no
matching pending, unexpired invitation in the caller's tenant.

**Why:** The create DTO binds an existing auth UUID, so an admin could attach any
unprofiled auth account, including one that signed up for another school, to the
caller's tenant. No clause permits that attachment without the account holder's
invitation.

**Enforced by:** `backend/src/users/users-attach-invitation-gate.spec.ts`

### INV-TENANCY-029 — A persistence field MUST be applied in Prisma, the ordered migrations and the API contract before it is called implemented, and every table MUST carry a declared scope

**Applies to:** `backend/prisma/schema.prisma`, `supabase/migrations/` replayed in filename order, backend DTOs and `backend/openapi.json`, and the helpers under `backend/src/common/domain-persistence-contract/` run by `scripts/check-domain-persistence-contract.mjs`.

**Normative:** An intended entity field MUST be reported as a PROPOSAL unless the Prisma model (database column name), the ordered migration replay and the DTO/OpenAPI contract all carry it. Every public table MUST either carry a NOT NULL `tenant_id` (and, when declared school or resource scoped, a NOT NULL leaf `organization_id`) or belong to a closed catalogue class whose authorization contract has been independently reviewed; an absent declaration is never a wildcard. A provider reference MUST be unique only within its tenant and merchant account, and a learner number only within its tenant and leaf school. A JSON column MUST be a registered, versioned extension with an existing validator and index; typed state MUST NOT live in an unregistered JSON column. Existing findings are recorded as exact fingerprints in `scripts/domain-persistence-contract-baseline.json`, which may only shrink.

**Falsified by:** a field reported as implemented while missing from any of the three sources; a public table with no tenant scope and no reviewed closed class; a nullable `tenant_id` or leaf `organization_id` on a scoped table; a unique constraint broader than its authority namespace; an unregistered JSON column holding typed state; a new finding or a stale baseline entry that the gate accepts; an unseeded baseline that the gate accepts.

**Why:** Feature 14 (FR-001, FR-006, FR-008, FR-014) found schema, migration and DTO drift, tenant-less tables and over-broad unique constraints that no check enumerated. Prisma bypasses RLS, so a table without a declared scope is a table whose isolation rests only on review.

**Enforced by:** `scripts/check-migration-review.system-email.test.mjs` (the system identity
email tables pass the review only as the reviewed closed class, with no client
policy or grant); gate `[72]` of `scripts/ci-local-gates.sh`, which runs `scripts/check-domain-persistence-contract.mjs --selftest` and the gate against the shrink-only baseline; row tests `backend/src/common/domain-persistence-contract/US-14.1.contract-gate.spec.ts`, `FR-001.schema-contract.spec.ts`, `FR-006.namespace.spec.ts`, `FR-008.json-boundary.spec.ts` and `FR-014.scope-class.spec.ts`.

### INV-TENANCY-030 — A table created by a new migration MUST have non-bypassable RLS, a scoped access-path index and a restore path, and a history table MUST be append-only

**Applies to:** every table created by a migration in `supabase/migrations/` that is not in the pre-existing population recorded in `scripts/migration-review-baseline.json` (the migrations present at commit `68076acae8` before feature 14, listed as `{name, sha256}` pairs of file name and file-content sha256), reviewed by `scripts/check-migration-review.mjs`. No timestamp decides whether a migration is reviewed.

**Normative:** Each such table MUST enable row level security statically. A reviewed migration MUST NOT run any of these dynamically, that is inside a `DO` block or a top-level `EXECUTE`: `EXECUTE` (dynamic SQL), `CREATE TABLE`, `ALTER TABLE ... ENABLE|DISABLE|FORCE|NO FORCE ROW LEVEL SECURITY`, `CREATE|ALTER|DROP POLICY`, `GRANT`, `REVOKE`, `CREATE|ALTER|DROP ROLE`, `DROP TABLE`, `ALTER TABLE ... RENAME`, `CREATE|DROP TRIGGER`, `CREATE|REPLACE FUNCTION`, or a `SET ROLE` or `SECURITY DEFINER` change; comments and string literals of the body are not read, so DDL in a string passed to `EXECUTE` is caught by `EXECUTE`. A `DO` block whose body holds none of these (assertions, `RAISE`, `PERFORM`, `SELECT ... INTO`, `IF` around `ALTER TABLE ... ADD CONSTRAINT` or `ADD COLUMN`) is not dynamic DDL; the replay applies its `DROP COLUMN` always and its `ADD CONSTRAINT`/`ADD COLUMN` as unconditional only behind an `IF NOT EXISTS` catalogue guard. A dynamic block that needs a human decision MAY be accepted only through a `dynamicBlocks` entry `{kind: "REVIEWED_DYNAMIC_BLOCK", file, sha256, why, reviewer}` of the same registry whose file name AND sha256 of the file bytes both match, whose `why` states in at least 60 characters what the block creates, why it cannot be static and what the role or object may do, and only while `reviewedDynamicBlocks` in `scripts/migration-review-baseline.json` pins that list by count and sha256; any edit to the file reopens the finding, and an entry without its finding fails as stale. Each such table MUST have a USING policy and a WITH CHECK clause on every write policy, MUST have an index leading with its tenant (and, for school tables, organization) access path, MUST declare a restore or forward-recovery path, and MUST carry a valid scope class. A table declared `IDENTITY_CONTROL_PLANE` (feature 14 FR-014: authentication-ceremony and credential-binding state, backend service role only, no tenant route) carries a valid scope class only while, in the replayed schema, row level security is enabled, no policy admits a row to `anon`, `authenticated` or `public` (a policy whose every expression is the literal `false` admits none), no GRANT gives those roles, or a role granted to them, any privilege on the table, the platform default privileges of a new table count as granted until a static REVOKE removes them, and `scripts/migration-rls-control-plane-allowlist.json` lists the table with the same class. A history table (lifecycle transition, exit, membership end event, release label, or a financial, academic, provider, audit or issued-document history) MUST reject UPDATE and DELETE through BEFORE triggers whose function raises an exception, and TRUNCATE (which fires no row trigger) through an enabled BEFORE TRUNCATE statement trigger whose function raises (a history table whose specification declares state transitions MUST instead be guarded by BEFORE UPDATE and BEFORE DELETE triggers whose function raises an exception for every change except those declared transitions, with every other column immutable), or MUST record change through a superseding-version column. History is defined by the kinds listed in this clause, not by a table name. A table whose name matches one of the checker's history name patterns MAY be classified mutable STATE only through an entry `{table, class: "STATE", spec, why}` in the `entries` of the review registry `scripts/migration-review-registry.json` (formerly `scripts/migration-history-classification.json`) that cites the owning feature specification (`features/<file>` with a line or requirement id) and states in at least 40 characters what the table holds and what legitimately mutates it, and only while `historyClassification` in `scripts/migration-review-baseline.json` pins that registry by count and sha256. A malformed, unpinned or edited-but-not-re-pinned registry classifies nothing. A `-- history:` declaration can only add history, never remove it. A registry entry whose table is absent from the replay, matches no history pattern, is history by declaration, is created by a pre-existing migration, or is already append-only or superseding fails as stale. A table that its specification calls immutable, durable history or a receipt of record MUST NOT be registered. A migration is pre-existing only when its name AND its content both match a pinned pair; the pair list is pinned by count and by a sha256 over its sorted pairs, and MUST equal the top-level migration files of commit `68076acae8` minus feature 14's own migration, with the same blob contents: the gate verifies this whenever that commit is readable, fails closed when a non-shallow checkout cannot read it, and in a shallow checkout (the CI checkouts are depth 1) the count 264, the population digest and the history debt ceiling 43 are pinned as constants in `scripts/shrink-only-ratchet.test.mjs`, a `run_proof` of the required `gate-integrity` workflow. A new migration with any timestamp, including one dated before every existing migration, and a pre-existing migration under a new name MUST be reviewed; a pre-existing migration whose bytes change or that disappears MUST fail the pin. The debt of the pre-existing population may only be named, never grown; a missing or null `historyDebtCeiling` fails the gate. A `.sql` file directly under `supabase/migrations/` whose name is not `<14-digit timestamp>_<name>.sql` fails the gate instead of being skipped. A table created by `CREATE TABLE ... AS` or `CREATE TABLE ... OF <type>` is reviewed with an unknown column set (its tenant scope cannot be proven), and one created by `CREATE TABLE ... PARTITION OF <parent>` is reviewed with its parent's columns and keys. A reviewed migration MUST NOT leave any table, pre-existing ones included, less closed to a client role (`anon`, `authenticated`, `public` or a role granted to one of them), judged on the end state after the whole file: row level security left off, `NO FORCE ROW LEVEL SECURITY`, or a restrictive or deny-only policy dropped or altered while a client role keeps a table privilege and a permissive policy admitting rows with no equally strict restrictive replacement is `RLS_WEAKENED`; a drop replaced by a stricter policy, or made while no client role keeps any table privilege, is not. On a table that existed before the reviewed file, a client role gaining a table privilege, or a permissive policy admitting rows to a client role that holds a privilege where no permissive policy before the file admitted at least those rows for that role and command, is also `RLS_WEAKENED`, unless the same file declares the intended change with a comment line `-- exposure change: <table>: <why of at least 40 characters>; reviewer: <name>` (a declaration that accepts nothing fails as stale); a change that only narrows exposure (a revoke, a dropped, equal, restrictive, deny-only or narrower policy) is never a finding. Reviewed DDL is reviewed wherever it executes: the `CREATE TABLE`, `ALTER TABLE ... ENABLE|DISABLE|FORCE|NO FORCE ROW LEVEL SECURITY`, `CREATE|ALTER|DROP POLICY` and table `GRANT`/`REVOKE` statements in the body of a function, procedure or `DO` block of a reviewed migration are reviewed as if they were top-level in that file, and a function or procedure body that passes such DDL to `EXECUTE` is dynamic DDL.

**Falsified by:** a new table that the gate accepts without RLS, without a USING or WITH CHECK policy, without a scope access-path index, without a restore note, with an invalid scope class, declared `IDENTITY_CONTROL_PLANE` while RLS is off, a policy admits rows to `anon`, `authenticated` or `public`, a table privilege is granted to them or its allowlist entry is missing, created or protected by a `DO` block or `EXECUTE` that runs one of the statements listed above (including DDL in a string passed to `EXECUTE`) and not accepted by a matching, pinned `REVIEWED_DYNAMIC_BLOCK` entry; a reviewed dynamic block accepted after its file changed or under another file name, or (for history) with mutable rows; a history table with declared transitions whose guard lets an undeclared column change, or lets a declared column change outside its declared transitions; an append-only history table without an enabled, raising BEFORE TRUNCATE guard that the gate accepts; a later migration disabling RLS that the gate accepts, or a reviewed migration that leaves any table (pre-existing ones included) less closed to a client role after the whole file (including a new client grant or a wider permissive client policy on an earlier table without a matching exposure-change declaration, or such DDL wrapped in a function, procedure or `DO` body); a changed pre-existing population that the pin accepts (including a pull request that lists a new migration as a 265th pre-existing pair and re-pins the count and digest in the same file, or nulls `historyDebtCeiling`); a new or back-dated migration, or a pre-existing migration whose name or content changed, that is treated as pre-existing; a table matching a history name pattern that the gate accepts as state without a pinned registry entry citing its specification (including through an unpinned or edited registry, an uncited or short entry, or a `-- history:` declaration); reviewed migrations renamed below a timestamp cutoff and accepted as pre-existing (as happened when `58b8f8663d` renumbered 362 reviewed migrations below the former `reviewFrom` cutoff, which took them out of review and hid about 544 findings).

**Why:** Feature 14 (FR-007, FR-015) requires that tenant isolation and retained history survive roles that do not bypass RLS. A touch-updated_at trigger or a plain version column was being read as append-only.

**Enforced by:** gate `[73]` of `scripts/ci-local-gates.sh`, which runs `scripts/check-migration-review.mjs --selftest`, the gate itself, `scripts/fixtures/migration-review/FR-007.migration-review.test.mjs` and `scripts/fixtures/migration-review/FR-015.history-append-only.test.mjs` under test-count floors; the population-source binding (`verifyPopulationSource`, and the constants test in `scripts/shrink-only-ratchet.test.mjs` run by `.github/workflows/gate-integrity.yml`); the end-state cases in `rlsWeakenedSelftest` and the `disabled-later` / `weakened-*` fixtures; the STATE registry cases in `historyClassificationSelftest` and the `history-state-*` / `history-declared-none` fixtures of `scripts/fixtures/migration-review/`; and, for the guarded history tables, gate `[17]`, whose `scripts/run-migration-regression-gate.sh` `*.test.mjs` glob (and required-file list) executes the whole-chain PGlite proof supabase/migrations/tests/history_append_only_guards.test.mjs (`node --test`), and whose real-PostgreSQL runner (the r124 finance PostgreSQL regression script) builds a whole-chain PostgreSQL 17 database and runs the guarded-history proofs backend/src/academic-publication/grade-history-guard.postgres.integration.spec.ts, backend/src/academic/research-history-guard.postgres.integration.spec.ts, backend/src/finance/payout-history-guard.postgres.integration.spec.ts, backend/src/integrations/provider-callback-history-guard.postgres.integration.spec.ts, backend/src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts, backend/src/common/history-no-truncate-guard.postgres.integration.spec.ts and backend/src/sync/native-offline-receipt-history-guard.postgres.integration.spec.ts under `GUARDED_HISTORY_JEST_TEST_FLOOR` (the exact test count).

### INV-TENANCY-032 — A native custody audit row MUST sit in the table its tenant scope names: a verified tenant is tenant-bound (tenant_id NOT NULL), and a tenant-less row lives in a closed CONTROL_PLANE table without tenant_id

**Applies to:** `public.native_session_custody_events` and `public.native_session_custody_unscoped_events` (ADR-012 F18; `supabase/migrations/20261128171000_native_session_custody_events.sql`, `supabase/migrations/20261202120000_native_session_custody_tenant_scope.sql`), and the writers `backend/src/auth/native-custody-audit.helper.ts` and `backend/src/auth/native-custody-session-end.helper.ts`.

**Normative:** A custody row with a verified tenant MUST be written to `native_session_custody_events`, whose `tenant_id` is NOT NULL. A custody row without a verified tenant (a platform actor's event, or a refused capability presenter, which names no principal) MUST be written to `native_session_custody_unscoped_events`, a CONTROL_PLANE closed catalogue class with no `tenant_id`, no tenant route and no client grant. Both tables are append-only (UPDATE, DELETE and TRUNCATE refused) and service-role only. A writer MUST NOT place a tenant-less row in the tenant table, nor a tenant-bound row in the unscoped table. The migration that introduced the split moves each pre-existing tenant-less row to the unscoped table in one transaction, keeping its id, session, event, outcome, actor class and occurred_at; the tenant table's append-only guard is disabled for that one DELETE only and re-enabled before the tenant_id NOT NULL change. A pre-existing row that is neither a platform actor's event nor a refused presenter fails the migration, naming its count and ids, and nothing is moved or deleted. The closed class is recorded as NOT yet independently reviewed (`docs/architecture/proposals/NATIVE-CUSTODY-UNSCOPED-CONTRACT.md`); it stays a reported gate [72] finding until that review is recorded in `REVIEWED_CLOSED_CATALOGUE_CONTRACTS`.

**Falsified by:** a custody row with a verified tenant written to `native_session_custody_unscoped_events`, or a tenant-less row (a platform actor's event, or a refused capability presenter) accepted by `native_session_custody_events`; a `native_session_custody_events.tenant_id` that accepts NULL; a refused presenter row accepted by the tenant table; the unscoped table gaining a `tenant_id` column, a client grant or a policy that admits `anon` or `authenticated`; UPDATE, DELETE or TRUNCATE accepted on either table; an actor class, or the closed actor set, admitted in one table and refused in the other (`TENANT_ADMINISTRATOR` or `SERVER_POLICY` recording anything but an accepted device-session revoke in either table); a pre-existing tenant-less row dropped or changed by the move, or the append-only guard of the tenant table left disabled after it.

**Why:** feature 14 FR-014 forbids a nullable `tenant_id` on a tenant-scoped table and requires a table without `tenant_id` to be a declared closed catalogue class with an owner and an independently reviewed authorization contract. The earlier custody table declared `tenant_id` nullable for a platform actor and for a refused capability presenter, which gate [72] reports as NULLABLE_TENANT_ID. The tenant of a row cannot be recovered later from its session or user, because the identity-delete writer records the row in the same statement that deletes both (`20261129101000`).

**Enforced by:** gate `[17]` of `scripts/ci-local-gates.sh`, whose `scripts/run-migration-regression-gate.sh` runs the whole-chain PGlite proofs native_session_custody_tenant_scope.test.mjs, native_session_custody_tenant_move.test.mjs and native_session_custody_actor_classes.test.mjs under `supabase/migrations/tests/` (every actor-class, closed-set, append-only, RLS, policy and grant guarantee on both tables); the writer routing proof `backend/src/auth/native-custody-audit.helper.spec.ts` and the ADR-012 F18 suites (`adr012-f18`); gate `[73]` (restore note and scope declaration of `20261202120000`); and gates `[60]`, `[62]` and `[72]`, which report the unscoped table until its authorization contract is independently reviewed.

### INV-TENANCY-031 — A school-scoped portal read MUST receive the school from the canonical profile scope

**Applies to:** portal (`apps/portal/src/contexts/profile-request.ts` and every consumer of the signed-in profile).

**Normative:** The portal's signed-in profile MUST carry the school scope derived from the canonical `organization_id` that GET `/users/me/profile` returns. Where the response omits the legacy `school_id`, or carries a value that differs from `organization_id`, the profile's `school_id` MUST equal `organization_id`. A profile with no organisation MUST be passed through unchanged, never given an invented scope. The derivation happens once, at the profile read, not at individual call sites.

**Falsified by:** a signed-in staff member whose profile response has `organization_id` set but whose portal profile has `school_id` absent, null or different, so that a school-scoped query gated on it is never enabled.

**Why:** Measured on local staging 2026-11-19 (dev 81d94b430e): the profile response selects `PROFILE_APPLIED_SELECT`, which has `organization_id` and no `school_id`. 174 portal reads use `profile.school_id`, 35 of them as an `enabled:` gate. The admin's /students/roster-batch stayed on its loading skeleton because the academic-years query never ran. Backend writers (`guardian-import.helper.ts`, `users-create-school.helper.ts`) set only `organization_id`, and no trigger keeps the two columns in step, so the canonical column is the only safe source.

**Enforced by:** `apps/portal/src/tests/contexts/inv-tenancy-031-profile-school-scope.test.ts` (mutation-proved: with the derivation removed, the two scope cases fail).

### INV-TENANCY-033 — A staff-import route MUST act inside the caller's school, and a staff record MUST be written only for an active staff member of that school

**Applies to:** backend `MiscStaffImportController` (`imports/staff`: `departments`, `classes`, `imported-without-auth`, `check-email`, `check-employee-number`, `staff-record`, `assign-hod`), `backend/src/misc/misc-staff-import-read.service.ts`, `misc-staff-import-write.service.ts`, `misc-staff-assignment-write.helper.ts` and `misc-staff-import-scope.helper.ts`.

**Normative:** Every read, update and write of these routes MUST carry the tenant AND the school scope that RolesGuard derived from the caller's role rows (`req.organizationScope`, ADR-006) in the same database predicate; a caller with no school authority matches nothing and is never widened to the tenant. A record of another school (a department, class, profile or staff row) MUST answer exactly like an unknown one: 404 where the route 404s an unknown id, `null` where it returns `null`, never 403. `assign-hod` MUST resolve the department inside the school of the staff member being appointed, never by name across the tenant. `staff-record` MUST write only for a profile of the caller's school that holds an active staff membership there (an active, non-deleted staff row, or a staff role row); a learner, parent or guardian profile and a staff row that is terminated are refused.

**Falsified by:** a school-A administrator who appoints, replaces or ends the head of a school-B department; who creates or overwrites the HR row of a school-B profile or of a profile with no staff membership; or who reads the department or class names, the pending staff name, e-mail and phone, or the existence of an e-mail or staff number of another school through `imports/staff`; a tenant-2 principal who reaches any tenant-1 row through these routes.

**Why:** SEC-010 (attack confirmation 2026-12-03, AZ-004, AZ-005, AZ-007): the routes resolved only the tenant from the caller's profile and ignored the request's school scope, so any administrator, principal, registrar or director of studies of one school could rewrite another school's department heads and HR rows. The routes were refused only because the first-school release profile binds no `imports/staff` route; the full runtime was open. Backend Prisma bypasses RLS, so the predicate has to be in the query.

**Enforced by:** `backend/src/misc/misc-staff-import-cross-school.spec.ts` (two schools of one tenant and a second tenant against the real controller and services over a Prisma double that evaluates every `where`; mutation-proved by removing the school predicate from the departments read, the `assign-hod` department lookup and the `staff-record` profile lookup, each of which turns named cases red); `backend/src/misc/misc-staff-import-read.service.spec.ts` and `misc-staff-import-write.service.spec.ts` (the exact predicates). No gate is wired to this clause yet.

### INV-TENANCY-035 — A write to a tenant-scoped row that has no school column MUST derive the row's school from its authoritative relation and require the route-authorizing scope to cover it

**Applies to:** backend mutation paths whose target row carries `tenant_id` but no `organization_id` and whose school is reached through a related record (for example `security_audit_events` through its subject `user_id` → `profiles.organization_id`), starting with `backend/src/security/security-audit-resolution.helper.ts` behind `POST /security/audit-events/:eventId/resolve`.

**Normative:** Such a write MUST receive the route-authorizing organization scope from the controller and MUST derive the target's school from the authoritative related record inside the same tenant. A school-scoped caller MAY change the row only when its scope covers that school. A row whose school cannot be derived (no subject, subject outside the tenant, subject without a school) MUST be writable only under a tenant-wide authorizing row. An uncovered or underivable target MUST receive the same not-found as an unknown id and MUST NOT be changed. A missing scope MUST fail closed. A `{id, tenant_id}` predicate alone MUST NOT be the authorization of such a write.

**Falsified by:** a school-A administrator resolving (or otherwise mutating) a tenant-A row whose subject belongs to school B, and the row's `resolved`/`resolved_by` (or other written fields) changing, or the response differing from the unknown-id not-found.

**Why:** AZ-010 (authz plan F-5): the resolve route passed only the caller id, so the update matched `{id, tenant_id}` and a school-A admin could mark a school-B security event resolved and stamp `resolved_by`, while its sibling session and login-attempt routes already passed `scope(req)`. Prisma runs as service_role, so RLS cannot repair the missing predicate.

**Enforced by:** `backend/src/security/security-audit-resolve-scope.az-010.spec.ts` (controller → real service → fake Prisma applying the real `where`; mutation-proved on the school predicate and on the controller's scope forwarding).

### INV-TENANCY-039 — A write that resolves a caller-supplied school-owned target id MUST put the school scope in the lookup, so a foreign target answers like a missing one

**Applies to:** backend mutations that take the id of a school-owned record as the target of a link, assignment or membership write (household membership in `backend/src/misc/misc-household-students.service.ts`, and every write of the same shape).

**Normative:** The lookup that resolves the target MUST carry the tenant, the active-row predicate (`deleted_at: null`) and the caller's server-derived school scope (ADR-006 `organizationScope`) in the same database predicate. A target outside the caller's schools, a soft-deleted target and an absent target MUST produce the same refusal (HTTP 404 with the same body), and no row is written. A check that first reads the target tenant-wide and then answers `403` because its school is not covered MUST NOT be the refusal for the target id. A tenant-wide actor still resolves any active target in its own tenant.

**Falsified by:** a school-A finance principal posting a school-B learner id to `POST /finance/households/{h}/students` and receiving a status or body that differs from the answer for a non-existent learner id, or any link row being written for a foreign or withdrawn learner.

**Why:** C12 / AZ-036: the household link refused a school-B learner with `403 Finance authority is required for every household school` and a missing learner with `404 Student not found`, an existence oracle across schools. AZ-050 (withdrawn learner) was already refused by the active-row predicate and is pinned by the same spec; the learner's financial history stays readable by design.

**Enforced by:** `backend/src/misc/misc-household-students-cross-school.spec.ts` (fake Prisma applying the real `where`; mutation-proved: dropping the scope predicate fails the AZ-036 case, dropping `deleted_at: null` fails the AZ-050 case).

### INV-TENANCY-040 — A learner named by id in a sensitive-record write MUST be resolved inside the caller's school leaf

**Applies to:** every backend path that accepts a learner (student) id from the request body, query or path and then reads, creates or meters a sensitive learner record (conduct/discipline, medical, counseling), starting with `backend/src/disciplinary/conduct/conduct-intake.service.ts` and `conduct-throttle.ts` via `conduct-intake-scope.helper.ts`.

**Normative:** The learner row MUST be read with the tenant AND the school leaf of the caller's capability-authorizing role rows predicated in the same `where` (or the learner's school MUST be proved covered by those rows before any further read). A learner of another school of the same tenant MUST produce the same not-found answer as an unknown id, with no record written, no audit row written and no per-school budget consumed. A caller with no role row authorizing the capability MUST be refused 403 before the learner is read. Deriving the record's school from the learner row is NOT a scope check: it says which school the record belongs to, not that the caller may act there.

**Falsified by:** a caller holding the capability only in school A who names a school-B learner (same tenant) and gets a 2xx, a persisted record, an audit row, a school-B rate-limit increment, or an answer that differs from the unknown-id answer.

**Why:** AZ-037 (2026-12-04): `POST /disciplinary/allegations` read the learner by tenant only and stamped the allegation with the learner's school, so a school-A teacher could file a conduct allegation (and consume the intake budget) against any learner of a sibling school. RolesGuard proves only that SOME role row admits the route; Prisma runs as service_role and bypasses RLS.

**Enforced by:** `backend/src/disciplinary/conduct/AZ-037.intake-school-scope.spec.ts` (mutation-proved: with the school-leaf predicate removed from `findIntakeLearnerInActorSchool`, the foreign-school cases fail); regression guards for the already-scoped siblings: `backend/src/medical-records/AZ-037.medical-learner-school-scope.spec.ts`, `backend/src/disciplinary/AZ-037.disciplinary-learner-school-scope.spec.ts`.

### INV-TENANCY-041 — An administrative route that names another person MUST refuse an out-of-scope target with the same 404 as an unknown one, before any effect

**Applies to:** backend controllers whose path carries a target person id (`:userId`) and act on that person's sessions, credentials or security state (`backend/src/security/**`, `backend/src/auth/**`).

**Normative:** Before the handler runs, the target MUST be resolved with the caller's tenant AND the school scope of the rows (or grants) that authorized the route. A target in another tenant, in a school outside that scope, or not existing at all MUST receive one identical `404 User not found`; the route MUST NOT answer a different status or message for a same-tenant sibling-school person than for an unknown id, and MUST NOT perform a read or effect for that target. A service-level scope re-check is permitted as defence in depth but MUST NOT be the first refusal a caller can observe.

**Falsified by:** a school-A administrator calling such a route for a school-B person of the same tenant and receiving 403 (or any answer other than the 404 an unknown or tenant-2 id receives), or any session/credential row of that person being read or changed.

**Why:** AZ-041 / AUTH-056: `POST /security/sessions/:userId/revoke-all` (BP-SESSION-REVOKE-001) answered 403 "Your role is not scoped to that school" for a sibling-school person but 404 for an unknown or tenant-2 id, letting a school-scoped administrator enumerate which ids are people in other schools of the tenant. `SameTenantUserGuard` now runs after `SchoolCapabilityGuard` publishes the granted scope.

**Enforced by:** `backend/src/security/principal-session-revoke.az-041.spec.ts`, `backend/src/security/security-session-admin-scope.az-041.spec.ts`, `backend/src/security/same-tenant-user.guard.spec.ts` (mutation-proved: removing the guard from the controller, or the school predicate from the guard, fails them).


## INV-AUTHZ — who may do what

### INV-AUTHZ-001 — A role LEVEL is a ranking, never a capability

**Applies to:** backend, portal, flutter, edge

**Normative:**
`getRoleLevel(role) <= N` answers "is this person senior enough", which is not
the same question as "may this person read this record". Rank comparisons that
WIDEN access (`rank <= N`) are banned outside the invitation and impersonation
ceilings. Rank comparisons that NARROW access (`rank >= 80`, meaning "this is an
end user, therefore restrict") are permitted. A comparison may also select
presentation-only metadata when its result grants no capability or record
access. Every rank call site MUST be declared with a written reason.

**Falsified by:** an undeclared rank call site, or any `rank <= N` that controls access
outside the allowlisted ceilings.

**Why:** three edge functions gated a child's
academic record on the invitation ceiling, which admits bursar, finance,
exam_officer, professor, platform_admin and vendor. Fixed in three separate
rounds because each pass covered only the reported instances.

**Enforced by:**
`scripts/check-role-rank-gates.mjs` (gate `[37]`)

### INV-AUTHZ-002 — Every assignable role MUST be reachable

**Applies to:** backend, edge

**Normative:** For every role the product can assign, at least one backend
controller or equivalent direct Edge handler MUST grant its canonical
capability, and its core workflow MUST be reachable. A role that can be assigned
but is allowlisted nowhere gives the user a 403 on the very workflow the role
exists for. Canonical aliases MUST retain the same reachability at every direct
boundary that implements the capability.

**Falsified by:** a canonical assignable role appearing in no `@Roles(...)`, or
an Edge handler recognizing `bursar` while rejecting the canonical
`university_bursar` alias for the same finance workflow.

**Why:** `university_bursar` was inert across 29
controllers; `instructor` could not reach the TVET dashboard.

**Enforced by:** gate `[87]` —
`scripts/check-role-reachability.mjs` reads every controller decorator and
resolves its argument (literals, `UserRole`/`APP_ROLES` members, role constant
arrays, `getStaffRoles()`, and the capability-grant maps controllers spread
into `@Roles(...)`), so an assignable role admitted nowhere, or a decorator the
checker cannot read, fails. The same gate resolves every literal Edge role set
that is compared against a role string and requires the comparison to be over
the canonical role: the five Edge handlers that once compared the raw value
(sync-bank-account, connect-bank-account-oauth, generate-subscription-invoice,
handle-principal-transfer, store-integration-credentials) now normalise first,
so `scripts/role-reachability-baseline.json` is empty with its ceiling pinned at
0 and the next raw comparison fails immediately. The
controller contract and portal-workflow join remain exercised by
`backend/src/auth/assignable-role-reachability.spec.ts`, and the Edge reminder
finance aliases by
`supabase/functions/send-payment-reminder/role-gate_test.ts`; standalone WARDEN
student-picker reachability and organization scoping by
`backend/src/students/students.controller.spec.ts` and
`backend/src/students/students.service.spec.ts`.

### INV-AUTHZ-003 — A GRANT outranks an RLS policy

**Applies to:** supabase migrations

**Normative:** An RLS policy is only as
strong as the GRANT beneath it. `tenant_id = get_user_tenant_id()` is **not** a
role gate: with write granted to `authenticated`, any signed-in user can write
any table in their own tenant via PostgREST and bypass all backend RBAC. GRANTs
MUST be read before policies.

**Falsified by:** a table-level write grant to
`authenticated` whose only policy is a tenant predicate.

**Why:** a revocation
covered three tables and only for `anon`; the identical grant stayed open for
`authenticated` across ~178 tables.

**Enforced by:** gate `[88]` —
`scripts/check-grant-before-rls.mjs` replays the migration chain from empty in
filename order (CREATE/DROP TABLE, GRANT/REVOKE including `ON ALL TABLES IN
SCHEMA public` and `ALTER DEFAULT PRIVILEGES`, CREATE/DROP/ALTER POLICY, RLS
state) and judges the FINAL state: a table-level INSERT/UPDATE/DELETE grant to
`authenticated` (or to PUBLIC, which it inherits) fails when every policy that
applies to that command is a bare tenant predicate or unconditional, and a
write grant on a table without RLS fails outright. Dynamic SQL that could build
such a grant is refused rather than assumed harmless. Existing violations and
dynamic-grant exemptions live in `scripts/grant-before-rls-baseline.json`, whose
ceiling is pinned at 0 and may only shrink; replaying migrations is not
permission to apply them.

### INV-AUTHZ-004 — Offline choices MUST preserve the replay authorization tuple

**Applies to:** backend, portal, flutter

**Normative:** A client that offers or
queues an offline mutation MUST derive its choices from the same complete object
scope the replay endpoint enforces, including organization, class section,
subject, and distinct recipient where applicable. Missing or stale scope MUST
fail closed. Server-side filtering MUST NOT acknowledge a create after
materially narrowing the requested protected participants or objects.

**Falsified by:** offering every tenant class when timetable scope is unknown;
using a parent-class attendance marker to authorize grades for another section
or subject; or accepting a direct conversation after its only peer was removed
by tenant filtering.

**Why:** R123 found all three shapes in Flutter's
attendance, grade, and message flows. They turned an unavailable or stale
authorization decision into either a dead-lettered mutation or a materially
different server object.

**Enforced by:**
`apps/flutter/test/features/attendance/attendance_markable_classes_test.dart`,
`apps/flutter/test/features/grades/data/grade_class_scope_test.dart`,
`backend/src/teacher/teacher-grades.service.spec.ts`, and
`backend/src/messages/conversations-crud.service.spec.ts`.

### INV-AUTHZ-005 — A scoped mutation MUST have a representable destination

**Applies to:** backend, portal, flutter

**Normative:** When an actor may hold
the same mutation capability in more than one organization, the request contract
MUST carry an unambiguous, validated destination organization or bind the route
to an equivalent server-verified scope. The destination MUST be authorized by
the same role row that grants the capability. The server MUST fail closed when
it is absent, ambiguous, or outside that paired scope; tenant-wide authority
MUST NOT be substituted for an intended school-scoped mutation.

**Falsified by:** a multi-school administrator being unable to select either school for a
role grant, or a client-selected school being accepted without an authorizing
capability row for that school.

**Why:** R123 found two live role-grant surfaces
that rejected every legitimate multi-school grant because neither contract could
express the destination the authorization helper required.

**Enforced by:**
`backend/src/users/user-role-grant.helper.spec.ts`,
`backend/src/auth/role-context-scope.helper.spec.ts`, and
`backend/src/auth/roles-permissions.controller.spec.ts`.

### INV-AUTHZ-006 — Access-granting subscription state MUST have period evidence

**Applies to:** backend

**Normative:** A paid or delinquent subscription state
may grant product access only when the stored billing-period evidence proves
that the tenant is inside a paid period or a bounded platform grace window.
Missing, invalid, or non-finite period evidence MUST fail closed as
unverifiable; it MUST NOT turn a bounded exception into indefinite access.

**Falsified by:** `past_due` granting access when `current_period_end` is null,
invalid, or otherwise unable to establish the start of the grace interval.

**Why:** R123 found a production transition from a pending subscription with no
period into `past_due`; both the global guard and entitlement fallback treated
the missing date as unlimited dunning access.

**Enforced by:**
`backend/src/common/guards/subscription.guard.spec.ts` and
`backend/src/entitlements/entitlements-failclosed.helper.spec.ts`.

### INV-AUTHZ-007 — Equivalent record routes MUST share relationship authority

**Applies to:** backend, portal, flutter, edge

**Normative:** Every route over
the same protected record MUST apply the same canonical capability and
relationship policy. Department-, class-, parent-, or child-scoped authority
MUST remain bound to the target relationship on reads, writes, files, alternate
scoring paths, and workflow aliases; one route MUST NOT flatten that authority
into tenant-wide privilege. Conversely, a canonical relationship assignment that
grants the capability MUST be recognized by every equivalent reader and writer.

**Falsified by:** an HOD grading a submission outside their department through
the direct-score route when the rubric route rejects it; or a teacher assigned
through the canonical subject-assignment relation being denied by one report
route while an equivalent route admits them.

**Why:** R123 found parallel
academic and assignment routes over the same records using incompatible
relationship models, producing both cross-department writes and false denials of
legitimate teachers.

**Enforced by:**
`backend/src/assignments/assignment-grade-authz.spec.ts`,
`backend/src/assignments/assignment-hod-relationship-scope.spec.ts`,
`backend/src/enrollments/enrollment-write-teacher-relationship.spec.ts`,
`backend/src/enrollments/enrollment-write-section-teaching.spec.ts`, and the
academic relationship-policy behavioral suites.

### INV-AUTHZ-008 — Paid provider effects MUST reserve an authoritative plan grant

**Applies to:** backend

**Normative:** Before invoking a metered third-party
provider, the backend MUST prove that the caller's tenant has an access-granting
subscription whose authoritative plan explicitly enables that exact provider
action. An absent, false, expired, inactive, or unresolvable grant MUST fail
closed. A finite plan cap MUST be reserved atomically before the provider call;
concurrent callers MUST NOT consume the same final unit, and an indeterminate
provider outcome MUST retain its reservation because provider spend may already
have occurred. The administrative plan writer MUST persist declared grants in
the same authoritative plan source that enforcement reads.

**Falsified by:**
treating an empty plan feature map as AI-enabled; checking a cap and
incrementing it after the provider returns; or accepting feature grants in a
plan DTO while dropping them from `plan_catalog.features`.

**Why:** R123 found
all paid AI routes relying on tenant-local toggle defaults while ignoring the
assigned plan. A custom active plan with `{}` could consume Anthropic spend, and
no canonical plan cap was reserved before invocation.

**Enforced by:**
`backend/src/ai/ai-plan-entitlement-reservation.helper.spec.ts`,
`backend/src/ai/ai.service.spec.ts`, `backend/src/ai/ai.controller.spec.ts`, and
`backend/src/platform/platform-plan-catalog-write.helper.spec.ts`.

### INV-AUTHZ-009 — Direct business writers MUST enforce tenant entitlement state

**Applies to:** backend, edge

**Normative:** A direct authenticated business
writer that bypasses the canonical backend guard chain MUST prove, from the
authenticated principal's tenant, that the tenant subscription currently grants
access before any reservation, remote identity/provider effect, database
mutation, or delivery. Missing, expired, suspended, unverifiable, or
out-of-grace subscription state MUST fail closed; client-supplied tenant
identity MUST NOT participate in the decision.

**Falsified by:** a service-role
Edge function creating an Auth identity for an expired tenant because it
verified only the caller JWT or profile status.

**Why:** R124 found both bulk
account-provisioning Edge writers bypassing the global Nest subscription guard,
so a tenant whose application access was revoked could continue creating
identities and role-bearing domain records directly.

**Enforced by:**
`supabase/functions/_shared/provisioning-entitlement_test.ts` and
`supabase/functions/_shared/provisioning-principal-wiring_test.ts`.

### INV-AUTHZ-010 — Transition controls MUST match authoritative capabilities

**Applies to:** portal, flutter, backend

**Normative:** A surface MUST expose an authoritative workflow transition only
when the actor holds a role or relationship the canonical server route accepts
for that same transition. Different transitions over one record MUST keep their
distinct capability matrices; access to the screen or a later transition MUST
NOT imply authority for an earlier one.

**Falsified by:** showing Approve/Reject to a finance role when the controller
admits finance only for processing an already approved refund.

**Why:** R124 found finance officers offered refund decisions that every live
backend request categorically rejected with 403.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/payments/RefundsManager.test.tsx`.

### INV-AUTHZ-011 — Registered protected workflows MUST have capability owners

**Applies to:** portal

**Normative:** Every protected workflow registered in the production router
MUST be owned by at least one currently assignable canonical role or
relationship, and every assignable role MUST have a registered,
capability-owned core destination. Navigation offered to a role MUST resolve to
one of those owned destinations. A route MAY remain intentionally unavailable
only when it is not registered as a usable protected workflow.

**Falsified by:** a vendor with registered `/vendor` pages but an empty sidebar
and a home redirect to a forbidden platform route; student workflow routes
omitted from the student capability; or registered institution routes for which
`capabilityOwnersForRoute` returns no role.

**Why:** R124 found all three shapes, which left live screens unreachable even
though their components and routes existed.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/hooks/useRoleNavigation.test.ts`,
`apps/portal/src/tests/hooks/useCapabilities-coverage.test.ts`, and
`apps/portal/src/tests/routes/institution-route-ownership.test.ts`.

### INV-AUTHZ-012 — Consent identity MUST be canonical at the delivery boundary

**Applies to:** backend and edge communication delivery

**Normative:** A consent decision for a phone-addressed delivery MUST compare
the requested destination and stored profile identity in the same
country-aware canonical form. Formatting differences MUST NOT bypass a revoke
or channel opt-out, and a broad lookup match MUST NOT transfer one person's
decision to a different canonical destination. An incomplete or failed
identity lookup MUST keep the delivery retryable rather than infer permission.

**Falsified by:** storing `(0700) 000-001`, revoking that user's SMS consent,
and then dispatching to `+254700000001` because consent lookup used raw string
equality; or applying a broadly matched profile's revoke to another number.

**Why:** R124 found that phone normalization happened only after the consent
query, so equivalent stored and outbound representations could select
different identities and allow an opted-out delivery.

**Enforced by:** behavioral and mutation coverage in
`supabase/functions/_shared/consent-optout_test.ts`.

### INV-AUTHZ-013 — Audience-scoped learner mutations MUST prove active membership

**Applies to:** backend, portal, flutter

**Normative:** A learner mutation addressed to a class, course, offering,
section, or other rostered audience MUST prove the authenticated learner holds
an active membership in that exact audience before writing. A missing class key
MUST NOT be interpreted as institution-wide when another audience key is
present. Only a record with no roster-bearing audience at all may use an
explicitly institution-wide policy.

**Falsified by:** accepting an assignment submission from a learner who is not
enrolled in its `course_id` merely because the assignment has no `class_id`, or
checking an offering without resolving the course membership it represents.

**Why:** R123 found the LMS submission policy skipped every membership check for
classless assignments, including course- and offering-targeted work.

**Enforced by:** behavioral and mutation coverage in
`backend/src/lms/lms-submit-policy.helper.spec.ts` and
`backend/src/lms/lms-library-authorization-boundary.spec.ts`.

### INV-AUTHZ-014 — Equivalent communication sends MUST share canonical governance

**Applies to:** backend, portal, flutter, and edge communication delivery

**Normative:** Every route or internal entry point that persists or dispatches
the same protected communication channel MUST enforce its canonical
role/channel send matrix, approval requirement, finite daily reservation,
tenant policy, organization scope, and sender-recipient relationship at one
shared final pre-write boundary. Client-selected participant identifiers and
existing conversation membership establish delivery intent only; neither is
authorization to contact that recipient. An alias MUST preserve legitimate
relationship-backed delivery and the canonical unconfigured-policy behavior,
but MUST NOT bypass a configured denial or deliver outside the relationship.

**Falsified by:** denying a parent on `POST /communication/messages` while
allowing the same in-app send through `POST /conversations/:id/messages` or
`POST /messages`; or letting a parent create a conversation with an unrelated
teacher and treating membership in that newly created row as recipient
authorization.

**Why:** R123 found both conversation send aliases delegated directly to the
message insert after a tenant-only participant lookup. They bypassed the
communication matrix, approval and daily-limit governance, tenant messaging
toggles, and the parent-teacher relationship enforced by the canonical path.

**Enforced by:** behavioral and mutation coverage in
`backend/src/messages/conversation-send-policy.service.spec.ts`,
`backend/src/messages/messages-send.service.spec.ts`, and
`backend/src/messages/conversations-crud.service.spec.ts`. The generic email
relay's authoritative tenant/organization recipient resolution and its rejection
of client-authored addresses are covered by
`backend/src/communication/communications-email-relay.helper.spec.ts` and
`backend/src/communication/communications-recipients.service.spec.ts`.

### INV-AUTHZ-015 — Payer self-service MUST use payer-authorized routes end to end

**Applies to:** backend, portal, flutter

**Normative:** A parent or student payment workflow MUST call a route whose
declared roles admit that payer and whose final read or write proves the payer's
relationship to the target learner in the target organization. A staff-only
route MUST NOT be used as a hidden dependency of a payer-visible workflow, and
the client MUST distinguish denial or outage from genuine absence.

**Falsified by:** a parent fee page calling an ADMIN/FINANCE-only invoice or
receipt route, or converting every failed payer payment read into `null`.

**Why:** R123 found payer-visible fee and receipt controls wired to staff-only
routes; conforming parent sessions received 403 while the client rendered the
failure as if no record existed.

**Enforced by:** behavioral coverage in
`backend/src/finance/finance-student-fees.controller.spec.ts`,
`backend/src/finance/finance-payer-payments.controller.spec.ts`,
`backend/src/finance/finance-payer-payments.service.spec.ts`, and
`apps/portal/src/tests/lib/api/financial.test.ts`.

### INV-AUTHZ-016 — Platform actions MUST derive the target tenant from the resource

**Applies to:** backend and platform-admin clients

**Normative:** A platform-authorized action on a tenant-owned resource MUST
derive the target tenant from the platform-scoped resource lookup. It MUST NOT
reuse the platform actor's tenant, accept target tenant identity from the
client, or invoke a tenant-scoped helper with the actor's tenant. The action's
write, notification, document, and audit effects MUST all remain bound to the
derived target.

**Falsified by:** a platform operator resending a tenant invoice through a
helper that resolves the operator profile's tenant, or a platform client
supplying `tenantId` in the mutation body.

**Why:** R123 found platform invoice controls absent and the reusable tenant
helpers incapable of honestly operating on the selected tenant invoice.

**Enforced by:** behavioral coverage in
`backend/src/finance/finance-platform-invoice-actions.service.spec.ts`,
`backend/src/finance/finance-platform-invoices.service.spec.ts`,
`apps/portal/src/tests/lib/api/financial-billing.test.ts`, and
`apps/portal/src/tests/pages/platform/InvoiceManagement.test.tsx`.

### INV-AUTHZ-017 — Access-granting cache snapshots MUST revalidate durable revocation

**Applies to:** backend and edge authorization gates

**Normative:** A cached snapshot that can grant access to protected functionality
MUST NOT remain authoritative when the durable grant can be revoked outside the
cache's coherence boundary. Before allowing access, the gate MUST either re-read
the durable state or consume a versioned invalidation that is linearizable with
the revoking transition. Process-local memory, Redis TTL expiry, best-effort
deletion, and publish/subscribe invalidation alone are not sufficient authority.
A cached denial MAY be reused because it cannot widen access.

**Falsified by:** a stale cached `active`, `trial`, `past_due`, or `cancelled`
subscription allowing a tenant after the durable row is changed to `suspended`
by another serverless instance.

**Why:** R123 found the subscription guard trusting a process-local positive
snapshot for sixty seconds after a durable suspension, so one instance continued
to authorize paid product access after another instance revoked it.

**Enforced by:**
`backend/src/common/guards/subscription.guard.spec.ts` and the after-subscribe
principal, policy, JWT-expiry, and role-provenance mutation coverage in
`backend/src/events/events.gateway.spec.ts` and
`backend/src/events/events.service.spec.ts`.

### INV-AUTHZ-018 — Approval transitions MUST bind the designated reviewer and live window

**Applies to:** backend approval workflows

**Normative:** An approval decision MUST atomically bind the pending row to the
authenticated reviewer's designated identity when present, an effective role
that satisfies the stored reviewer-role requirement, the reviewer's authority
over the approval's organization, and an unexpired decision window. The
compare-and-set that installs the terminal verdict MUST include every mutable
eligibility field; an earlier read is not authorization for the later write.

**Falsified by:** a principal approving a row designated for an owner, a
non-designated user approving an identity-bound row, an expired row being
approved, or any of those checks occurring only before an `id + tenant +
pending` update.

**Why:** R123 found communication approvals persisting `reviewer_role`,
`reviewer_id`, and `expires_at` while the review transition ignored all three.

**Enforced by:**
`backend/src/communication/communication-approvals.service.spec.ts` and
`backend/src/communication/communication-approvals.controller.spec.ts`.

### INV-AUTHZ-019 — Independently enabled audience grants MUST route only to their named audiences

**Applies to:** backend, portal, Flutter, and communication delivery

**Normative:** When communication audiences are independently configurable,
each enabled grant MUST authorize delivery only to the audience it names. The
server MUST resolve recipients through the authoritative relationship and
organization for that audience. Enabling one audience MUST NOT deliver to a
different disabled audience, and an enabled audience MUST remain reachable when
the other audience has no recipients.

**Falsified by:** `parents_can_message_teachers=true` and
`parents_can_message_principal=false` routing a child-linked message only to
leadership, routing it to leadership anyway, or failing because no leadership
row exists instead of selecting the child's assigned teachers.

**Why:** R123 found the parent-to-teacher flag used only as an OR-ed route-enable
bit; the recipient query contained leadership roles and no teacher role.

**Enforced by:**
`backend/src/communication/communication-extended-messages.service.spec.ts` and
`backend/src/communication/communication-extended-messages.controller.spec.ts`.

### INV-AUTHZ-020 — Every paid communication alias MUST share the final entitlement and metering boundary

**Applies to:** backend and edge communication delivery

**Normative:** Every production path that can reach a paid communication provider
MUST enforce, at one shared final pre-provider boundary, the authoritative plan
entitlement for the exact channel, the caller's role/channel permission, the
actual audience class (`send` versus `broadcast`), the canonical throttle, and
an atomic usage reservation recorded by the authoritative meter. Recipient
attachments, draft aliases, queue workers, and generic dispatch helpers MUST NOT
bypass or weaken that boundary. A multi-recipient effect MUST be governed as a
broadcast and reserved by its actual recipient count.

**Falsified by:** a generic communication draft reaching SMS with only an active
subscription and `can_send`, while the canonical SMS route requires the
`sms_notifications` plan feature, `can_broadcast`, a tighter role allowlist,
throttling, and `sms_sent` metering.

**Why:** R123 found teachers and other generic senders able to attach many
recipients and invoke the paid SMS relay without the dedicated SMS controller's
entitlement, audience, rate, or usage controls.

**Enforced by:**
`backend/src/communication/communication-paid-dispatch-governance.helper.spec.ts`,
`backend/src/communication/communications-dispatch.helper.spec.ts`,
`backend/src/communication/communications-compose.service.spec.ts`,
`backend/src/communication/communications.controller.spec.ts`, and
`backend/src/communication/sms/sms.controller.spec.ts`.

### INV-AUTHZ-021 — Discovery and authorization MUST share one effective relationship

**Applies to:** backend relationship-backed discovery and authorization

**Normative:** When a relationship makes an object discoverable or actionable
for a principal, every equivalent detail, read, write, and replay path MUST
admit that same canonical effective relationship. Accepted relationship sources
MUST be centralized, tenant- and organization-paired, and constrained to their
current effective state. A path MUST NOT require an unrelated parallel row,
consult a stale historical assignment, or grant a broader role bypass than the
relationship's owning workflow permits.

**Falsified by:** a teacher discovering a class through a current timetable
assignment but being denied grade entry because no duplicate `class_subjects`
row exists, or a stale timetable row continuing to authorize a class after its
effective assignment has ended.

**Why:** R123 found teacher discovery, assessment reads, grade writes, and
parent-audience resolution using different assignment sources and role
shortcuts for the same teaching workflow.

**Enforced by:**
`backend/src/teacher/teacher.service.spec.ts`,
`backend/src/assessments/assessment-read.helper.spec.ts`,
`backend/src/assessments/assessment-read-null-class.spec.ts`,
`backend/src/assessments/assessment-read-timetable-scope.spec.ts`, and
`backend/src/grades/grades-assessment-reads.service.spec.ts`.

### INV-AUTHZ-022 — One request MUST use one immutable authorization snapshot

**Applies to:** backend guarded request paths

**Normative:** Once authentication and route authorization have paired an
effective subject, tenant, capability, and organization scope, every downstream
read and write in that request MUST consume that same server-derived snapshot.
A service MUST NOT re-resolve one mutable component (such as
`profiles.tenant_id`) while retaining roles or organization grants captured
earlier. A path that genuinely needs fresh authorization MUST re-read the whole
coupled snapshot and reject any mismatch before touching protected data.

**Falsified by:** a request passing `RolesGuard` with tenant-A ADMIN authority,
then re-reading a concurrently moved profile as tenant B and applying the stale
tenant-A role set to a tenant-B section, trip, course, or instructor assignment.

**Why:** R123 found guarded university, transport, and TVET services discarding
the request tenant and independently re-reading the caller profile after route
authorization, creating a mixed-snapshot race during membership reassignment.

**Enforced by:**
`backend/src/university/university-chair-sections.controller.spec.ts` and
`backend/src/university/university-courses-read.controller.spec.ts`, plus the
guard-snapshot and same-transaction teacher-assignment mutation cases in
`backend/src/attendance/attendance-write.controller.spec.ts` and
`backend/src/attendance/attendance-mark.service.spec.ts`.

### INV-AUTHZ-023 — Approval workflows MUST enforce their graph and separation of duties

**Applies to:** backend, portal, flutter, and edge approval workflows

**Normative:** An approval-controlled workflow MUST define an explicit allowed
transition graph and enforce it at every authoritative writer. A transition to
processing, completion, or another post-approval state MUST prove the required
approval evidence exists and was authored by an eligible actor distinct from
the requester wherever separation of duties is required. Client-hidden states,
later-state capability, or a free-form status DTO MUST NOT bypass an omitted
predecessor. The persisted transition MUST compare-and-set the source state and
mutable approval evidence.

**Falsified by:** a requester moving their own pending purchase requisition
directly to completed while `approved_by` and `approved_at` remain null.

**Why:** R123 found a procurement state guard that blocked only transitions out
of terminal rows, leaving every pre-approval shortcut open at the backend.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/finance-procurement.service.spec.ts`, and for assessment
approval workflows in `backend/src/assessments/assessment-status-graph.spec.ts`,
`backend/src/assessments/assessment-status-guard.spec.ts`,
`backend/src/assessments/assessment-status-atomicity.spec.ts`,
`backend/src/assessments/assessment-status-cas-null.spec.ts`,
`backend/src/assessments/assessment-delete-status.spec.ts` and
`backend/src/grades/grades.service.spec.ts` (generic status flip),
`backend/src/grades/grades-assessments-workflow.null-status.spec.ts` (NULL-status
source CAS on the grades-side flip).
`backend/src/grades/grades.service.spec.ts` (generic status flip), and
`backend/src/assessments/assessment-status-release-grade-stamp.spec.ts`
(release stamps grade release evidence in the same transaction).

### INV-AUTHZ-024 — A role-specific discovery route MUST expose only its required identity

**Applies to:** backend list and picker routes shared by roles with different
data needs

**Normative:** Adding a role to a shared discovery endpoint MUST select the
least representation that role's workflow requires. A narrow role MUST NOT
inherit relations or contact fields needed only by broader roles. The
role-specific projection and every root row MUST consume the organization scope
produced by the route-authorizing role rows. If one database projection serves
a combined scope authorized by both narrow and broader role rows, the whole
response MUST use the narrowest authorized projection unless rows are
partitioned and projected independently by the authority applicable to each
row.

**Falsified by:** admitting WARDEN to a generic student list and returning
guardian phone numbers, enrollment/class relations, or students outside the
warden's school when boarding only needs student identity; or letting
TEACHER@school-A widen the representation returned for students reached only
through WARDEN@school-B.

**Why:** The R124 takeover audit found the WARDEN boarding picker made reachable
by widening the generic student-list allowlist without narrowing its
finance/teaching-oriented projection.

**Enforced by:** `backend/src/students/students.controller.spec.ts` covers the
mixed-role request-wide clamp and broader-role-only preservation;
`backend/src/students/students.service.spec.ts` covers the identity projection
and organization-scoped rows.

### INV-AUTHZ-025 — Pre-service policy reads MUST preserve resource opacity

**Applies to:** backend guarded resource routes

**Normative:** A guard or policy resolver that reads a protected resource before
the owning service may branch on that resource only after applying the same
server-derived principal, tenant, organization, lifecycle, and ownership
predicate as the service operation. A missing, deleted, or unauthorized target
MUST remain indistinguishable at the guard boundary and defer to the service's
generic absence response; its hidden fields MUST NOT select a policy denial,
reserve quota, or otherwise produce target-specific behavior.

**Falsified by:** resolving a saved communication's channel by tenant and ID
alone, then returning an SMS-specific permission denial for another sender's
draft while a nonexistent ID reaches the service's generic 404.

**Why:** The R124 takeover audit found the saved-communication send guard
reading the hidden channel before the newly owner-scoped service. That made the
guard itself an existence-and-type oracle and could reserve daily quota for a
target the caller could not send.

**Enforced by:** behavioral and mutation coverage in
`backend/src/communication/comm-send-permission.guard.spec.ts`.

### INV-AUTHZ-026 — A compatibility read MUST NOT alias a broader policy catalogue

**Applies to:** backend operational, picker, and compatibility reads

**Normative:** An operational read shared with roles that cannot administer its
underlying policy MUST return only the representation needed by that caller's
workflow; it MUST NOT delegate to or serialize the tenant-wide administrative
catalogue. The caller-specific projection MUST derive its applicability from
server-attached route authorization context and fail closed when that context
is absent or malformed. It MUST exclude other roles and configuration-only
identity, tenancy, audit-time, and quota fields.

**Falsified by:** allowing a school-scoped teacher to call an audience-picker
alias that returns every tenant role's communication policy, including record
IDs, tenant IDs, timestamps, and daily limits.

**Why:** The R124 transition review found `/communication/allowed-recipients`
delegating directly to the same unfiltered service method as the tenant-wide
admin `/communication/permissions` route.

**Enforced by:** the exact response-key, unrelated-role, and missing-context
cases in
`backend/src/communication/communication-role-permissions.service.spec.ts` and
`backend/src/communication/communication-config.controller.spec.ts`.

### INV-AUTHZ-027 — Communication policy decisions MUST share canonical assigned identity

**Applies to:** backend communication-policy writes, operational projections,
guards, paid dispatch, and non-HTTP enforcement paths

**Normative:** Every role-guarded communication-policy path MUST use the exact
assigned role identities from the rows that authorized the operation.
Effective implied roles are route-authorization facts only: an
`authorizedRoles` value MAY validate its originating `authorizedRoleRows` row
but MUST NOT become a per-role policy identity. An attachment-consuming path
MUST fail closed on missing or inconsistent role-row, effective-role, or
organization-scope attachments. A non-HTTP or `@SkipRoles` enforcement path
MUST instead load the complete tenant-scoped assigned role rows and MUST NOT
synthesize implied policy identities. Writes, projections, and enforcement
MUST share one canonical equivalence rule for role and channel identity,
including aliases and legacy stored case or surrounding whitespace. Every
canonically equivalent row MUST participate in the multi-role, approval, quota,
and unconfigured-role decision. A write MUST atomically reconcile every
equivalent row present at its transaction linearization point, bind every
mutation to the tenant, and return a canonical tenant-bound representation.
This snapshot rule does not claim to exclude an independently deployed legacy
writer that inserts a different raw alias after that point.

**Falsified by:** projecting a stored ` sms ` row as `sms` while a send guard or
paid-dispatch transaction excludes it and treats the role as unconfigured;
updating only one of two equivalent legacy rows so a stale grant survives; or
letting an assigned `class_teacher` reach a teacher route through a route-only
implication and then evaluating the `teacher` policy in the generic guard or
projection while conversation enforcement evaluates `class_teacher`.

**Why:** Follow-up findings in the R124 transition review showed legacy
whitespace/case rows excluded from enforcement queries, duplicate equivalent
rows only partly reconciled by writes, and route-only implied roles used as
policy identities by the generic guard and projection while the conversation
path correctly retained assigned identities.

**Enforced by:** alias, multi-role, duplicate-equivalence, transaction, and
assigned-role mutation coverage in
`backend/src/communication/communication-role-permissions.service.spec.ts`,
`backend/src/communication/communication-config.controller.spec.ts`,
`backend/src/communication/comm-send-permission.guard.spec.ts`,
`backend/src/communication/communication-paid-dispatch-governance.helper.spec.ts`,
and `backend/src/messages/conversation-send-policy.service.spec.ts`.

### INV-AUTHZ-046 — Supporting reads MUST be additive admissions bound to one operation and its granted schools

**Applies to:** list-A operation input reference choices and read-back of that
operation's own effect under OWNER-GRANT-001.

**Normative:** A holder of a live grant for a list-A operation MAY read only the
reference choices required by that operation's input and the read-back of that
operation's own effect, within the schools of its live grants for that operation.
These supporting reads MUST be additive admissions bound to that operation's
capability and granted schools. They MUST NOT widen an existing route for other
callers or return data outside those schools. Existing label admissions MUST
retain their own scope. A role label alone MUST NOT create grant authority.
No other read is admitted by this rule; impersonated grant use MUST be refused.
Every supporting read MUST carry explicit tenant and school predicates and
bounded, deterministic reference lists (at most 100 per list) that report
truncation rather than silently dropping rows.

**Falsified by:** an unrelated read admitted by an operation grant; a sibling
school's data disclosed; an ungranted label admitting roster options; an
existing label caller's scope widened; a reference list silently truncated; or
impersonated grant use admitted.

**Why:** a grant-only school administrator (live grant, no user_roles row) could
start a roster batch or a withdrawal but not load the choices the operation
needs or read back its result, because those reads were label-gated (#678,
#687 review). Admitting the narrowest supporting read per operation completes
the journey without turning one capability into a general read authority.

**Enforced by:**
`backend/src/enrollments/learner-batch/learner-batch-options.INV-AUTHZ-046.spec.ts`,
`backend/src/enrollments/enrolment-exit-read.INV-AUTHZ-046.spec.ts`
and `backend/src/academic-publication/grade-draft-cohort.INV-AUTHZ-046.spec.ts`
(the BP-GRADE-DRAFT-001 roster and newest-version read: the draft write's own
school and live-assignment checks first, at most 100 learners with truncation
reported, impersonation refused), and
`backend/src/students/students-list-read.INV-AUTHZ-046.spec.ts` (the
BP-LEARNER-ONBOARD-BATCH-001 learner list read-back and the page's own
aggregate: the label path keeps exactly its own scope, a live grant of that one
operation admits only its granted schools under explicit tenant and school
predicates, at most 100 per page with the remainder reported, impersonation
refused), and
`backend/src/assessments/assessments-list-read.INV-AUTHZ-046.spec.ts` (the
assessment list the publication duties pick from: approve, publish, correct and
withdraw admit it, a live grant admits only the assessments of its own granted
schools under explicit tenant and school predicates, at most 100 with the
remainder reported, impersonation refused), and
`backend/src/grades/grades-assessment-detail-read.INV-AUTHZ-046.spec.ts` (the
publication review workspace's assessment detail read-back: the same four duties
admit it, a live grant admits only the detail of an assessment whose parent class
is in its own granted schools under explicit tenant and school predicates, the
label caller's own scope is unchanged, impersonation refused).

### INV-AUTHZ-047 — A release build MUST measure its own built artifact against the release allowlist

**Applies to:** the backend release build and the ADR-007 LB-06-F15 release
gate (`scripts/check-release-catalogue.mjs --release-build`).

**Normative:** The release build MUST derive the registered route set, the
non-HTTP executable registrations and the OpenAPI path set from the BUILT
backend artifact (the module graph `nest build` compiled), never from the
development inventory or a hand-written list. It MUST compare them with an
explicit release allowlist and fail on any extra, missing or duplicate route
or OpenAPI path. The allowlist MUST be supplied; a missing or empty allowlist
MUST fail closed, never default to the whole catalogue. The artifact entry,
which loads the module graph without reading environment files or secrets,
MUST NOT be imported by any application source, so it can never run inside
the serving process.

**Falsified by:** a controller registered by the application module but absent
from the built artifact; an allowlist difference (extra or missing route,
extra or missing OpenAPI path) that exits 0; a release-build run without an
allowlist that exits 0; or an application source that imports the release
artifact entry or builder.

**Why:** the LB-06-F15 observation existed (`emit-release-artifact-observation.mjs`)
but nothing produced the artifact it measures, so the "registered route set and
OpenAPI path set equal the allowlist" rule could only be checked on fixtures.
Measuring the inventory instead of the built artifact would certify a build that
registers routes the inventory does not list.

**Enforced by:** `scripts/adr007-release-build.test.mjs` (the built artifact is
measured, so route drift fails the build),
`scripts/release-artifact-build.test.mjs` (built-entry
controller contract, ROUTE:MISSING / ROUTE:EXTRA, missing allowlist), gate `[6]`;
`backend/src/release-artifact/release-artifact-graph.spec.ts` and
`backend/src/release-artifact/release-artifact.builder.spec.ts` (module-graph
and OpenAPI document pinned against `backend/openapi.json`); and
`backend/src/release-artifact/release-artifact-isolation.spec.ts` (no
application source imports the entry or builder).

### INV-AUTHZ-048 — A role refusal MUST carry the registered capability-refusal code, never an unregistered fallback

**Applies to:** backend, portal

**Normative:** When `RolesGuard` refuses an authenticated caller (no role
assigned, or no role in the route's allowed set), the response MUST be HTTP 403
with the registered error code `OPERATION.NOT_PERMITTED`, built at one
construction site in the guard. It MUST NOT fall back to an unregistered code
such as `FORBIDDEN`. No feature specification names a separate code for a role
refusal, and none is introduced: a role refusal and a capability refusal answer
the same registered code, so a caller cannot learn from the code which
authorization layer refused it. The refusal body MUST NOT name the roles a route
requires or the roles the caller holds. Changing the code MUST NOT change any
allow or deny outcome of the guard. A client that classifies a 403 by code MUST
treat `OPERATION.NOT_PERMITTED` as a denial; a client that knows only the
former `FORBIDDEN` literal MUST still reach its denied state from the 403
status.

**Falsified by:** a `RolesGuard` refusal whose code is unregistered or differs
from the capability-refusal code; a refusal body listing required or held
roles; a guard decision that differs before and after the code change for any
combination of route metadata and caller roles; a portal error classifier that
renders a generic failure for a 403 carrying `OPERATION.NOT_PERMITTED`.

**Why:** An independent verifier reproduced on 2026-11-27 that every
role-gated route answered a bare 403 whose code fell back to the unregistered
`FORBIDDEN`, while the error contract (feature 25) requires every code a
client can receive to be registered. A second code for role refusals would
also tell a caller which authorization layer refused it.

**Enforced by:** `backend/src/auth/roles-guard-registered-code.spec.ts` (the
decision table over allowed and refused callers, and the registered-code
assertions, run by the full backend jest suite) and
`apps/portal/src/tests/lib/errors/rolesguard-registered-code.test.ts` (every
portal classifier that branched on the former literal maps the registered code
to the same denied state).

**Finance extension (feature 25 FR-002/FR-004, BP-ERROR-CONTRACT-001;
BP-BLUEPRINT-0389-AC-001):** Locally constructed `ForbiddenException` responses
in `finance`, `finance-*`, `financial` and the root finance controller MUST
carry a code registered for HTTP 403, never the unregistered `FORBIDDEN`
fallback. Generic refusals use `OPERATION.NOT_PERMITTED`; the existing
`FEATURE_NOT_ENTITLED` wire code remains a registered compatibility alias.
Adding the code MUST preserve status, message and allow/deny decisions and
MUST NOT add record details. The statement-student scope helper MUST also
wrap shared-helper 403s from both school inference and access checks with the
registered finance refusal instead of rethrowing an uncoded exception, while
preserving inference's non-403 failures. This does not claim that every exception
originating in an untouched shared module is registered.

**Finance enforcement:**
`backend/src/finance/finance-forbidden-code.contract.spec.ts` scans the real
non-test module sources and checks registry status, the helper response and
the serialized filter envelope. Runtime gateway and statement-scope cases
prove denial before effects. These are local diagnostic proofs, not the
canonical feature-25 cross-client acceptance receipt.

### INV-AUTHZ-045 — A staging boot policy MUST be environment-bound and refused by every release-restricted runtime

**Applies to:** local development/test staging identity admission, boot policies,
signed profile manifests and backend startup/readiness.

**Normative:** A local staging boot policy MUST be pinned by the SHA-256 of its
exact bytes and MUST bind Ed25519 verification keys and one explicit environment
identity. A manifest MUST verify over canonical sorted-key JSON and bind the
same environment as both policy and RELEASE_ENVIRONMENT_ID. Only known identity
requirements, and the closed register-backed list-A finance rows, explicitly
admitted by that manifest may receive signed cell overrides. The admissible
finance set MUST be derived from the approved FIRST_SCHOOL_PORTAL_V1 list A
operation set intersected with the feature-18 and feature-19 applicability
registers; it MUST NOT be caller-chosen, and a row outside that intersection
MUST be dropped before any guard sees it. This staging-only extension is not a
weaker path through the production policy. Pending cells MUST still refuse
admission without an override. Every release-restricted runtime MUST refuse a
staging boot policy.
Resolution MUST occur once at startup through RELEASE_ADMISSION_SET, not inside
the identity gate. Missing configuration MUST retain the frozen empty default;
partial, malformed, untrusted, tampered or wrong-environment configuration MUST
abort startup without exposing file contents or key material. Any staging
file/hash variable in a runtime restricted by isReleaseRestrictedRuntime MUST
abort startup. No staging authority constitutes production trust or approval.
Generated signing material MUST remain outside the git tree with restrictive
permissions, including when paths traverse symlinks.
A staging manifest MAY also name school capabilities for the feature-41
navigation projection only (amendment 2026-11-23). That set MUST be the closed
first-school school-role catalogue intersected with the signed request, MUST
admit no operation (the backend guards stay the only authority), MUST publish on
the portal surface only, and MUST yield to an installed production boot source;
with no signed projection the projection stays Unsigned/DenyAll.
A resolved staging admission set MAY also carry the closed staging identity
grant map (amendment 2026-11-24, P3 matrix Q-09, delegated decision): the school
administrator (`admin`) holds `relationship.guardian.write`,
`relationship.payer.write` and `relationship.read`, and nothing else. It MUST
be a fixed constant (never manifest- or caller-chosen), MUST be absent from the
frozen empty default and from every release-restricted runtime, MUST NOT widen
the production `IDENTITY_CAPABILITY_GRANTS` map, and still requires the
relationship purpose to be admitted by the same manifest.

**Falsified by:** a staging policy or manifest admitted with a changed byte,
an unpinned digest, an unknown key id, an expired `not_after`, or an environment
other than RELEASE_ENVIRONMENT_ID; a cell override applied to a requirement the
manifest does not admit; a finance row admitted by a staging manifest that is
not in the derived list A / applicability-register intersection, or a
caller-chosen finance id; an admission set that can be widened after startup; or
a release-restricted runtime that becomes ready while any staging release
variable is set; a staging projection that contains an id outside the school-role
catalogue, publishes on a non-portal surface, projects a capability the caller
holds no live school grant for, or is selected while a production boot source
is installed; a staging identity grant reachable without a resolved staging
admission set, granting a purpose or role outside the fixed map, or present in
the production grant map.

**Why:** local staging needs signed admission to exercise the staff journeys
before ADR-007 is accepted. Without a fence, a staging root would become a
silent production trust path, the shortcut ADR-005 and ADR-007 forbid.

**Enforced by:**
`backend/src/release-authority/staging-boot-policy.loader.spec.ts`,
`backend/src/release-authority/release-admission-set.provider.spec.ts`,
`backend/src/finance-collection/applicability/finance-collection-release-admission.spec.ts`,
`backend/src/finance-adjustments/rows/FR-005.profile-admission.spec.ts`,
`backend/src/ux-journeys/staging-release-catalogue.adapter.spec.ts` (the 2a navigation projection), and
`backend/src/identity/learner-relationships-staging-grants.spec.ts` (the Q-09 staging identity grants), and
`deploy/selfhost/tests/staging-release-root.test.mjs`.

### INV-AUTHZ-028 — Release admission MUST fail closed until total operation authority is proven

**Applies to:** product/release claims, every executable operation type, release
profiles, artifact/catalogue manifests, runtime operation gates and production
activation

**Normative:** No operation or profile may be represented as production-active
until an exact-byte accepted ADR-007, an independently anchored boot policy, a
complete content-addressed operation/effect graph, deterministic selector,
durable cross-instance fence, signed artifact/profile manifests and the full
transport/worker/provider enforcement envelope have independent evidence for
the exact artifact and environment. Until that runtime envelope exists, the
Product Specification MUST say that no profile is approved, ADR-007 MUST remain
`Proposed`, every Gate 2 preflight item MUST remain unclaimed, and authoritative
documentation MUST call runtime-envelope evidence `OPEN`. This present
fail-closed release gate is mechanically enforceable; it is not evidence that
the future runtime envelope has been implemented.

The temporary no-profile boundary MUST cover every independently served
artifact at its outermost executable ingress. In particular, a hosted Supabase
Edge Function — including health, authentication ceremonies, scheduled
functions and provider callbacks — MUST return `503` before CORS, authentication,
body parsing, database access or provider work. The only source-level exception
is local development/test when the platform-provisioned `SUPABASE_URL` parses to
a literal loopback HTTP(S) authority. Absence, malformed input, a hosted URL or
an unreadable environment fails closed; no separate environment flag may enable
hosted execution.

The same boundary MUST close Supabase's independent data planes, not only NestJS
and Edge handlers. `anon`, `authenticated`, `PUBLIC`, and every role they inherit
MUST have no effective table, column, sequence, routine, or schema authority on
application-owned `public` or `app_private` objects; browser-applicable RLS
policies MUST not remain in `public`, `app_private`, `storage`, or `realtime` as a
latent allow path; and the `supabase_realtime` publication MUST contain no
relation. No anonymous catalogue or direct message/notification read is a
no-profile exception. Supabase's provider-owned schema ACLs are not application
authority and hosted `postgres` cannot necessarily revoke them: required
Storage ACL substrate MAY remain only while `storage.buckets` and
`storage.objects` retain RLS, no browser-applicable Storage policy exists, and
every application bucket is private; required GraphQL/Realtime substrate MAY
remain only while the Data API and Realtime service are disabled. Those hosted
settings require provider receipts and are not proved by SQL.

Supabase Auth MAY remain reachable only as the identity plane for the Auth-only
client contract—session establishment, refresh, recovery and sign-out do not
confer business-data authority. New hosted account creation and anonymous
sign-in MUST remain disabled until an approved profile names and proves those
ceremonies. An invitation/OTP path MUST NOT create a new account or perform a
business effect around that boundary; existing-user Auth ceremonies may remain
available. The backend `service_role` and a backend-issued exact, short-lived
Storage byte capability are not browser data-plane grants.

A feature-level release-control path (feature 39 `release_control_state`,
`release_profile_manifests`, `release_admission_receipts`) is subordinate to the
ADR-007 authority and MUST NOT expand it: its activation and rollback MUST refuse
to commit, and record a DENIED receipt, while the ADR-007 production-admission term
is not accepted, independently of its own boot-policy, key, quorum and precondition
checks; its request-time reads may only deny (emergency disable, catalogue
admission) and never substitute for the ADR-007 `ReleaseAdmissionGuard` decision.

An owner signature cannot replace technical evidence, and technical tests
cannot approve a production profile. Code convergence may truthfully end as
`FIXED_NOT_LIVE` while an owner decision is pending, but `RELEASE-READY`,
`PRODUCTION-COMPLETE` and `ENABLED` require both independent engineering
evidence and the applicable owner receipts.

**Falsified by:** an approved/enabled profile while ADR-007 is proposed; a
checked template row with no exact evidence; a production-ready claim based on
the ADR, catalogue or signature alone; a route/job/callback/provider effect
outside the total graph or fence; or calling the current fail-closed document
check proof that runtime operation authority exists. It is also falsified by an
Edge entrypoint importing a raw server, a hosted or missing `SUPABASE_URL`
reaching its delegate, a denied request receiving handler-owned CORS headers, or
a deployed Edge artifact that predates the checked-in containment boundary. A
public bucket; application-object authority for a browser role; a
browser-applicable policy; a published Realtime relation; a successful general
Storage operation; an enabled Data API or Realtime service; enabled hosted
account creation/anonymous sign-in; or an invitation/OTP path that creates an
account or business effect while no profile is approved also falsifies it. A
provider-owned Storage/Realtime/GraphQL ACL alone does not falsify the clause
when it is required substrate and every corresponding RLS, policy, publication
and hosted-service condition above is independently proved.

**Why:** The architecture and preflight documents required total signed
operation authority while the normative invariant catalogue contained no such
clause and the runtime machinery did not exist. That let a future sweep either
ignore the release blocker or mislabel prose as implementation evidence. The
first Nest-only containment repair did exactly that for independently deployed
Supabase functions: health, report, delivery and payment-webhook handlers could
still execute without ever entering the NestJS guard. The provider-plane sweep
then found the live April blanket PostgREST grant let a JWT holder self-assign a
profile tenant and write tenant tables, while direct Realtime and public Storage
could remain independently reachable even when both HTTP handler families were
contained.

**Enforced by:** `scripts/adr007-contract.test.mjs` (the ADR-007 text, the owner
release policy and the receipt draft agree on the control-plane operations);
first-global-guard registration, environment/adversarial,
exact two-method probe allowlist, and release-down detailed-readiness mutation
coverage in `backend/src/app.module.spec.ts`,
`backend/src/common/guards/release-admission.guard.spec.ts`,
`backend/src/release-control/release-control-adr007-subordination.spec.ts` (feature 39
forced fully open still cannot activate or admit traffic without ADR-007 admission), and
`backend/src/common/health.controller.spec.ts`; non-HTTP production-startup
provider mutation containment in `backend/src/search/search.service.spec.ts`;
outermost hosted-Edge denial and zero-delegate behavior in
`supabase/functions/_shared/release-contained-serve_test.ts`; exhaustive parsed
inventory of every `supabase/functions/*/index.ts` server binding, including
raw/missing/duplicate/shadowed-binding hostile mutations, in
`scripts/check-release-authority-readiness.mjs`;
the fail-closed source/document check (including hostile mutations) in
`scripts/check-release-authority-readiness.mjs`, and lifecycle enforcement in
`scripts/check-masterpiece-lifecycle.mjs` (gate `[41]`); effective provider ACL,
application ACL, Storage RLS/policy, publication, private-bucket preflight,
Auth-preservation and hostile tenant/role-escalation mutation coverage in the
mandatory suite collected by `scripts/run-migration-regression-gate.sh` through
gate `[17]`.

**Limits:** Data API, Realtime, Auth-signup, live-bucket and deployed-artifact
conditions remain exact provider receipts in `docs/OWNER_ACTIONS.md`; the SQL
suite deliberately does not manufacture those receipts.

Runtime-envelope implementation evidence remains explicitly `OPEN`. Checked-in
containment is source evidence only: `docs/OWNER_ACTIONS.md` remains authoritative for the
stale deployed Edge artifacts, so this repair is `FIXED_NOT_LIVE` until exact
deployment and orphan-removal receipts exist. It makes no claim that catalogue/
profile activation has been implemented.

---

### INV-AUTHZ-037 — Approving an attendance register MUST be a school-leadership act

**Applies to:** `PATCH /attendance/records/:id`, the offline sync push of
`attendance_records` (create and update), and every write that can set an
attendance register's status to `approved`.

**Normative:** Only a caller holding an approver role (`admin`, `school_admin`,
`principal`) MAY write status `approved` into an attendance register, on every
path. The approver role MUST be held in the school that owns the register's class,
or on a tenant-wide role row; an approver role held only in another school never
counts. The approver roles MUST be a subset of the attendance write roles, so every
approver can reach the write routes. A register MUST NOT be created as `approved` by any
role. In a single sync push that approves a register, its entries MUST be
written before the status flips, in the same transaction, and an entry push
into a register that is already approved MUST be refused as a conflict. Write
roles MAY still create and edit draft or submitted registers.

**Falsified by:** a teacher, class teacher or HOD setting `approved` through
PATCH or a sync push; a new register created as `approved`; or an approving
push whose entries land after the register is already approved.

**Why:** an approved register is the official record and is immutable (PR #361
C5, C16 and F1). Without this gate any write-role holder could approve and lock
their own register with no amendment flow. The approver set is a CTO default
(2026-11-06) that the owner may change.

**Enforced by:** `backend/src/attendance/attendance-approval-authz.spec.ts`,
`backend/src/sync/sync-attendance-approval.spec.ts`.

### INV-AUTHZ-038 — Approving an attendance register MUST leave an audit row

**Applies to:** backend

**Normative:** Every write that sets an attendance register's status to
`approved` MUST write an audit row for that register, attributed to the
approving actor, in the same transaction as the status change. A failed audit
insert MUST fail the approval (INV-SEC-010); the audit write MUST NOT be
fire-and-forget or error-swallowing, because an approved register is the
official record.

**Falsified by:** an approving PATCH that returns success with no `audit_logs`
row for the register, that issues the audit write without awaiting it, or that
commits the approval when the audit insert fails.

**Why:** an approved register is immutable official record; without a durable
audit row its approval cannot be attributed or reviewed.

**Enforced by:** `backend/src/attendance/attendance-register-update.spec.ts`.

### INV-AUTHZ-039 — A redeemed invitation MUST carry only authority its inviter still holds

**Applies to:** backend

**Normative:** Accepting an invitation MUST re-run the issue-time role ceiling
against the inviter's CURRENT role rows, scoped to the school the grant lands
in. A grant the inviter no longer holds MUST be refused, and the refusal MUST
roll back the invitation claim so the invitation stays unconsumed. Authority is
judged at redemption, not at issue.

**Falsified by:** an owner invitation redeemed after its inviter was demoted to
principal or removed, where the acceptance writes a `user_roles` row for the
granted role or marks the invitation accepted.

**Why:** an invitation is a bearer credential that can sit for up to 72 hours.
If the inviter loses authority meanwhile, redeeming it would grant the
authority the inviter no longer has, which is a privilege escalation (onboarding
finding onboarding-7).

**Enforced by:** `backend/src/onboarding/onboarding-invitation-inviter-ceiling.spec.ts`
and `backend/src/onboarding/onboarding-invitation-acceptance.service.spec.ts`.

### INV-AUTHZ-040 — The release-authority boot policy MUST verify against an independently installed anchor and bind the exact eight-component TCB

**Applies to:** `backend/src/release-authority/boot-policy-verifier.helper.ts`, the
types `RELEASE_AUTHORITY_TCB` and `RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS` in
`backend/src/release-authority/release-authority.types.ts`, and every caller that
treats a boot policy as trusted (today `ReleaseAuthorityGate`) — ADR-007 section 2,
RELEASE-AUTH-AC-002 and RELEASE-AUTH-AC-005.

**Normative:** A boot policy MUST be trusted only when the sha256 of its exact
bytes equals an anchor digest installed through the owner-controlled protected
path; neither manifest may supply or replace the anchor. The policy MUST be a
closed shape (an unknown or missing field refuses it) and MUST bind the observed
verifier digest, both compiled manifest-schema digests, this deployment target
(host-neutral: a Vercel project/environment or a self-hosted instance/environment
per ADR-009), Ed25519 public verification keys only (private key material or any
other algorithm refuses the policy), a satisfiable non-recovery quorum per
admission action, a clock-skew bound the observed clock meets, the exact ordered
eight TCB components of ADR-007 section 2 with content addresses equal to the
observed components, and a control-plane operation list exactly equal to the
compiled closed list, each present in the deployed catalogue. Policy bytes with a
duplicated JSON key MUST be refused. One public key MUST NOT appear under two key
ids, and every quorum threshold MUST be exactly 1 (OWNER-RELEASE-001 item 1: one
human signer, never presented as a quorum); the `APPROVE_WIDENING` action MUST
name the `OWNER_APPROVER` role. A missing policy,
anchor or observation, and every defect, MUST fail closed; no environment
variable may supply a policy.

**Falsified by:** a policy accepted after its bytes changed without a new anchor;
a policy accepted for a target, verifier or schema the running artifact does not
observe; a removed, corrupted, added or reordered TCB component, an unreadable
or out-of-bound clock, a private key in the key list, an unsatisfiable or
recovery-role quorum, or an extra control-plane operation that still verifies; a
duplicated JSON key, a duplicated public key or a threshold above 1 that verifies.

**Why:** a manifest that can name its own verifier, keys or trust root proves
nothing (ADR-007 section 2); the boot root terminates recursive trust only if it
is anchored outside both manifests and pins a small fixed TCB.

**Enforced by:** `backend/src/release-authority/release-auth-ac-002-005.boot-policy.spec.ts`
(every finding, each of the eight components removed and corrupted, clock denial,
rollback and boundary skew, and the `RA-REV-F6-*`/`RA-REV-LOW-dupjson` cases;
mutation proofs: dropping the anchor comparison, the component-digest comparison,
the exact control-plane comparison, the key-material check, the threshold cap or
the duplicate-key check each fail it).

### INV-AUTHZ-041 — A release manifest MUST be admitted only by boot-policy keys and MUST yield an immutable receipt without activating anything

**Applies to:** `backend/src/release-authority/manifest-admission.helper.ts`
(artifact and profile manifest schemas, admission and receipts) — ADR-007
sections 3, 4 and 5.

**Normative:** Artifact and profile manifests MUST be closed-shape signed
envelopes whose signatures are Ed25519 over a schema-separated canonical body
and are checked ONLY against non-revoked boot-policy keys holding the action's
role; distinct valid signer identities (distinct public keys, not key ids) MUST
meet the policy threshold, and envelope bytes with a duplicated JSON key MUST be
refused before any signature check. An artifact manifest
MUST bind this target, the deployed catalogue digest, a provenance digest and a
non-empty set of digest-addressed members with unique kinds (a mutable tag
refuses it). A profile manifest MUST reference an admitted artifact manifest and
this target, carry a valid unexpired effective window, a sequence strictly above
and a predecessor equal to the target's prior admitted profile (none for the
first), enable a non-empty duplicate-free set of catalogued operations that
contains no control-plane operation, declare a dependency closure inside that set,
and declare byte bounds only for operations it enables. Admission MUST read the
admitted artifact set and the prior profile (predecessor and sequence floor) from
durable state in the admitting transaction, never from the caller, and MUST
write the manifest together with its `ADMIT_ARTIFACT`/`ADMIT` audit row (the
database refuses an unaudited manifest). Any defect MUST refuse admission with typed findings. Success MUST
produce a frozen, content-addressed receipt binding manifest digest, policy
digest, signer key ids, the list of checks that admission actually ran (and no
other) and, for a profile, artifact digest and sequence; an
admitted profile begins runtime life `DISABLED` (INV-AUTHZ-042).

**Falsified by:** an admitted manifest signed by an unknown, revoked, wrong-role
or duplicate key, or below quorum; one that declares its own key or any unknown
field; a tampered body that still admits; a profile with an uncatalogued,
duplicate or control-plane operation, an open dependency, an unadmitted artifact,
a wrong target, an invalid or expired window, or a non-monotonic sequence; a
receipt that can be mutated after issue; one key counted twice; a receipt listing
a check that did not run; a duplicated-key envelope that admits; an admission
whose predecessor or artifact set came from the caller; a manifest row committed
without its admission audit row.

**Why:** admission is evidence production, not activation (ADR-007 section 5);
it must be impossible for a manifest to expand the authority of the layer above.

**Enforced by:** `backend/src/release-authority/release-auth-manifest-admission.spec.ts`
(mutation proofs: removing the quorum threshold, the dependency-closure check, the
identity de-duplication or the duplicate-key check each fail it),
`backend/src/release-authority/release-auth-rev-f5-f9.admission-store.spec.ts`
and the `RA-REV-F9-DB` cases of gate `[17]`.

### INV-AUTHZ-042 — Release-authority state MUST move only along ADR-007 edges, by CAS, with its audit row and a +1 fence in one transaction

**Applies to:** `supabase/migrations/20261118140000_release_authority_control_plane.sql`
(tables `release_authority_manifests`, `release_authority_audit`,
`release_authority_fences`, `release_authority_activations`,
`release_authority_cohort_assignments`), the matching Prisma models, and
`backend/src/release-authority/release-authority-store.service.ts` — ADR-007
sections 5 and 7, RELEASE-AUTH-AC-003.

**Normative:** An admitted profile's activation MUST be inserted `DISABLED` with
its `ADMIT` audit row. Every later change MUST be an edge of
`RELEASE_ACTIVATION_EDGES` (the SQL edge function MUST equal it), MUST advance
`row_version` by exactly one from the expected value, and MUST commit in the same
transaction as (a) an append-only audit row naming that edge, a stable
`intent_id`, a bound `idempotency_key`, a per-attempt `request_id` and a fresh
server `effect_id`, and (b) a +1 advance of the target's fence generation made by
that transaction with a non-decreasing clock read from the database. The fence MUST
advance at most once per transaction. A widening edge (`DISABLED`->`STAGED`, any
->`ENABLED`, hence every recovery to a successor) MUST carry a `WIDEN` owner
receipt signed by an `OWNER_APPROVER` key of the CURRENT boot policy and bound to
the exact target, manifest, edge and intent inside its validity window; its digest
MUST be on the audit row (the database refuses a widening audit row without one).
Narrowing edges need none and `actor_ref` never authorizes. Enabling a manifest
whose sequence is below the target's durable `max_enabled_sequence` MUST also
carry an `ANTI_ROLLBACK` owner receipt; otherwise the enabled sequence MUST equal
that maximum after the transition, and the maximum MUST never decrease. An audit
row whose activation update did not apply MUST roll back at commit. `REVOKED`, `EXPIRED` and `SUPERSEDED` MUST
be terminal; a cohort manifest MUST NOT become the `ENABLED`/`SUSPENDED` baseline;
at most one baseline per target and one staged manifest per (target, cohort) MAY
exist. Manifests and audit rows MUST be immutable. A lost response MUST be
resolved by intent lookup (same request: `REPLAYED` with the original effect;
different request: `INTENT_CONFLICT`); a failure before any write could commit
MUST be `UNAVAILABLE` with no effect identity; an unprovable outcome MUST be
`INDETERMINATE` naming the intent. Every table MUST have RLS enabled, a deny
policy for `anon`/`authenticated`, FORCE ROW LEVEL SECURITY, and no grant to them;
`service_role` MUST hold only SELECT/INSERT, plus UPDATE on the fence and
activation tables (no DELETE or TRUNCATE). Cohort assignments MUST be append-only
rows versioned by a fence step in the same transaction (a newer row per scope
replaces an older one; a NULL cohort unassigns); the four tables without
`tenant_id` are the closed `PLATFORM_CONTROL_PLANE` class (CLAUDE.md rule 5).

**Falsified by:** a committed forbidden edge or terminal resurrection; a
transition that commits without its audit row or without advancing the fence in
the same transaction; a stale CAS loser that leaves an audit row or fence bump; a
fence step other than +1 or a clock rollback that commits; two selectable
baselines or two staged manifests for one cohort; an updated or deleted audit or
manifest row; a replay that commits twice; a browser role that can read a table;
a widening edge committed without a verified owner receipt or on `actor_ref`
alone; a lower sequence enabled without an anti-rollback receipt; a decreased
`max_enabled_sequence`; two fence steps in one transaction; a rewritten or
deleted cohort assignment, or one written without a fence step.

**Why:** release authority must live in shared durable storage with a monotonic
fence (ADR-007 section 7); process memory on a warm instance cannot be authority,
and an orphan audit or fence step would misstate which decision won.

**Enforced by:** gate `[17]` (`scripts/run-migration-regression-gate.sh`, which
collects every portable migration suite and lists
`release_authority_control_plane.test.mjs` as required; real Postgres via PGlite;
mutation proofs: removing the same-transaction fence check, the deferred
audit-applied check, the +1 fence rule, the baseline exclusion index, an edge or
the browser revoke each fail it) and
`backend/src/release-authority/release-auth-ac-003.state-machine.spec.ts`
(every state pair, replay, conflict, concurrent winner, clock rollback,
unavailable/indeterminate, identifier disjointness and SQL/TS edge equality, and
the `RA-REV-F4-*`/`RA-REV-F5-*` cases; mutation proofs: removing the terminal or
post-write CAS check, the owner-receipt requirement or the sequence floor each
fail it), with the `RA-REV-F4-DB`/`RA-REV-F5-DB`/`RA-REV-F9-DB` cases in gate `[17]`.

### INV-AUTHZ-043 — The global release guard MUST admit an operation only through one deterministically selected manifest and the current fence

**Applies to:** `backend/src/common/guards/release-admission.guard.ts`,
`backend/src/release-authority/release-authority-gate.service.ts`,
`release-authority-gate.helper.ts`, `profile-selector.helper.ts` and
`release-authority-fence.interceptor.ts`, `release-authority-fence.helper.ts` and
`release-authority-trust.helper.ts` — ADR-007 sections 6 and 7,
RELEASE-AUTH-AC-004 and the local HTTP part of RELEASE-AUTH-AC-006/007.

**Normative:** In a release-restricted runtime a non-probe route MUST be admitted
only when the boot policy verifies (INV-AUTHZ-040), the handler's route-derived
`backend:<METHOD> <path>` id is in the deployed catalogue, exactly one manifest is
selected and it enables that id. A stored manifest MUST be selectable only when it
was admitted under the current boot policy digest, binds the artifact manifest
admitted for the running build, and its stored bytes still hash to its digest and
verify under the current policy's keys; enabled operations and stream bounds MUST
be read from those verified bytes, never from mutable columns. Selection MUST use
trusted server state only:
the one `STAGED` cohort manifest whose cohort id and revision equal the current
durable assignment, otherwise the one cohort-free `ENABLED` manifest, otherwise
deny; more than one match at either tier or an ambiguous assignment MUST deny.
When a selectable staged manifest exists the cohort MUST be resolved after
authentication from the actor's durable tenant/school assignment, before the
handler; an actor with no assignment (or no authentication) is served only by
the baseline. Headers, query, body, token claims and paths MUST NOT influence the
context. Durable state MUST be read on every request (no positive cache), and the
admission generation MUST be rechecked before a safe-method response or any
error response is serialized, processing emitted values in order; a newer
generation or unreadable state MUST discard the result. A handler that owns the
raw response (`@Res()`/`@Next()`) or returns a streamed file MUST be refused unless
the manifest declares that operation's byte bound, and a stream MUST abort past
it. A mutation MUST NOT be discarded after its effect committed; it is fenced
inside its transaction (`admitEffectOnFence`: fence row read FOR SHARE, commit
only under the admitted generation). In a restricted runtime a per-client-IP
budget (`ReleasePreGateThrottlerGuard`, durable throttler storage, bounds
`RELEASE_PREGATE_LIMIT`/`RELEASE_PREGATE_TTL_MS` with validated documented
defaults) MUST run as the first global guard, before `ReleaseAdmissionGuard`, so
requests past it never reach the gate's database snapshot; it MUST NOT reorder
the per-user `AppThrottlerGuard`. When the gate is
provided it supersedes the feature 08 admitter. With no installed boot policy or
no admitted `ENABLED` manifest every product operation MUST be refused with the
registered `RELEASE_AUTHORITY_UNAVAILABLE` response; development and test
runtimes are unaffected.

**Falsified by:** an operation admitted without a verified policy, outside the
catalogue, under two selectable manifests, under a staged profile the actor's
cohort does not exactly match, or because of a caller-supplied value; a row from a
rotated policy, another artifact, an untrusted key or with altered bytes or
columns that still serves; a staged cohort that denies the whole target; a
revoked operation served from an earlier positive decision; a safe or error
response serialized after the fence advanced; an unbounded raw or streamed
response; a committed mutation answered 503; a request past the pre-gate budget
that reaches the gate, or an invalid bound that widens the budget; production serving any product operation with no admitted
`ENABLED` manifest.

**Why:** ADR-007 sections 6-7 require deterministic, caller-independent
selection and a cross-instance fence; ambiguity always denies.

**Enforced by:** `backend/src/release-authority/release-auth-ac-004.selector.spec.ts`
and `backend/src/release-authority/release-auth-ac-006-007.gate.spec.ts`
(mutation proofs: dropping the double-baseline denial, the enabled-operation
check, the first-byte recheck, the guard's use of the gate, the trust binding, the
post-authentication cohort resolution, the raw-response bound, the error recheck
or the safe-method restriction each fail them; `RA-REV-F3-*`, `RA-REV-F7-*`,
`RA-REV-F8-*`), `backend/src/common/guards/release-pregate-throttler.guard.spec.ts`
(`RA-REV-LOW-pregate`; mutation proofs: removing the budget check or the
AppModule registration each fail it), with `scripts/check-release-authority-readiness.mjs` keeping the
guard's fail-closed contract.

### INV-AUTHZ-044 — Every role in an enabled release catalogue MUST have a reachable, authorized issuance path from a fresh install, and an elevation's scope MUST equal its route's scope

**Applies to:** `backend/src/auth/web-credentials/session-elevation.policy.ts`
(`PLATFORM_ELEVATION_PURPOSES`, `purposeScopeMatches`, `evaluateElevation`),
`elevation-purpose-routes.ts`, `purpose-elevation.helper.ts`,
`session-elevation.store.ts`, `backend/src/auth/web-ceremonies/elevation-proof.helper.ts`,
`web-ceremonies.runtime.ts`, `backend/src/identity/platform-administrator-invitation.helper.ts`,
`platform-administrator-invitations.controller.ts` and
`supabase/migrations/20261120150000_42_session_elevations_platform_scope.sql` —
feature 42 FR-009 (BP-SESSION-ELEVATE-001), feature 30 FR-009 (BP-GRANT-ISSUE-001) and
its V1 role catalogue, feature 21 FR-020 / FR-019 (BP-INVITATION-ISSUE-001 /
BP-INVITATION-ACCEPT-001), feature 36 FR-014 / FR-022 and "Lifecycle authority".

**Normative:** For every role the enabled release catalogue names, the issuance route
that `ROLE_GRANTORS` relies on MUST be reachable by an authorized grantor in the
credential channel the profile enables, from a fresh install with no pre-existing
tenant-scoped principal; a step-up the grantor's session can never satisfy is a
violation. An elevation is bound to (session, principal, tenant-or-platform scope,
purpose). A purpose is tenant scope or platform scope (`PLATFORM_ELEVATION_PURPOSES`:
`PLATFORM_ROLE_GRANT`, `PLATFORM_TENANT_LIFECYCLE`). A tenant purpose MUST be elevated and
honoured only for a session with a tenant; a platform purpose MUST be elevated and
honoured only for a tenant-less session whose principal holds a LIVE platform-operator
grant in the grant store (never a role label; with no lookup wired nobody may elevate),
stored with `tenant_id` NULL (database CHECK). The operator grant MUST be re-read at USE time (a platform elevation stops working when the grant or profile is gone) and revoking the grant MUST end that principal's platform elevation rows in the same transaction. The platform lifecycle routes (`/platform/tenants` create/update/delete) MUST require the live operator grant, not the `platform_admin` label. Acceptance MUST re-check the tenant lifecycle inside its transaction. A granted platform elevation and every operator-invitation refusal MUST leave a control-plane audit fact (actor id and purpose/outcome code only) and scope-mismatch / not-operator refusals the typed `ceremony.denied` signal (closed reason, no identifiers). A platform elevation MUST NOT satisfy a
tenant route and a tenant elevation MUST NOT satisfy a platform route; platform
elevation uses the same password + TOTP proof, budget, single-use step, 15-minute expiry,
session and factor binding, and ends on factor change. The V1 path for the first school
administrator is an operator INVITATION (feature 30: "only the operator invites
administrators"; feature 21 FR-020) issued on
`POST /platform/tenants/:tenantId/administrator-invitations`: platform scope, PLATFORM
purpose elevation + aal2, live operator grant, a tenant that exists and is not
restricted/suspended/cancelled (feature 36), a leaf school of exactly that tenant
(ADR-006), never impersonated, never the operator's own contact, the role fixed by the
server to `school_administrator` (no role or ceiling input), idempotent per `intent_id`,
audited; acceptance re-checks the operator's grant and writes the grant through the
shared grant write path. `/platform/tenants` create, update and delete use
`PLATFORM_TENANT_LIFECYCLE`.

**Known limits (recorded, not claimed):** invitation delivery has no provider adapter
(OWNER-PROVIDER-001), so in a runtime without one the issue is withdrawn by design
(`INVITATION_NOT_ISSUED`) and the first administrator is reachable only once a delivery
adapter exists; the release gate `BP-INVITATION-ISSUE-001` ships dark. Roles other than
platform_operator (bootstrap CLI, `platform-operator-bootstrap.helper.ts`) and
school_administrator (above) are issued by a school administrator through
`POST /access/role-grants`.

**Falsified by:** a catalogue role whose only issuing route demands an elevation its
grantor cannot obtain; a tenant-less session granted a tenant purpose, or a tenant session
or a non-operator granted a platform purpose; a platform elevation admitting a tenant
route or the reverse; a platform elevation skipping proof, budget, replay or expiry or
surviving factor removal; an operator invitation into an unknown, restricted or foreign
tenant or a leaf of another tenant, for a role other than school_administrator, for
the operator themselves, or without aal2 / the platform elevation; a platform elevation honoured after the operator grant was revoked or expired; a label-only `platform_admin` reaching tenant lifecycle; an invitation accepted into a tenant restricted after issue.

**Why:** the operator is tenant-less, so "identity-scope sessions cannot hold elevation"
made the platform routes unreachable on the portal (staging: `403
AUTH.ELEVATION.REQUIRED` before any password or TOTP check) and no school could receive its
first administrator.

**Enforced by:**
`backend/src/auth/role-grants/bp-session-elevate-001-platform-scope.spec.ts` and
`backend/src/identity/platform-administrator-invitation.BP-INVITATION-ISSUE-001.spec.ts` and
`backend/src/auth/role-grants/platform-operator-authority.INV-AUTHZ-044.spec.ts`
(mutation proofs: the use-time verifier re-check, ending elevation rows on revoke (and its tenant-null predicate), the live-grant guard and its controller wiring, the acceptance lifecycle check, the denial signals, the platform elevation audit and the invitation refusal audit each fail one of them; earlier: reverting any of the route purposes, the ceremony's scope or
operator-grant check, the verifier or policy scope check, the budget mapping, the
impersonation, aal2, operator-grant, tenant-live, lifecycle, leaf-school or self-contact
check, or the fixed ceiling each fail one of them), plus
`role-grants-tenantless.spec.ts`, `role-grants-elevation.spec.ts`,
`role-grants-reauth-wiring.spec.ts` and `fr-009-elevation-enforced-on-routes.spec.ts`.

### INV-AUTHZ-054 — Search and batch-operation routes MUST be predicated on tenant AND school, in the query and on the rows returned

**Applies to:** `backend/src/search/search.controller.ts`, `search.service.ts`,
`search-school-scope.helper.ts`, `search-index-bootstrap.helper.ts`,
`indexers/student.indexer.ts` and `backend/src/misc/misc-batch-operations.controller.ts`,
`misc-batch-operations.service.ts` (`GET /search`, `GET /search/students`,
`GET|POST /enrollments/batch-operations[/:operationId/cancel]`), and any later route
that reads or writes a school-owned record through the search engine or `batch_operations`.

**Normative:** Both routes derive the caller's school scope from `requestRoleScope(req)`,
never from the request body or query. Search MUST send `organization_id IN [<the caller's schools>]`
(plus the tenant clause) in the engine query unless the caller is tenant-wide, MUST re-check
every returned row (same tenant and, for a school-scoped caller, an `organization_id` the caller holds;
a row with no school is dropped), and MUST NOT contact the engine for a caller with no school and no
tenant-wide authority. Each search index MUST list `organization_id` as a filterable attribute and
each indexed document MUST carry it. Batch-operation list, cancel lookup and cancel write MUST each carry
`tenant_id` AND the school predicate (`requiredOrganizationRecordScopeWhere`); a run of another school,
another tenant or with no school (`organization_id IS NULL`, for a school-scoped caller) MUST answer 404 in
the same shape as an unknown id, and the cancel write MUST repeat the full predicate (never `id` alone).
`batch_operations.organization_id` is nullable only for rows that predate it; existing rows are
backfilled from the starter's profile school in the same tenant, else left NULL (tenant-wide callers only).

**Falsified by:** a school-A principal receiving a school-B (or unfiled) student, staff or document hit
from either search route, whether the engine filter is dropped or the engine ignores it; a school-A
principal listing, or cancelling (any status change) a school-B or tenant-B batch run, or a 403 or a
different body for a foreign run than for an unknown id; a no-school caller reaching the engine.

**Why:** the student index held every school of the tenant and no school field, and `batch_operations` had
no school column, so a teacher or admin of school A could search learners of school B (name, admission
number, guardian e-mail, withdrawn status) and list and cancel school B's bulk-enrolment runs. Both routes
are refused in the release-restricted runtime and open in the full runtime; the full runtime must be safe too.
Backend Prisma bypasses RLS, so only the explicit predicate protects these reads.

**Enforced by:**
`backend/src/search/search-school-scope.INV-AUTHZ-054.spec.ts` and
`backend/src/misc/misc-batch-operations.school-scope.INV-AUTHZ-054.spec.ts` and
supabase/migrations/tests/w013_batch_operations_organization_scope.test.mjs
(mutation proofs: removing the engine school clause fails the filter-sent test; removing the row re-check
fails every engine-ignores-the-filter case; removing the batch school predicate fails the list and
cancel cases). The migration test is a required file whose suite the migration regression gate `[17]` runs.

### INV-AUTHZ-059 — A support-elevation start MUST refuse an out-of-scope target exactly like a missing one and write nothing

**Applies to:** support-elevation (impersonation) routes keyed by a caller-supplied target user id (`backend/src/auth/impersonation-authority.helper.ts`, `backend/src/auth/impersonation.service.ts`, `POST /auth/impersonation/start`) and any later operation of the same kind.

**Normative:** The authorizing admin/owner (or tenant-less platform) role row MUST itself cover the target's tenant and school (ADR-006); a role in one school never authorizes a target in a sibling school. A target that is missing, in another tenant, in a school no authorizing row covers, or locked/disabled MUST produce one byte-identical refusal, and no target-specific branch (school, status, rank) may be observable before scope is established. A target holding an equal or higher role anywhere in the tenant, or a tenant-less platform role, MUST be refused. No refused start may write an `impersonation_logs` or `audit_logs` row, and an in-scope, lower-authority target MUST still start.

**Falsified by:** a school-A admin's start for a school-B user answering a school-specific message (`not scoped to the target school`) while a missing id answers `Target user is not available for impersonation`; a locked sibling-school user answering differently from an active one; any refused start leaving an `impersonation_logs` row.

**Why:** AZ-024 (cloud wave 2026-12-04, C09): the start path refused a sibling-school target with a distinct 403 message, so it was an existence and status oracle for every user id in the tenant. The scope and rank checks themselves held.

**Enforced by:** `backend/src/auth/impersonation-scope-attack.AZ-024.spec.ts` (fake database answering only through the SQL predicates; mutation proofs: dropping the role-row school coverage, restoring the school-specific refusal, disabling the rank comparison and dropping the log-action `admin_id` predicate each fail it), collected by the backend jest run (gate `[28]`), and `backend/src/auth/impersonation.service.spec.ts`.

### INV-AUTHZ-070 — Invitation revocation MUST revalidate the actor's current delegation ceiling

**Applies to:** invitation revocation helpers and their service policy adapters.

**Normative:** Before revoking an invitation or replaying a revoke outcome, the
backend MUST resolve the target under the actor's tenant and school scope and
prove the current actor may issue its stored capability ceiling at that school.
Missing policy or an unknown ceiling MUST fail closed. A school administrator
MUST NOT revoke an administrator/operator-ceiling invitation merely because it
belongs to their school. Ceiling refusals MUST use the module's identity-neutral
refusal without exposing the invitation's ceiling. The scoped target lookup and
ceiling authorization MUST precede any intent-reuse conflict disclosure, and a
refusal MUST NOT mutate the invitation or write a success audit row.

**Falsified by:** a school administrator revoking a platform-issued administrator
invitation; replay succeeding after ceiling authority is lost; an unconfigured
policy revoking a row; or an out-of-scope target returning a spent-intent conflict
instead of the uniform not-found response.

**Why:** W2-05a found scope and compare-and-set checks without the delegation
ceiling already required at issue time (feature 96 FR-011). Scope alone does not
authorize interfering with higher-authority invitations.

**Enforced by:** `backend/src/identity/identity-invitation-revoke.attack.W2-05a.spec.ts`.


## INV-CONTRACT — agreement between two surfaces

### INV-CONTRACT-001 — The OpenAPI document MUST match the controllers

**Applies to:** backend

**Normative:** Any change to a controller or DTO MUST be
accompanied by a regenerated `backend/openapi.json`, and the committed document
MUST match a deterministic fresh export exactly.

**Falsified by:** changing a controller route, DTO field, validation rule, or
response schema and obtaining a different fresh OpenAPI export than the
committed document.

**Why:** The TypeScript and Dart clients derive their contracts from this
document. A stale export lets server and client compile independently while
disagreeing on the request or response that production will exchange.

**Enforced by:** gates `[25]`
and `[26]`

### INV-CONTRACT-002 — Each Dart SDK MUST match its declared OpenAPI surface

**Applies to:** packages/dart-sdk

**Normative:** Every committed generated Dart
SDK surface MUST byte-match its canonical OpenAPI input under the pinned
generator version. The mobile SDK may declare and generate its phone-workflow
slice. The legacy SDK runtime library MUST cover every operation tag and the
complete generated model surface of `backend/openapi.json`; its expected
filenames MUST be derived from the fresh generator output, with non-vacuity tied
to the document's tag and schema counts. Missing, extra, stale, uncompilable, or
model-import-incomplete output MUST fail closed. The TypeScript operation
projection (`packages/shared/src/api/generated/operations.ts`: operationId,
method, path, tags and every `x-*` extension of each operation) MUST likewise
byte-match what `scripts/shared-ts-projection.mjs` generates from
`backend/openapi.json`, and an operation without an `operationId` MUST fail
generation rather than be dropped.

**Falsified by:** regenerating either declared SDK surface from the pinned
OpenAPI input and observing a byte difference, a missing or extra operation or
model, an unresolved import, or a generator/test corpus below its derived
non-vacuity floor.

**Why:** Flutter cannot share the TypeScript client directly. Without a
deterministic generated boundary, its hand-maintained request and model shapes
silently diverge from the backend and failures appear only on a device.

**Enforced by:**
`scripts/mobile-dart-sdk.sh`,
`packages/dart-sdk/tool/regenerate_contract_apis.sh`, and
`packages/dart-sdk/tool/contract_surface.mjs` with mutation proof in
`packages/dart-sdk/tool/contract_surface.test.mjs`, and
`scripts/shared-ts-projection.mjs` with `scripts/shared-ts-projection.test.mjs`
(gate `[27]` and `.github/workflows/flutter-ci.yml`)

### INV-CONTRACT-003 — The vendored applied DDL MUST match the migrations

**Applies to:** backend/prisma

**Normative:** `backend/prisma/applied-ddl.sql`
is the live contract inside the backend-only verification mount and MUST stay
current with `supabase/migrations`.

**Falsified by:** deterministically rebuilding the applied DDL from the tracked
migration sequence and observing any missing, extra, reordered, or changed
schema byte in the vendored file.

**Why:** Canonical backend verification intentionally mounts only backend
inputs. A stale vendored schema makes database-contract tests prove behaviour
against a database shape different from the migrations deployed by Supabase.

**Enforced by:** gate `[31]`

### INV-CONTRACT-004 — A client MUST decode the shape the server sends

**Applies to:** portal, flutter

**Normative:** A client MUST decode the envelope
the server actually emits — including the global response interceptor's
`{ success, data }` wrapper — and MUST NOT infer a shape from a local type that
nothing validates. A shape the server never sends MUST be rejected, not silently
coerced.

**Falsified by:** reading `.length` on a paginated envelope; a field
read from a response that no server code writes.

**Why:** teacher analytics read
a cursor envelope as an array and showed 0% for every class with NaN in the
total; the parent grade page read a `grade` field that exists on no table.

**Enforced by:** `apps/portal/src/tests/lib/api/grade-scale-contract.test.ts`
exercises both grade-scale readers with valid arrays, null descriptions, empty
scales, malformed envelopes/rows, and rejected reads. The production decoder
rejects malformed successes rather than fabricating an empty scale.
The server's documented paged finance
DTOs and exact-string money fields are proved by
`backend/src/finance/finance-paged-response-contract.spec.ts`; concrete legacy
finance statistics, student-statement, and payment-plan response metadata are
proved by `backend/src/finance/finance-http-response-contract.spec.ts`. Portal
runtime decoding and malformed-success rejection are covered by
`apps/portal/src/tests/lib/api/invoice-list-pages.test.ts`,
`apps/portal/src/tests/lib/api/financial-refunds.test.ts`,
`apps/portal/src/tests/lib/api/financial-reminders.test.ts`,
`apps/portal/src/tests/lib/api/financial-credit-notes.test.ts`, and
`apps/portal/src/tests/lib/api/financial-analytics-boundaries.test.ts`,
`apps/portal/src/tests/lib/api/payment-pages.test.ts`, and
`apps/portal/src/tests/lib/api/term-report-boundaries.test.ts`. Communication
delivery channel semantics are covered across the parent communication and
recipient rows by
`backend/src/communication/communication-delivery-extended.service.spec.ts` and
`apps/portal/src/tests/lib/api/communication.test.ts`. The
portal typecheck ratchet at gate `[9]` narrows the remaining surface.
The named suites are boundary checks, not an exhaustive runtime-decoder inventory.

### INV-CONTRACT-005 — The shared package MUST be the portal's API surface

**Applies to:** packages/shared, apps/portal

**Normative:** The portal MUST
construct authenticated API access and RBAC through `@brightpath/shared`, and
that package MUST typecheck.

**Falsified by:** a portal production module constructing a parallel
authenticated transport or role hierarchy, importing a private duplicate
contract, or a shared-package typecheck failure.

**Why:** Parallel clients and role definitions drift independently, producing
requests the backend does not accept or client-side authorization semantics
that disagree with the canonical server contract.

**Enforced by:** gate `[23]`

### INV-CONTRACT-006 — A rule MUST be implemented once, not per surface

**Applies to:** every surface

**Normative:** Where the backend is authoritative
for a rule (grading ladders, role hierarchies, soft-delete semantics, date
bounds), a client MUST consume that rule rather than re-implement it. A client
that must letter, rank or filter locally MUST read the server's own definition.

**Falsified by:** a hardcoded ladder, hierarchy or threshold in client code that
the backend also defines.

**Why:** the parent and student grade pages each
carried a private 12-band ladder no school configured, contradicting the letter
stored on the very marks they displayed; the Flutter app read the grading-scale
_editor_ row while the server stamped letters from a different row.

**Enforced by:** `apps/portal/src/tests/lib/api/grade-scale-contract.test.ts`
requires the effective server endpoint, shared parent/student letter helpers,
and changed server thresholds to change local letters without a private ladder.
Canonical finance-role alias parity
between the Nest and Edge reminder paths is exercised by
`supabase/functions/send-payment-reminder/role-gate_test.ts`. These are named
single-source boundaries, not a repository-wide semantic sweep. The standalone onboarding
surface consumes the backend country-preset catalog and canonical initialization
mutation, including the catalog-owned currency and timezone, as proved by
`apps/portal/src/tests/pages/onboarding/StandaloneSchool.test.tsx`. The group
organization and school surfaces consume the same catalog and canonical Nest
mutations as proved by
`apps/portal/src/tests/pages/onboarding/GroupOrganization.test.tsx` and
`apps/portal/src/tests/pages/onboarding/GroupSchools.test.tsx`.

### INV-CONTRACT-007 — A validation bound MUST match the column it writes

**Applies to:** backend

**Normative:** A DTO's `@Max`, `@MaxLength` or regex
bound MUST be no wider than the database column it ultimately writes. A value
that passes validation and then overflows the column turns a 400 the caller
could act on into a 500 it cannot. The gate's explicit traced-binding set MUST
describe live DTO-to-write paths: deleting a write contract MUST remove its
binding and adjust the non-vacuity floor in the same verified change rather
than retaining an unresolvable entry or silently weakening coverage of a live
writer.

**Falsified by:** a bound wider than its
column's precision, scale or length; a regex that bounds the decimal places of a
number but not its integer part.

**Why:** seen three times in two rounds —
`max_points` allowed 1,000,000 into `DECIMAL(6,2)`; a grade band up to 20
characters went into `VARCHAR(5)` and aborted the whole SERIALIZABLE upsert with
a bare 400; and an FX rate regex bounded the decimals but not the integer part
of `DECIMAL(10,6)`.

**Enforced by:** `scripts/check-dto-column-bounds.mjs` (gate
`[42]`)

### INV-CONTRACT-008 — Code MUST NOT depend on an unapplied migration

**Applies to:** backend, supabase/functions

**Normative:** A table, column or
database function a shipped code path calls MUST exist in the APPLIED schema.
Owner decision OWNER-2026-11-08-LOCAL: until ship, hosted Supabase is not
touched and the "applied schema" is the repository's WHOLE migration chain
(`supabase/migrations/*.sql`, as proven by a from-scratch local PostgreSQL replay,
`scripts/check-migration-replay.sh`), so shipped code may depend only on schema
objects that chain creates, including dynamic DDL the parsers model. The
production-ledger comparison — the baseline
`backend/prisma/migrations/0_baseline/migration.sql` plus
`backend/prisma/applied-ddl.sql`, i.e. migrations at or before
`APPLIED_THROUGH` — is a SHIP-TIME check run by the release runbook with
`--prod-ledger` before code is deployed (the runbook applies the full chain
before code). Under `--prod-ledger`, a migration after the ledger head is NOT
yet applied to production; a code path that needs one of them is broken in
production the moment it deploys, however correct it looks in review, and
stays admissible only inside the canonical boundary below. The deployment-catalog
fixture labels (`PENDING-MIGRATION-COVERAGE`) are likewise audited only in
`--prod-ledger` mode.
The sole admissible queued-schema path is an operation enclosed by the imported
canonical `requireAppliedSchema(feature, migration, callback)` boundary: every
entry point to that operation MUST propagate its named fail-closed 503 and MUST
perform no success side effect when the object is absent. A same-named local
wrapper, a catch-all fallback, or an unguarded sibling call does not qualify.
The canonical boundary is the export of `backend/src/**/pending-schema.helper`
for backend code and of `supabase/functions/_shared/pending-schema.ts` for edge
code; the dependent query chain itself must sit lexically inside the call.

Tests that exercise a table absent from the applied catalog MUST identify the
exact queued migration in a `PENDING-MIGRATION-COVERAGE` source marker and
disclose `PENDING MIGRATION — NOT DEPLOYED` for that table in a real test or
suite title. The marker MUST correspond to an actual fixture reference, not
only a comment or an unexercised table created incidentally by the migration.
Such labels disclose the proof's environment; they do not establish deployment
or coverage of downstream business effects. Equivalent direct and immutable
aliased test registration MUST receive the same classification.

**Falsified by:** an `.rpc('name')`, an RPC name hidden behind a static constant
or shared wrapper, a custom function invoked from raw SQL, or a table/column
reference resolving only in a migration dated after the applied-DDL cutoff
outside that canonical boundary; or a guarded write whose missing-schema branch
reports success or an opaque 500.

**Why:** R120 — five settlement
RPCs (`settle_mobile_money_fee_payment`,
`settle_mobile_money_subscription_payment`,
`reserve_stripe_subscription_collection`,
`reconcile_stripe_subscription_payment`, `apply_stripe_financial_effect`) are
called by the M-Pesa, Airtel, MTN and Stripe handlers and exist only in
migrations after the cutoff. A captured payment gets function-not-found, the
invoice stays uncredited, and the provider retries forever.

**Enforced by:**
`scripts/check-applied-schema-deps.mjs` (gate `[43]`, whole-chain by default;
`--prod-ledger` is the ship-time mode, selftested in both modes) covers literal and
constant-indirected RPCs, custom functions and tables in raw SQL, and top-level
Prisma delegates/columns; `scripts/scan-unapplied-schema-deps.mjs` (gate
`[52]`, same two modes) covers supabase-js PostgREST chains and nested Prisma
relation projections against the same applied catalog; both read columns added
by the narrow dynamic `updated_at` DO-block backfill
(`backfilledColumnsFor` in `scripts/vendor-applied-ddl.mjs`). Both accept only the real imported
fail-closed boundaries and mutation-test the same-name spoof, wrong-module
import, and unguarded sibling shapes; their missing-function-to-named-503
behavior is executed by `backend/src/common/common-edge-coverage.spec.ts` and
`supabase/functions/_shared/pending-schema_test.ts`. The local real-PostgreSQL
finance-writer proof (run by `scripts/run-migration-regression-gate.sh`, gate
`[17]`) replays the WHOLE migration chain derived from the directory, never a
hand-listed subset (OWNER-2026-11-08-LOCAL); its fixture reset skips triggers
only inside the disposable test transaction, so the retained-record guards stay
in the production DDL. Gate `[43]` audits
post-migration fixtures against the deployment catalog even when their
production caller is safely guarded. Pending raw-warden ownership reads and
writes, including the exact migration named by their 503, are covered by
`backend/src/boarding/boarding-warden.service.spec.ts`.

### INV-CONTRACT-009 — Published query filters MUST survive runtime validation

**Applies to:** backend

**Normative:** Every query parameter a controller and
OpenAPI document accept MUST be declared on the single validated DTO bound to
the complete query object. With `forbidNonWhitelisted` enabled, pagination and
filters MUST NOT be split between a keyless `@Query()` DTO and sibling named
`@Query('key')` parameters, because each binding sees the whole Express query
object and rejects the other binding's keys. Documented keys MUST reach the
handler; genuinely unknown keys MUST still be rejected.

**Falsified by:** a
request using an OpenAPI-advertised filter returns
`property <filter> should not exist` before the handler runs.

**Why:** R121 —
four list endpoints advertised filters that their own global validation pipe
rejected, including the enrollment filters required by bulk report-card
generation.

**Enforced by:** `scripts/scan-query-contract-drift.mjs` (gate
`[53]`) joins controller bindings, class-validator metadata and
`backend/openapi.json` with non-vacuity floors and positive/negative self-tests.
The key-coverage floor counts the published query keys the scan read from the
code, whichever way each is declared: an `@ApiQuery` name on the handler or
controller, or a class-validator-whitelisted property of the bound query DTO,
once per (handler, key) pair. It is `publishedKeysReadFromCode: 1880` (84
decorator-only, 1794 DTO-property-only, 2 both). It replaced the decorator-only
`apiQueryNames: 90` floor after query DTOs replaced 20 `@ApiQuery` names, each
still read and verified from its DTO. The `@ApiQuery` reader itself is proven
by a self-test fixture, not a production count. Behavioral proofs:
`backend/src/enrollments/enrollments-query-validation.spec.ts`,
`backend/src/finance/list-filter-validation.spec.ts` and
`backend/src/grades/grades-detailed-query.integration.spec.ts`

The floor re-key (old count 94 at c29d40b099, the 20 named moves, the new
total and the reader mutations) is recorded in
`docs/evidence/gate-53-floor-rekey-20261127.md`; that record is evidence, not
an enforcement path.

### INV-CONTRACT-010 — A literal route MUST outrank a matching parameter route

**Applies to:** backend

**Normative:** Within the effective Nest/Express
registration order, a literal route MUST be registered before a same-method
parameter route that can match the literal segment, unless the parameter route
is constrained so it cannot match. The production module order MUST be exercised
through HTTP route resolution, not inferred from an isolated controller test.

**Falsified by:** a documented literal path reaches `@Get(':id')` and is
rejected by its parameter pipe instead of reaching the literal handler.

**Why:**
R121 — `GET /students/child-consent-policy` was permanently captured by
`GET /students/:id`, making a writable policy unreadable over HTTP.

**Enforced by:** `backend/src/common/controller-contract-invariants.spec.ts`; behavioral
proof in `backend/src/students/students-route-order.spec.ts`

### INV-CONTRACT-011 — Whole request objects MUST use runtime-validatable DTO classes

**Applies to:** backend

**Normative:** A complete object bound by `@Body()` or
unkeyed `@Query()` MUST have a concrete class metatype carrying
`class-validator` metadata, directly or through a Nest mapped type. `Record`,
`any`, `unknown`, interfaces, inline object types and generic wrappers MUST NOT
bind a complete request object; their design-time types disappear before the
global `ValidationPipe` runs. Property-bound scalar decorators remain valid when
their own pipe/validation contract applies. A DTO that accepts no keys at all is
a valid contract only under the global `whitelist` + `forbidNonWhitelisted`
pipe, and only when declared explicitly: a class with no members and no base
class whose JSDoc contains `INV-CONTRACT-011: accepts no keys`, with a spec that
drives the installed pipe and proves an unknown key is rejected with 400. An
undeclared empty class still fails. The declaration has one definition,
`scripts/declared-empty-dto.mjs`, shared by every detector that judges whether a
whole-object binding is validated (gates `[46]`, `[53]` and `[54]`), so the
detectors cannot disagree about the same DTO.

**Falsified by:**
`@Body() body: Record<string, unknown>`, an unkeyed query whose type resolves
to no validated class declaration, or a zero-member DTO without the explicit
declaration (or one with a member or base class that carries the declaration).

**Why:** R122 found sync write handlers
accepting whole unvalidated records; the existing DTO/column-bounds gate can
inspect decorators only after a DTO exists, so it was structurally unable to see
the missing metatype.

**Enforced by:**
`scripts/check-controller-dto-bindings.mjs` (gate `[46]`)

### INV-CONTRACT-012 — Client business data MUST traverse the canonical API

**Applies to:** portal, marketing, flutter

**Normative:** Client code MUST NOT call
PostgREST `.from()`, database `.rpc()`, Supabase Edge Functions, direct Realtime
channels, or a Storage SDK for application records or business effects.
Business-data reads and writes MUST traverse the NestJS API so DTO validation,
authorization, tenant scoping, idempotency, and audit behavior all run.

Supabase remains the identity provider, but each surface's approved Auth
boundary is narrower than general SDK access. The portal target is the
same-origin BFF in ADR-005; a transitional browser Auth call is not permission
to use any other Supabase namespace. Flutter MAY use `supabase_flutter` for
session establishment, refresh, recovery, and sign-out, but MUST NOT use its
database, function, Realtime, or Storage namespaces for business data. A client
MAY transfer file bytes to the
exact short-lived, one-purpose Storage capability returned by an authorized
NestJS reservation, then MUST confirm through NestJS. That capability does not
authorize bucket listing, path selection, metadata mutation, public reads, or
any database/business SDK call. Realtime notification is backend-mediated and
durably recoverable under ADR-003; direct provider subscription is not an
exception.

**Falsified by:** any non-test portal, marketing, or Flutter PostgREST/database
call; `.functions.invoke()`; direct `.channel()` subscription; Storage SDK
business call; or a byte transfer whose URL, object path, limits, authority,
confirmation, or expiry was not fixed by the NestJS reservation. Renaming,
wrapping, injecting, or casting the provider client does not change the result.

**Why:** R122 found the only written direct-DB checker
crashing on a nonexistent `<repo>/src` directory and wired to nothing; the
remaining signup-consent call therefore bypassed the canonical backend exactly
as the green check claimed it could not. The R124 blueprint reconciliation then
found the repaired checker still ignored direct Edge Function and Realtime
business paths, allowing the same policy bypass under a different Supabase
namespace. The class sweep then found Flutter subscribing straight to
`conversation_messages`, bypassing the same canonical authorization and durable
cursor boundary that web clients were required to use.

**Enforced by:**
`scripts/check-direct-db-calls.mjs` in gate `[8]` and
`.github/workflows/gate-integrity.yml`. Gate `[17]` of `scripts/ci-local-gates.sh`
runs `scripts/run-migration-regression-gate.sh`, whose pinned file list includes
the PostgREST privilege-boundary suite
(supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs), so no
migration after the PostgREST boundary can re-grant a browser role a table or
column. The subscription-payment migration is
covered at its browser boundary by
`apps/portal/src/tests/lib/api/subscription-payment-initiation.test.ts`,
`apps/portal/src/tests/hooks/usePlanSelection.test.ts`, and
`apps/portal/src/tests/components/owner/billing/MpesaSubscriptionPaymentDialog.test.tsx`.

### INV-CONTRACT-013 — Database schema changes MUST execute only as migrations

**Applies to:** backend, edge, operations

**Normative:** Every database schema
or privilege mutation MUST be represented by a timestamped, tracked file under
`supabase/migrations/` and applied by the approved migration engine. Repository
utilities MUST NOT transmit arbitrary SQL through a service-role
`exec`/`exec_sql` RPC, embed DDL for direct remote execution, or offer a manual
path that bypasses migration ordering, review and the applied-schema contract.
Local reset/setup commands that apply the tracked migration chain remain valid.

**Falsified by:** a tracked executable outside `supabase/migrations/` can send
SQL text to a database execution RPC or directly apply embedded DDL to a remote
database.

**Why:** R124 recovered five legacy executors that could mutate the
live schema outside the migration ledger. One recreated a tenant-parameterized
`SECURITY DEFINER` function and granted it to `authenticated` without proving
the caller belonged to that tenant.

**Enforced by:**
`scripts/check-migration-only-ddl.mjs` (gate `[55]`).

### INV-CONTRACT-014 — An acknowledged offline payload MUST satisfy its replay contract

**Applies to:** flutter, backend

**Normative:** Before a client reports an
offline mutation as durably saved, the payload MUST satisfy the canonical replay
route's validation, precision, cardinality, and temporal bounds, or use a
checkpointed protocol that preserves every chunk and leaves invalid work
editable. A payload known to be rejected on every replay MUST NOT enter a
terminal retry loop disguised as successful offline work.

**Falsified by:**
accepting 501 attendance entries for a replay DTO capped at 500; accepting a
two-decimal temperature for a one-decimal column and DTO; or persisting a future
security timestamp with neither trusted-clock correction nor an edit path.

**Why:** R123 found all three guaranteed-poison payloads in Flutter. The app
reported success at capture time, then exhausted retries against deterministic
400 responses.

**Enforced by:**
`apps/flutter/test/features/attendance/attendance_roster_pagination_test.dart`,
`apps/flutter/test/features/attendance/attendance_replay_contract_test.dart`,
`apps/flutter/test/features/clinic/clinic_visit_save_service_test.dart`,
`apps/flutter/test/features/security/round_save_service_test.dart`, and
`backend/src/clinic-visits/dto/create-clinic-visit.dto.spec.ts`.

### INV-CONTRACT-015 — A representation selector MUST determine the representation

**Applies to:** backend, portal, flutter, edge

**Normative:** If an endpoint
accepts a representation selector such as `format=pdf`, every accepted value
MUST select the matching response bytes, content type, or durable artifact URL.
An unsupported representation MUST be rejected before an authoritative success
is produced; it MUST NOT be accepted and silently answered as another format.

**Falsified by:** documenting and accepting `pdf` while always returning a JSON
envelope containing HTML.

**Why:** R124 found `generate-pdf-report`
acknowledging PDF generation without ever producing a PDF.

**Enforced by:**
`supabase/functions/generate-pdf-report/handler_test.ts`.

### INV-CONTRACT-016 — Import mapping MUST preserve every recognized field

**Applies to:** portal, backend

**Normative:** An import mapper MUST consider
every canonical required and optional field before aliases, and one source
column MUST map to at most one destination. An exactly recognized uploaded
column MUST reach the canonical write contract or produce a blocking,
field-specific warning; it MUST NOT be silently discarded.

**Falsified by:**
generating a template with `phone`, `gender`, or `admission_date`, then ignoring
those exact columns because automatic mapping searched required fields only.

**Why:** R124 found the generated student and staff templates containing
canonical optional columns that the upload wizard silently dropped.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/import/useImportWizard.test.tsx`.

### INV-CONTRACT-017 — Import diagnostics MUST preserve source-row identity

**Applies to:** portal, backend

**Normative:** Every imported survivor MUST
retain a stable source coordinate or source key through client validation,
mapping, transport, and completion diagnostics. Removing an earlier invalid row
MUST NOT renumber later rows in a way that attributes a backend error to the
wrong spreadsheet record.

**Falsified by:** filtering row 2 in the browser, then
reporting a backend error for original row 3 as “Row 2”.

**Why:** R124 found
filtered client-invalid rows shifting the indices used to report later
server-side import failures.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/import/useImportWizard.test.tsx`.

### INV-CONTRACT-018 — Import preflight and execution MUST share deterministic validation

**Applies to:** portal, backend, edge

**Normative:** Validation, dry-run, and
execution for one import contract MUST apply the same accepted types, fields,
cardinality ceiling, row rules, and source coordinates. Runtime flags MUST be
exact validated values. A capped diagnostic response MUST expose total and
truncation metadata, and a dry-run MUST report would-create/would-fail outcomes
without recording committed creates or success. A dynamic field mapping MUST
be a flat string-to-string object with explicit key-count, key-length,
value-length, and encoded-byte ceilings validated before hashing or execution;
nested or non-string values MUST fail validation.

**Falsified by:** validation
accepting 501 rows that execution rejects, a string `"false"` selecting dry-run,
a dry-run counting unvalidated rows as created, or diagnostics silently dropping
failures beyond a display slice.

**Why:** R124 found the bulk importer exposing
three mutually inconsistent contracts: preflight, dry-run, and execution
disagreed on row ceilings, fields, coordinates, validation, and whether a no-op
counted as a successful create.

**Enforced by:**
`supabase/functions/_shared/import-contract_test.ts`,
`supabase/functions/_shared/import-row-validation_test.ts`, and
`supabase/functions/bulk-import-validate/validation-result_test.ts`, plus
`backend/src/import/dto/bulk-import.dto.spec.ts`.

### INV-CONTRACT-019 — An offline-critical route MUST precache its executable closure

**Applies to:** the portal PWA fallback, only when a release profile enables
PWA mode. `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` line 243
turns PWA mode off for that profile ("PWA mode is off for this profile: no
service worker and no IndexedDB or localStorage business data"). While PWA mode
is off, the clause's inverse applies: the built portal emits and registers no
service worker and no precache manifest (see Enforced by).

**Normative:** The install-time cache for every workflow designated usable on
first launch offline MUST contain the emitted route chunk and every static
JavaScript dependency needed to execute it. That set MUST be derived from the
current production build graph or emitted chunk imports, not a hand-maintained
list of formerly observed shared chunk names. Missing roots or dependencies
MUST fail the build, while the resulting precache MUST remain within explicit
entry and byte budgets suitable for low-bandwidth installation.

**Falsified by:** precaching `GradeEntry-*.js` while omitting a shared chunk it
statically imports; a Rollup split creating a new dependency name that no
allowlist notices; or repairing completeness by precaching every lazy admin
route and exceeding the install budget.

**Why:** The first real local PWA build emitted eight new static dependencies
outside the stale name allowlist. The service worker installed successfully but
grade entry and attendance could not execute on first use offline.

**Enforced by:** gate `[21]`, whose `test:e2e:offline` command builds the
portal and then runs the PWA-off inverse: a static scan of the emitted build
(no service-worker script, no Workbox output, no service-worker registration or
precache) and a browser check that the mounted app holds zero service-worker
registrations. The precache closure proof below applies only when a profile
enables PWA mode and is not run by gate `[21]`.

**Regression evidence (PWA-enabled profiles only):**
`apps/portal/e2e/pwa-critical-precache.check.ts` verifies the emitted static
closure and byte/entry budgets; `apps/portal/e2e/offline.spec.ts` exercises the
installed service worker. Neither runs in gate `[21]` while PWA mode is off.

### INV-CONTRACT-020 — Every provisioning surface MUST use the canonical mutation contract

**Applies to:** backend, edge

**Normative:** Every surface that creates a student, staff member, guardian
identity, or guardian relationship MUST delegate the authoritative write to the
canonical NestJS mutation contract. A service-role Edge function MAY validate,
batch, and proxy the caller's authenticated request, but MUST NOT reproduce a
weaker direct-table version of tenant quota, child-consent, role-scope, identity,
or relationship rules. If the canonical API is unavailable, the surface MUST
fail before its first external identity or domain effect.

**Falsified by:** an Edge import directly inserting an active student or staff
row while the canonical backend transaction is the only path that locks the
tenant seat limit; or directly linking a guardian without the backend's active
student arbiter.

**Why:** R124 found both bulk provisioning Edge surfaces writing service-role
rows around the canonical backend. They therefore omitted seat quotas and
child-consent legal-basis recording, and parent import duplicated identities and
linked against a stale active-child snapshot.

**Enforced by:** behavioral proxy coverage in
`supabase/functions/_shared/canonical-provisioning_test.ts`,
`supabase/functions/bulk-import-execute/canonical-provisioning-wiring_test.ts`,
`supabase/functions/bulk-create-users/canonical-student-provisioning_test.ts`,
and backend adapter coverage in
`backend/src/students/students-canonical-create.service.spec.ts`.

### INV-CONTRACT-021 — Authorization-operation identifiers MUST preserve entity namespace

**Applies to:** backend, portal, flutter, edge

**Normative:** Every authorization operation that crosses a surface boundary
MUST transmit the canonical identifier for the entity the receiving contract
names. A staff, student, enrolment, profile, or other domain-row primary key
MUST NOT substitute for an authentication/user identifier merely because both
are UUIDs. When a workflow begins with a domain row, it MUST use that row's
explicit canonical relationship field (for example `staff.user_id`) or perform
a server-side, tenant-scoped mapping before invoking the authorization
operation. Props, DTO fields, and helper parameters MUST name the identifier
namespace they accept.

**Falsified by:** a staff table passing `staff.id` to a `/user-roles/:userId`
route; a dialog prop named `staffId` whose value is forwarded to an auth-user
mutation; or a coincidental equality between independently generated UUIDs
being treated as a contract.

**Why:** R123 found staff role management forwarding the staff-record UUID to
a route that reads and writes `profiles.id` / `user_roles.user_id`. Ordinary
provisioning generates `staff.id` independently, so the role inventory appeared
empty and every replacement failed for real staff accounts.

**Enforced by:**
`apps/portal/src/tests/components/staff/StaffTable.test.tsx` and
`apps/portal/src/tests/components/staff/ManageRolesDialog.test.tsx`.

### INV-CONTRACT-022 — Application enums MUST fit their database CHECK vocabulary

**Applies to:** backend, portal, flutter, edge, and database migrations

**Normative:** Every value accepted or emitted by an application enum that is
persisted into a CHECK-constrained column MUST be a member of the applied
database CHECK vocabulary. All equivalent clients, DTOs, OpenAPI contracts, and
writers MUST use the same canonical mapping. A desired new value requires the
schema migration and every contract consumer in the same deployable change;
until then it MUST be rejected or truthfully mapped before persistence.

**Falsified by:** a receipt dialog and DTO accepting `rejected` or `flagged`
when the applied `payments.status` CHECK admits neither value.

**Why:** R123 found receipt actions that passed client and DTO validation but
could only terminate as database constraint failures.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/dto/verify-receipt-status.dto.spec.ts` and
`apps/portal/src/tests/components/fees/ReceiptVerificationDialog.test.tsx`.

### INV-CONTRACT-023 — A structured success response MUST publish its schema

**Applies to:** backend finance page, report, statistics, and payment-plan
operations consumed by strict clients or generated SDKs

**Normative:** Every successful HTTP response that clients consume as a
structured object, array, or page MUST name a concrete OpenAPI schema matching
the emitted wire envelope. A description-only success response MUST NOT leave a
generated client with `void`, `unknown`, or an invented local shape. Every
selectable `oneOf` or `anyOf` branch MUST independently resolve to a concrete
shape; one valid alternative MUST NOT conceal a free-form or purely recursive
alternative. An `allOf` composition is concrete when at least one constituent
independently constrains the wire shape, while a reference graph that only loops
back to itself is not concrete.
Nullable scalar properties MUST retain their actual wire scalar type, format,
and required-versus-optional semantics; a TypeScript union reflected as an
unconstrained OpenAPI object is not a faithful response contract.

**Falsified by:** an authoritative paged endpoint emitting
`{ data, meta:{ total, limit, hasMore, nextCursor, generation } }` while its 200
OpenAPI response contains only a description and no schema; or a response using
`oneOf: [{ type: object }, { $ref: ... }]` so an unconstrained selectable branch
passes merely because its sibling is concrete.

**Why:** R124 made invoice and payment pages generation-bound and strict at the
portal boundary, but their controller decorators still published empty 200
responses, so the canonical OpenAPI/Dart contract could not represent either
page.

**Enforced by:** gate `[56]`, `scripts/check-openapi-response-schemas.mjs`,
enumerates every non-204 2xx OpenAPI response with corpus floors, exact
fingerprints, and positive/negative self-tests; existing omissions are a
shrink-only ratcheted debt set, with its maintenance transition proved by
`scripts/check-openapi-response-schemas.test.mjs`. Concrete response metadata for the repaired
finance page, report, statistics, and payment-plan operations is also proved by
`backend/src/finance/finance-http-response-contract.spec.ts` and
`backend/src/finance/finance-paged-response-contract.spec.ts`, then exported
through the independent OpenAPI freshness gate. Nullable-string source coverage
is checked by `backend/src/openapi-nullable-string-contract.spec.ts`; actual
nullable scalar export and preservation are checked by
`backend/src/openapi-nullable-response-export.spec.ts`.

### INV-CONTRACT-043 — A client-callable write MUST publish the schema of the row it echoes

**Applies to:** backend client-callable write endpoints whose success response
echoes a persisted row (for example POST /audit-logs)

**Normative:** A successful response that returns the row a client-callable
write persisted MUST name a concrete OpenAPI schema matching the emitted row.
A description-only success response MUST NOT leave a generated client without a
type for the record it just created.

**Falsified by:** a POST whose 201 response declares only a description while
the handler returns the Prisma row it stored.

**Why:** POST /audit-logs returned the raw audit_logs row with no published
schema, so the generated TypeScript and Dart clients could not type the record
they receive.

**Enforced by:** gate `[56]`, `scripts/check-openapi-response-schemas.mjs`,
enumerates every non-204 2xx response and fails a description-only success
response outside its shrink-only debt set; the POST /audit-logs decorator is
pinned by `backend/src/audit/audit-post-response-schema.spec.ts`.

### INV-CONTRACT-024 — A financial relation must remain one coherent authoritative cohort

**Applies to:** backend and edge finance reads, writes, pages, reports,
exports, aggregates, reconciliation jobs, and materializations

**Normative:** Every finance row and every related row used to authorize,
describe, aggregate, or mutate it MUST belong to one coherent authoritative
cohort. Tenant identity MUST agree across the base row and every relation;
organization identity MUST agree with the authoritative student's organization
when stored; invoice, payment, plan, refund, item, guardian, student, term, and
academic-year identities MUST agree wherever those relations coexist. A plain
foreign key or independently tenant-valid row is not sufficient proof of that
semantic identity. Before a single read, page, complete materialization,
aggregate, KPI, CSV, export, or reconciliation result can publish, its exact
base cohort MUST be selected by the requested scalar filters and the caller's
authoritative organization scope, and any row that fails the full relation
proof MUST fail the affected cohort closed in the same repeatable-read snapshot
or locked write transaction as the result. A valid-relation `WHERE` or `JOIN`
MUST NOT erase a poisoned tenant-owned base row and turn it into a plausible
partial result.

An invoice's stored paid amount, balance, and lifecycle MUST additionally
reconcile to its complete active monetary constituent cohort in that same
snapshot. That cohort includes table allocations, supported legacy direct or
metadata allocations, exact applied credit-note amounts, and every versioned
refund/dispute reversal that changes their net contribution. A constituent
excluded because its payment is deleted, non-crediting, foreign, malformed, or
otherwise ineligible MUST make the cohort fail closed; it MUST NOT remain in
the invoice sum as anonymous paid money. One captured payment or credit effect
MUST contribute through exactly one authoritative representation: overlapping
table, direct-link, and metadata representations MUST NOT be added twice or
accepted as independently valid constituents. An exact zero-total invoice is
coherent only when subtotal, discount, total, paid amount, and balance are all
zero and its status is exactly `draft`, `pending`, `overdue`, `paid`,
`cancelled`, or `refunded`; it can never accept positive cash.

The proof MUST be total over every stored JSON shape: scalar, array, object,
null, missing, and malformed text must deterministically produce a coherent or
incoherent result, never a PostgreSQL cast/key-enumeration exception. A JSON
numeric or UUID cast MUST validate type and lexical form inside the same
`CASE` expression that performs the cast; a preceding `AND`/`OR` predicate is
not a safety boundary because SQL does not guarantee Boolean evaluation order.
Likewise `jsonb_object_keys` and other shape-specific functions MUST receive a
shape-normalized value rather than relying on a sibling type predicate.

For a positive-total invoice, `paid` requires its paid amount to equal its
total; zero paid money MUST NOT be published as `paid`. Each invoice line MUST
carry a non-negative unit price and amount whose exact product agrees with its
positive whole-number quantity. Because the persisted legacy column is
nullable with a database default of one, a null quantity has exactly the same
meaning as an omitted quantity: one. A zero-price, zero-amount line MAY belong
to the exact zero-total cohort; one surface MUST NOT reject that representation
while another admits it.

**Falsified by:** accepting a tenant-valid term whose `academic_year_id`
contradicts its invoice; admitting an organization-B invoice or payment for an
organization-A student; accepting a guardian unrelated to the payment's
student, an invoice linked to a different student, or a cross-tenant item; or
silently undercounting any of those rows because a validity join removed it
before completeness was claimed.

**Why:** the finance integrity sweep found ordinary foreign keys and
ownership-only Prisma predicates that admitted same-tenant semantic poison,
while relation-scoped pages and totals could discard poisoned base rows before
counting. This could expose one school's student finance to another school or
publish a credible but incomplete ledger without crossing a tenant boundary.

**Enforced by:** the `finance-organization-scope.helper` authoritative
predicates, `finance-relation-integrity-preflight.helper` base-cohort checks,
generation-bound invoice/payment helpers, refund relation-identity guard, and
complete auto-match cohort; behavioral and mutation coverage in
`backend/src/finance/finance-organization-scope.helper.spec.ts`,
`backend/src/finance/finance-relation-integrity-preflight.helper.spec.ts`,
`backend/src/finance/invoice-list-generation.helper.spec.ts`,
`backend/src/finance/payments-export-generation.helper.spec.ts`,
`backend/src/finance/refund-relation-identity.helper.spec.ts`, and
`backend/src/finance/reconciliation-auto-match-cohort.helper.spec.ts`; legacy
alias coverage in `backend/src/financial/financial.service.spec.ts` and
`backend/src/financial/financial-payments.service.spec.ts`; and client
continuation enforcement in
`apps/flutter/test/features/payments/data/payment_api_invoices_test.dart`.

Service-role materializations additionally publish only fully decoded coherent
rows and envelopes: every money field is an exact decimal string and every RPC
or provider result passes a strict runtime decoder before use. The exact scalar
and authoritative organization cohort MUST be preflighted before a result is
published. Pages MUST be bounded keyset pages whose initial/continuation tuple
is exact and whose continuation is bound to a persisted generation. Every
allocation constituent MUST be locked, positive, relation-coherent, and sum
exactly to the payment it settles. Provider-confirmed cash that cannot pass that
proof is atomically quarantined, unlinked from poisoned allocations, and marked
`needs_review`; it remains operations-discoverable but is excluded from ordinary
analytics. Pure credit/effect paths fail and roll back. A replay or receipt may
acknowledge only a strictly decoded canonical settled or quarantined outcome,
never a status value or inferred completed row alone. These guarantees are
enforced by
`supabase/migrations/20260826090000_finance_relation_coherence_materializations.sql`,
`supabase/migrations/tests/r124_finance_relation_coherence.test.mjs`,
`supabase/functions/_shared/finance-relation-materialization.ts`,
`supabase/functions/_shared/finance-relation-materialization_test.ts`,
`supabase/functions/send-payment-reminder/soft-delete_test.ts`,
`supabase/functions/generate-receipt-pdf/receipt-authz_test.ts`,
`supabase/functions/generate-receipt-pdf/receipt-identity_test.ts`,
`supabase/functions/process-fee-reminders/index_test.ts`,
`supabase/functions/process-fee-reminders/invoice-pagination-ceiling_test.ts`,
`supabase/functions/process-fee-reminders/reminder-claim_test.ts`,
`supabase/functions/generate-pdf-report/finance-lifecycle_test.ts`,
`supabase/functions/generate-pdf-report/report-authz_test.ts`,
`supabase/functions/generate-pdf-report/report-query_test.ts`,
`supabase/functions/generate-pdf-report/report-ceiling_test.ts`,
`supabase/functions/_shared/mobile-money-settlement_test.ts`,
`supabase/functions/_shared/canonical-mobile-money-settlement_test.ts`,
`supabase/functions/airtel-webhook/notification-delivery_test.ts`,
`supabase/functions/mtn-webhook/notification-delivery_test.ts`,
`supabase/functions/mtn-webhook/notification-eligibility_test.ts`,
`supabase/functions/mpesa-webhook/settle-fee-payment_test.ts`,
`supabase/functions/stripe-webhook/fee-settlement-idempotency_test.ts`, and
`supabase/functions/stripe-webhook/financial-lifecycle-behavior_test.ts`.
Actual backend writer enforcement is also exercised without mocked Prisma
delegates by
`backend/src/finance/finance-writer-callgraph.postgres.integration.spec.ts`
under the isolated PostgreSQL 17 runner at gate `[17]`.

### INV-CONTRACT-025 — Every accepted query mode MUST affect the result or be rejected

**Applies to:** backend, portal, flutter, and generated API clients

**Normative:** A paged, filtered, sorted, or exported endpoint MUST either
implement every query mode it accepts and publishes, with deterministic
generation-bound semantics, or reject that mode at its runtime DTO boundary.
An endpoint MUST NOT inherit, document, or forward a `before`, `page`, `sort`,
filter, or date interpretation that its service ignores. The request DTO,
OpenAPI schema, generated clients, service query, result ordering, and
continuation cursor MUST describe one identical logical result.

**Falsified by:** an export route accepting `page` or `sort` while hardcoding
one order, accepting a browser-zone timestamp while filtering a tenant's
calendar date, or publishing a cursor whose generation does not bind the
requested filters.

**Why:** a complete payment export inherited generic pagination fields that
were never consumed, and its date range used client-local instants against a
database `DATE` column. The route could therefore return a credible but
different report than the request described.

**Enforced by:** gate `[53]` (`scripts/scan-query-contract-drift.mjs`), the
route-specific contract and behavior tests in
`backend/src/finance/dto/payments-export-query.dto.spec.ts` and
`backend/src/finance/payments-export-query.service.spec.ts`, and the
generation-bound export proof in
`backend/src/finance/payments-export-generation.helper.spec.ts`.

### INV-CONTRACT-026 — An expand migration MUST preserve the deployed writer contract

**Applies to:** database migrations used in rolling deployments

**Normative:** An additive/expand migration MUST leave the previously deployed
application's reads, inserts, updates, and explicit conflict targets valid
until a later contract migration can prove those instances have drained. New
ownership columns MAY remain nullable during that window only when a database
trigger derives and validates every legacy write, so no new unowned row can be
committed. A new uniqueness model MUST use compatible storage or another
staged shape when dropping the old unique object would invalidate deployed
`ON CONFLICT` SQL.

**Falsified by:** dropping a unique index still named by an old application's
`ON CONFLICT (columns)` statement; setting a new ownership column `NOT NULL`
before old inserts supply it; or keeping it nullable without a fail-closed
derivation trigger.

**Why:** The R124 takeover audit found the first boarding ownership migration
both made legacy warden inserts omit a required organization and dropped the
exact meal-plan conflict target used by deployed catering instances. Either
migration-first ordering would create an outage or unscoped data window.

**Enforced by:** legacy-write, trigger, nullable-expansion, and exact
`ON CONFLICT` compatibility coverage in the R123 boarding ownership suite,
which is pinned and executed by gate `[17]`
(`scripts/run-migration-regression-gate.sh`).

### INV-CONTRACT-027 — A published operation MUST have a supported success path

**Applies to:** backend controllers, OpenAPI, generated clients, portal, and
flutter

**Normative:** Every operation published by the production API contract MUST
have at least one authorized, runtime-valid request that can complete the
advertised effect in the deployed product. A known future capability whose
implementation unconditionally rejects every request MUST remain outside the
controller, OpenAPI document, and generated clients until it exists. A client
MUST expose only the currently supported workflow and MAY state the unavailable
boundary truthfully.

**Falsified by:** mounting and documenting a “sync” route whose only reachable
result after ownership validation is `501 Not Implemented`; generating client
methods for it; or rendering an enabled control that can only invoke that
unconditional failure.

**Why:** R124 found bank-account sync and transaction-history routes published
through OpenAPI and rendered as active portal capabilities even though no bank
provider, transaction store, or successful service path existed. The same
failure shape included a workerless enrollment-batch operation, platform
deployment and API-key operations that rejected every request, maintenance
configuration with no runtime consumer, editable rate-limit configuration not
read by the request throttler, and tenant API-key issuance without a request
authentication path. These surfaces appeared production-ready while they could
not complete their advertised effects.

**Enforced by:** runtime controller-metadata coverage in
`backend/src/finance/finance-bank-accounts.controller.spec.ts`,
`backend/src/misc/misc-batch-operations.controller.spec.ts`,
`backend/src/platform/platform-system.controller.spec.ts`, and
`backend/src/security/security-onprem.controller.spec.ts`; portal
capability-boundary coverage in
`apps/portal/src/tests/pages/finance/BankAccountsPage.test.tsx` and
`apps/portal/src/tests/routes/published-capability-truth.test.ts`; deterministic
OpenAPI regeneration at gates `[25]` and `[26]`; and generated Dart contract
parity at gate `[27]`.

### INV-CONTRACT-028 — Change hints MUST converge through one acknowledged authoritative loop

**Applies to:** portal, flutter, backend event consumers, and native push

**Normative:** A client process MUST use at most one durable event-feed poller
per authenticated principal and multiplex its hints to interested features.
Event and push payloads are routing/wake-up hints only: business state MUST be
read from the canonical authenticated API. A cursor may be acknowledged only
after affected active consumers complete authoritative reconciliation. The
prior cursor MUST survive malformed responses and failed transport or
reconciliation. A missing initial checkpoint and `resync_required=true` MUST
both run bounded authoritative reconciliation before the returned anchor is
persisted. Foreground resume, verified reconnect, and native push MUST wake the
same loop; known-offline and background state MUST pause it.

**Falsified by:** a poll or provider channel per conversation; installing a
message body from an event or push payload; checkpointing before a failed
message catch-up; accepting the first no-cursor anchor while an overlapping
initial fetch can miss its head; treating `resync_required` as an empty page;
or letting push maintain a separate business-data path.

**Why:** R124 found Flutter's conversation controller subscribing directly to
each Supabase `conversation_messages` channel. Besides bypassing NestJS, one
socket per visible conversation trusted provider rows as state and had no
durable cursor, cross-instance recovery, live authorization recheck, or proof
against the initial-fetch/subscribe gap. Replacing the URL alone would retain
the same loss and fan-out failure shape.

**Enforced by:** the direct-provider boundary guard in
`scripts/check-direct-db-calls.mjs` (gate `[8]`), the event-page,
acknowledgement, bootstrap, failure, pause/wake, and single-loop cases in
`apps/flutter/test/core/realtime/durable_event_feed_test.dart`, and the
message-hint authoritative-refetch cases in
`apps/flutter/test/features/messaging/providers/conversation_messages_realtime_test.dart`;
the complete Flutter suite is executed by gate `[40]`.

### INV-CONTRACT-032 — A published API MUST stay backward compatible with the released snapshot

**Applies to:** backend OpenAPI document, every released operation consumed by native apps

**Normative:** Native apps remain installed after a release, so the exported
OpenAPI document MUST remain backward compatible with the checked-in released
reference snapshot (`backend/openapi.released.json`). Relative to that
snapshot the current document MUST NOT: remove a path or an operation; remove a
2xx response; remove a field from a 2xx response schema; add a required request
body field, a required request body, or a required parameter; narrow an enum;
change a type or format; tighten a constraint (`maximum`, `minimum`, length,
item or property bounds, `pattern`, `nullable`) on a request or loosen one on a
response; remove a parameter or the security requirement; make a guaranteed
response field or response header optional; narrow an untyped request schema
(including a schema with no top-level `type` added under an unconstrained `{}`),
add or change a request `default`, add or edit `patternProperties`,
`propertyNames`, `if`/`then`/`else`, `dependentRequired` or similar structural
keywords, remove an operation-level or path-level `server`, change an OAuth2
`flows` object, or hide a header or parameter schema change by moving it under
`content`; change or remove
the `operationId` of a released operation (generated clients name their methods
from it); or add a value to a response enum (strict clients reject unknown
values). Union branches
are matched regardless of order. Additions (paths, operations, optional fields,
optional parameters, response fields, response codes) are allowed. A snapshot
refresh is a deliberate release act, never a side effect of a feature change.
An intentional break MUST be listed in `scripts/openapi-breaking-exceptions.json`
with the exact finding key, a descriptive reason, a clause id, a named approver
(a placeholder such as "pending" or "TBD" is not a name and MUST fail)
and an `expires` date (YYYY-MM-DD) that is not past and at most 180 days away; an
exception missing any of these, expired, or no longer matching a break is stale
and MUST fail.

**Falsified by:** deleting a released operation or response field and exporting
the new `backend/openapi.json` without a reviewed exception; making an optional
query parameter required; changing a field from integer to string; removing a
value from a released enum; or an exception entry with no reason, no clause id
or no matching break.

**Why:** A web deployment can be rolled forward at once, but a native build in
the field keeps calling the old contract. Freshness (the openapi-freshness export
check) only proves the file matches the code; it says nothing about whether the
code still honours what installed clients were built against.

**Enforced by:** gate `[63]`, `scripts/check-openapi-breaking.mjs`, which
compares `backend/openapi.json` with `backend/openapi.released.json`, pins the
snapshot by the `RELEASED_SHA256` constant (a snapshot edited without the pin
fails), applies the reviewed exceptions in `scripts/openapi-breaking-exceptions.json`, enforces
snapshot corpus floors, and carries a fixture-driven `--selftest` with a refused
and an allowed case for each rule above (request-side enum, property removal,
`additionalProperties:false`, `const`, `uniqueItems`, `multipleOf` and added
`oneOf` are refused; an exception key binds the break detail).
`scripts/check-openapi-breaking.test.mjs` (wired in gate `[63]`) holds the
mutation proofs.

**Limits:** The gate compares the wire schema only; behavioural changes behind
an unchanged schema need review under `docs/audit/VERIFICATION.md`. Release
procedure: refresh the snapshot with
`cp backend/openapi.json backend/openapi.released.json` in the release PR,
update `RELEASED_SHA256` in `scripts/check-openapi-breaking.mjs` to the new
`shasum -a 256` in the same reviewed change (a bare `cp` fails the pin check),
and clear the exceptions it makes stale.

### INV-CONTRACT-038 — A client-supplied scalar MUST be validated at the boundary, not inside a helper

**Applies to:** backend, `backend/openapi.json`, `packages/dart-sdk` (the
`GET /app/version-check` parameter contract is projected into both clients)

**Normative:** Every client-supplied query/path/header scalar whose value is
parsed, compared or branched on MUST be bound through a class-validator DTO
whose rule rejects malformed input with HTTP 400 before the handler runs. A
helper that parses client input MUST NOT be the first place it is validated: a
plain `Error` from a helper surfaces as HTTP 500, contradicting a documented
400. A missing required value MUST be rejected, not coerced to a default that
changes the decision (e.g. a missing app version treated as `0.0.0`). A value
advertised as an enum in OpenAPI MUST be enforced as that enum, and a
parameter that selects a fail-open default when omitted MUST be required:
`platform` on `GET /app/version-check` is required (`required: true` in
`backend/openapi.json` and the generated Dart SDK) and is one of `android|ios|windows|macos|unknown`
(the server lowercases it before validating, so any letter case is accepted;
the OpenAPI `enum` advertises the lowercase canonical form and the Dart SDK
documents it only in a doc comment, "Send lowercase"; the Flutter client always
sends lowercase). `platform` is not trimmed: surrounding whitespace is rejected.
`currentVersion` is `MAJOR.MINOR.PATCH` with exactly two `.` separators and
decimal components that carry no leading zero (`0` alone is valid, `01` is not),
and the whole value is at most `APP_VERSION_MAX_LENGTH` (32) characters
(`1.10.0`, `10.0.0` and `1.0.10` are valid; `1x2.3`, `1.2x3`, `01.2.3` and a
33-character value are not). Unknown query parameters are rejected. The route
sits behind the global throttler and its responses `400`, `429`, `500` (a
malformed or inconsistent `APP_VERSION_*`/`APP_STORE_URL_*` setting, a server
fault rather than a request fault) and `503` are all documented in OpenAPI with
the `VersionCheckErrorResponseDto` envelope.

**Falsified by:** `GET /app/version-check?platform=android&currentVersion=1.2`
returning 500 (or a missing `currentVersion` returning 200 with a forced
update), or `?platform=fridge`, an omitted `platform`, or a repeated
`platform`/`currentVersion` returning anything but 400, or a `currentVersion`
with a leading-zero component (`01.2.3`) or longer than 32 characters returning
anything but 400, a whitespace-padded `platform` (`' android'`, `'android\n'`)
returning anything but 400, or an unknown query parameter returning anything
but 400.

**Behaviour change (recorded):** before this clause the handler normalised
`platform` with `normalizePlatform`, so `linux`, `web` and an omitted `platform`
returned 200 with the fallback minimum version; they now return 400. The
OpenAPI declaration and the Dart SDK already declared `required: true` for
`platform`, and that is unchanged. `backend/openapi.json` adds `maxLength: 32`,
the `currentVersion` `pattern`, the typed 400 schema
`VersionCheckErrorResponseDto` and the lowercase-normalisation description. The
Dart SDK gains only doc comments and the error models (no `maxLength`, `pattern`
or enum); the runtime behaviour is what became stricter. A caller that relied on the
fallback must send `platform=unknown` explicitly.

**Why:** the public Flutter launch check read `currentVersion` as a raw
`@Query` string; `compareSemver` threw a plain `Error` for any non-strict
value, so malformed input produced a server error instead of the documented 400
and a missing value silently forced an update. Specs asserted only `toThrow`,
cementing the wrong layer.

**Current conformance proof:** `backend/src/app-version/app-version.integration.spec.ts`
(malformed, missing, over-long, wrong-separator and repeated `currentVersion`,
valid multi-digit components, and invalid, whitespace-padded, missing and
repeated `platform`, and unknown parameters, return 400 through the
production pipeline installed by `configureApp` in `app-setup.ts`, including its
`exceptionFactory`, with the documented failure envelope),
`backend/src/app-version/app-version.controller.spec.ts` (the rule that fires),
and `scripts/check-endpoint-dto-binding.mjs` (gate `[54]`), which checks ONLY
that the parameter binds to a class-validator DTO and that the global pipe keeps
its flags — it cannot see the required, enum, format, length, case-normalisation
or unknown-parameter rules. Those rules are enforced ONLY by the Jest specs above, so each of them is
`PROCESS`-controlled against deletion. The controller and helpers specs run
under `npm test`; `app-version.integration.spec.ts` is excluded from `npm test`
and runs only in `.github/workflows/backend-deploy.yml`, not in
`scripts/ci-local-gates.sh`, so rules proven only there are not checked
locally.

**Enforced by:** `scripts/check-endpoint-dto-binding.mjs` (gate `[54]`, binding
only), `backend/src/onboarding/invitations-status-filter.spec.ts` (an unknown
`GET /invitations` status answers 400 before the handler runs), and `PROCESS` — `.claude/agents/verification-gatekeeper.md`
(APP-VERSION QUERY RULE CONTROL, INV-CONTRACT-038) requires a reviewer to show
that removing each rule in turn (`@IsIn`, the lowercase `@Transform` and its
`typeof` guard, `@MaxLength`, `@Matches`, the `^` anchor, the `$` anchor, each
of the three `(0|[1-9]\d*)` leading-zero alternations, each of the three `\d*`
quantifiers and each of the two `\.` separators of `STRICT_VERSION`, and
an entry of `APP_VERSION_PLATFORMS`; also a `String(value)` substitute for the
`typeof` guard, an added `trim()`, `platform` made optional, and a whitelisted
extra query property that admits an unknown parameter) makes at least one of those specs fail, and
that moving the `@MaxLength` limit or `APP_VERSION_MAX_LENGTH` by one character
also fails, before this clause may be
recorded as conforming. No static gate detects a silently removed rule; that
residual is visible here rather than implied closed.

**Scope of the proof (recorded, not implied):** the Normative rule is
backend-wide, but its rule half is proven only for `GET /app/version-check`.
Elsewhere gate `[54]` proves binding alone, and it classes a keyed scalar such
as `@Query('limit') limit = 50` (`backend/src/platform/platform-system.controller.ts`
`getLiveActivityFeed`) as `COERCED_SCALAR`, which satisfies binding without any
required/enum/format rule. Those scalars (gate `[54]` reports the count as
`COERCED_SCALAR=`) are open conformance debt under this clause, not conforming
sites.

### INV-CONTRACT-033 — Health probes MUST bypass throttling only on exact GET paths

**Applies to:** backend HTTP health probes and request throttling

**Normative:** `GET /health`, `GET /api/health`, and `GET /api/v1/health` MUST
bypass request throttling so monitoring remains available during traffic
bursts. Every other method or path, including health-like prefixes and child
paths, MUST remain subject to the configured throttler.

**Falsified by:** throttling any of the three exact GET probes, or exempting a
non-GET request, a health-like path, or a child path from throttling.

**Why:** Health probes are the platform's availability signal during request
bursts, while broad prefix exemptions would let unrelated routes bypass their
configured abuse limits.

**Enforced by:** exact-path and method cases in
`backend/src/common/guards/app-throttler.guard.spec.ts`, which executes only in
the canonical backend run (`node scripts/canonical-backend-verification.mjs
run`). Gate `[28]` of `scripts/ci-local-gates.sh` only proves the verifier
itself (`scripts/canonical-backend-verification.test.mjs`) and never executes
the backend suite.

### INV-CONTRACT-031 — A soft-deleted row MUST be invisible to every backend read and write path of its model

**Applies to:** backend (Prisma `assessments` model; any model that adopts
`deleted_at` tombstones)

**Normative:** A row whose `deleted_at` is set MUST NOT be returned by, counted
by, aggregated by, updated by, or re-created through any backend read or write
path of its own model. The live-row predicate MUST be applied centrally to the
model's Prisma delegate, not per call site, and MUST preserve every tenant and
school predicate the caller supplied. A delegate `delete`/`deleteMany` MUST
become a live-row tombstone, and an operation that cannot honour the predicate
(`upsert`, whose create path would collide with the tombstoned primary key)
MUST be refused loudly. Reads of the model THROUGH OTHER models' relations are
not filtered; that is safe only because the delete precondition refuses to
tombstone an assessment that still has grades (counting tombstoned grades too),
so no live related row can point at a tombstoned assessment. A relation FILTER
that qualifies another model by assessment existence (`assessments: { some }`)
bypasses the proxy and MUST carry `deleted_at: null` itself. RLS does NOT
filter `deleted_at`: the backend is canonical and Prisma uses `service_role`,
which bypasses RLS, so the predicate cannot be delegated to the database.

**Falsified by:** a bare `prisma.assessments.findMany()` that returns a
tombstone; a delegate call that drops the caller's `tenant_id`; `upsert` on a
tombstoned id raising a raw primary-key violation; a delete path that
tombstones an assessment which still has grades; a client constructed without
the proxy.

**Why:** Tombstoned assessments were readable and editable through paths that
forgot a per-call `deleted_at` filter, and the guard script enforced the proxy
with no written clause behind it.

**Enforced by:** the central Prisma proxy `applyAssessmentSoftDelete` (applied
in the `PrismaService` constructor), whose presence and shape are checked by the
schema-deps guard
`scripts/check-applied-schema-deps.mjs` at gate `[43]` (mode-independent; ledger scope per INV-CONTRACT-008 / OWNER-2026-11-08-LOCAL; `assessmentPrismaProxyIsGuarded` and its
selftest, which refuses an unwrapped client and a bare unproxied
`PrismaClient`); the same gate also holds the pending-migration file-existence check: every
`PENDING_MIGRATION` value in the backend pending-schema helper must name a file
present in `supabase/migrations/` (selftest: a bogus name fails, the real set passes), because
the canonical backend run mounts only `backend/`; and the specs
`backend/src/assessments/assessment-soft-delete.proxy.spec.ts`,
`backend/src/assessments/assessment-soft-delete-reads.spec.ts`,
`backend/src/assessments/assessment-soft-delete-index.spec.ts` and
`backend/src/assessments/assessment-delete-guard.spec.ts`, plus the relation-filter
case in `backend/src/hod/hod-analytics.service.spec.ts`; and the migration-index
test `scripts/assessment-soft-delete-migration.test.mjs`, run at gate `[6]` of
`scripts/ci-local-gates.sh`.


---

## INV-CONC — two writers, one truth

### INV-CONC-001 — Only the database may serialize

**Applies to:** backend, edge

**Normative:** Where two concurrent requests could
both read, both decide and both write, correctness MUST come from the database —
a unique index, a compare-and-set `UPDATE`, or a serializable transaction. An
application-level check-then-act MUST NOT be relied on, and adding a second
application-level check does not fix the first.

For feature-02 defined assessment grade drafts (BP-ASSESSMENT-DEFINE-001 /
BP-GRADE-DRAFT-001), the append transaction MUST lock the same school row as
definition supersede before re-reading the current definition version. A version
different from the loaded target MUST refuse with `GRADE.SCALE.CHANGED`, even
when the maximum is unchanged. The mark MUST be validated against the maximum
read under that lock, which is held through commit. Bulk draft confirmation
MUST use the same serialization boundary before computing its changes.
These locked grade writes MUST use READ COMMITTED so the re-read after waiting
for supersede observes its committed version rather than a pre-wait snapshot;
the existing unique grade version key continues to arbitrate competing appends.

**Falsified by:** a read, a
branch on its result, and a write, with no DB-level arbiter between them.

**Why:** Seen 15+ times: application check-then-act sequences admitted two
winners under concurrency, duplicating durable records or losing one user's
decision even though every sequential unit test passed.

**Enforced by:** `backend/src/users/user-role-membership-transaction.helper.spec.ts`
requires the database advisory lock to resolve before entering the membership
decision, rejects a failed lock without entering it, pins Serializable isolation,
and interleaves grant/deprovision through the same lock key.

**Supporting regression evidence:** The following existing suites and helpers
describe additional boundary coverage; they are not all recognized as wired
checks by the traceability collector.
Database-arbitrated fee-catalog writes
and manual invoice-payment claims are covered by behavioral and mutation cases
in `backend/src/financial/financial-fee-structure-ops.helper.spec.ts` and
`backend/src/finance/manual-payment-idempotency.spec.ts`. The cross-writer
advisory-lock contract between a Nest-compatible transaction and the provider
settlement RPC is exercised on two independent connections by
`supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs`, using
the self-provisioning PostgreSQL 17 runner collected by gate `[17]`. That
runner's full-schema production call-graph suite additionally races manual
payment replay and canonical M-Pesa settlement, asserts one durable effect, and
proves a late multi-invoice conflict rolls the enclosing transaction back. A
communication-recipient attachment is serialized against send/delete by a
tenant- and sender-scoped parent-row lock, with an interleaving proof in
`backend/src/communication/communication-recipient-attach.helper.spec.ts`.
Profile consent and notification-preference consent writes merge `profiles.consents`
in one jsonb statement (`backend/src/users/users-consent-merge.helper.ts`); two
concurrent writes keeping both keys are covered by
`backend/src/users/users-consent-and-scope-convergence.spec.ts`.
The provider-neutral subscription reservation uses the same tenant finance
advisory lock and invoice row lock for Stripe and M-Pesa, with behavioral proof
in `backend/src/finance/subscription-collection-reservation.helper.spec.ts`.
Direct attendance-entry and bulk-entry writes check class assignment inside the
Serializable unit that performs the write, with a revoke-before-commit proof in
`backend/src/attendance/attendance-direct-entry-race.spec.ts`.
These are boundary-specific checks, not a repository-wide check-then-act sweep.
Transport custody and authority-lock serialization (release versus report,
boarding versus ending a seat, mixed captures, the FOR SHARE authority lock) is
proven on real PostgreSQL by
`supabase/migrations/tests/bpa_transport.postgres.test.mjs`, collected by the
same gate `[17]` runner under `BPA_TRANSPORT_POSTGRES_TEST_FLOOR`. The
escalation and seat/reassignment unique-key serialization (one escalation per
incident, one seat per learner and trip, one row per intent id, and the seat
row lock that makes concurrent re-seats wait) is ALSO proven on real PostgreSQL
with two interleaved sessions in that same file, as well as single-session on
the portable PGlite runner by
`supabase/migrations/tests/bpa_transport.test.mjs`. The schema defines no
unique key limiting one ended seat to a single re-seat under different intent
ids; that case is serialized by the row lock only and the application decides
the second outcome.

### INV-CONC-002 — An idempotency marker MUST precede the effect it guards

**Applies to:** backend, portal, edge

**Normative:** A dedup or idempotency
record MUST be durable **before** the effect it protects, so a retry cannot
repeat the effect. An effect whose audit or tracking record fails to persist
MUST NOT be acknowledged as successful to a retrying caller. A client helper
MUST propagate an unavailable reservation check or record operation; it MUST NOT
synthesize `executed: false` after a failed check or swallow a failed record as
non-critical.

**Falsified by:** a marker written after a send/charge; a 200
returned after a tracking write failed; a failed check returned as permission to
proceed; or a failed record hidden from the workflow that performed the effect.

**Why:** M-Pesa acknowledged captured payments whose anomaly record was lost, so
the provider stopped retrying and the record was gone. R122 also found the
portal's generic payment helper explicitly failing open on both halves of the
contract.

**Enforced by:** the pending/failed-reservation case in
`backend/src/finance/subscription-stripe-payment.service.spec.ts` requires zero
provider calls until durable reservation succeeds, including rejection without
handoff. Moving provider contact before reservation fails the check. Behavioral
reservation/finalization cases in
`backend/src/finance/finance-idempotency.service.spec.ts`, generic durable
reservation/completion/indeterminate cases in
`backend/src/common/interceptors/idempotency.interceptor.spec.ts`, and
resolved-error cases in
`apps/portal/src/tests/lib/database/transactions.test.ts` preserve the repaired
backend and portal instances. Single-create enrolment writes its CREATE audit in
the same serializable transaction as the row, so a failed audit rolls the create
back: `backend/src/enrollments/enrollment-create-audit.spec.ts`. Subscription provider reservation, exact
compare-and-set handoff, callback-alias recovery, and rejection-only release are
exercised by
`backend/src/finance/subscription-collection-lifecycle.helper.spec.ts`,
`backend/src/finance/subscription-stripe-payment.service.spec.ts`, and
`backend/src/finance/subscription-mpesa-payment.service.spec.ts`. These protect
the named marker/effect boundaries; a cross-surface audit remains necessary.
The onboarding invitation acceptance audit is written inside the grant
transaction and its failure is refused, as exercised by
`backend/src/onboarding/onboarding-invitation-acceptance-integrity.spec.ts`.

loop. Finance fee-reminder batches carry no duplicate queued claim key, and a
platform subscription-invoice resend replays its completed operation key
instead of sending again, as proved by
`backend/src/finance/finance-adjudication-writes.spec.ts`.

### INV-CONC-003 — supabase-js resolves with an error; it never throws

**Applies to:** `supabase/functions`

**Normative:** Every edge-function
`.insert()/.update()/.upsert()/.delete()/.rpc()` whose loss would leave money,
auth, entitlement or notification state inconsistent MUST make its resolved
result observable and check `{ error }` before acknowledging success. A
`try/catch` around the call is not a substitute because supabase-js resolves the
failure rather than throwing it.

**Falsified by:** an edge-function mutation the
scanner classifies `UNCHECKED`, or a mutation that can be changed from checked
to discarded without making the scanner's behavioural proof fail.

**Why:** a
`try/catch` around supabase-js catches nothing, so the surrounding code reads a
failure as a confident, wrong fact.

**Enforced by:**
`scripts/scan-edge-unchecked-writes.mjs` (gate `[45]`), invoked locally by
`scripts/ci-local-gates.sh` and in CI by `.github/workflows/gate-integrity.yml`;
its fail-closed classifier proof is
`scripts/scan-edge-unchecked-writes.test.mjs` as required by INV-VERIFY-001.
**Scope note:** Backend and client supabase-js calls share the runtime semantic,
but this scanner does not inspect those trees. Their write and SELECT handling
must be covered by a separate clause/enforcement path before being claimed
mechanically closed; this clause makes no such claim.

### INV-CONC-004 — A write MUST delete only the child rows its request addresses

**Applies to:** backend

**Normative:** A write that replaces a child set MUST
delete only the rows the caller's request actually addresses. A partial update
MUST NOT erase authored child rows the request never mentioned, and MUST NOT
overwrite surviving child attributes with hardcoded defaults. Where a parent's
DELETE path refuses because a child set is unrecoverable, no UPDATE path on that
parent may erase that set unguarded. A genuinely one-to-one relation MUST be
enforced by a database unique index (INV-CONC-001), not an application-side
delete-all.

**Falsified by:** a `deleteMany` keyed only on the parent, followed
by a `create` of a single row with literal defaults.

**Why:** R121 — editing a
course deleted every `program_courses` link for it and recreated ONE, hardcoded
to year_level 1 / semester 1, destroying authored curriculum placement across
every programme that used the course.

**Enforced by:** `backend/src/academic/course-program-link-preservation.spec.ts`
exercises the production course-update helper against existing authored links
and a newly addressed programme. It rejects deletion of unrelated links and
resetting an existing link's year, semester or core status. Reintroducing the
parent-only `deleteMany` makes both preservation cases fail.

### INV-CONC-005 — A client SDK resolved failure MUST be observed

**Applies to:** portal, marketing

**Normative:** A Supabase Auth or Edge
Functions client call whose failure changes authentication, delivery, metering,
entitlement, or other user-visible state MUST inspect its resolved `{ error }`
before treating the call as a success, an intentional absence, or a completed
no-op. A `.catch()` or surrounding `try/catch` is not error handling for an SDK
path that resolves its ordinary failures.

The detector's relevant-call floor MAY contract only through its supported
`--update` path in the same live scan that proves the production source-file
floor did not shrink, every relevant call is observed, no unknown SDK method
spelling exists, and the current SDK method inventory matches its recomputed
content digest. Directly lowering the stored call count is not conformance.

A production source-file floor MAY contract only through
`--update --reviewed-deletions REV`. REV is a reviewed ancestor of HEAD, both
surface trees match HEAD exactly, and the detector itself lists the production
sources REV holds and HEAD does not. The contraction must be fully explained by
that list, and the same live scan must hold zero unchecked, added or unknown
sites with the exact method inventory digest. The revision, the deleting commits
and the reason are recorded in `docs/audit/findings/verification-log.md`.
Directly editing a stored source floor is not conformance.

**Falsified by:** discarding the
result of `refreshSession()`; attaching only a promise rejection handler to
`functions.invoke()`; or destructuring Auth data without its error and returning
before correctness-relevant work is recorded; or lowering the detector's call
floor after deleting source, while unchecked/unknown sites remain, or against a
stale method-inventory digest; or contracting a source-file floor by more than
the files a reviewed ancestor revision holds and HEAD lost; or a detector that
sees no calls passing while a production source still holds one.

**Why:** R122 found a revoked
refresh token reported as refreshed, failed analytics delivery with an
unreachable diagnostic, and metered operations that silently skipped their usage
increment during an Auth service failure.

**Enforced by:**
`scripts/check-browser-supabase-resolved-errors.mjs` with the identity-bound
zero-debt ratchet in
`scripts/.browser-supabase-resolved-errors-baseline` (gate `[45a]`); a relevant
call population that grows past its recorded floor fails until `--update`
records it. Since ADR-005 both surfaces record zero relevant calls, and
`scripts/check-browser-supabase-zero-witness.mjs` (gate `[45a]`) proves that
zero independently: its own file walk and plain-text search fail the gate when
the detector reports zero while an Auth or Functions call, namespace alias or
Supabase client import exists in production sources. Plus the
behavioral resolved-error cases collected by the Portal Vitest suite, including
`apps/portal/src/tests/contexts/AuthContext.test.tsx`,
`apps/portal/src/tests/lib/analytics.test.ts`, and
`apps/portal/src/tests/lib/rate-limiting/rateLimitService.test.ts`.

### INV-CONC-006 — A durable client mutation MUST have one truthful lifecycle

**Applies to:** flutter, backend

**Normative:** An offline-mandatory mutation
MUST be durably staged before its first fallible network effect and remain bound
to the tenant and user captured at that commit point. It MUST be retired only
after a confirmed matching canonical effect or a rejection definitive for that
captured owner. Indeterminate outcomes MUST remain recoverable and be reconciled
by stable identity; a committed mutation MUST hand off to the local read model
before its last local representation is removed; and every retained terminal
failure MUST have a production-reachable correction, replacement, export, or
confirmed discard path. A disposable worker MUST NOT retain the only authority
needed to operate the durable queue after that worker stops.

**Falsified by:**
performing a POST before the outbox write; deleting a staged message on 401;
acknowledging an unequal natural-key collision as replayed; removing an
operation before its canonical row reaches the read model; leaving failed rows
with retry-only UI; or a stopped worker leaving a live coordinator that no
isolate can retire.

**Why:** R123 found each lifecycle break across grades,
messaging, clinic, security, and the shared queue. They could lose an authored
effect, duplicate it under a replacement account, hide it after success, or
permanently disable future offline work.

**Enforced by:**
`apps/flutter/test/core/offline/background_sync_test.dart`,
`apps/flutter/test/core/offline/sync_indeterminate_reconciliation_test.dart`,
`apps/flutter/test/core/offline/sync_queue_isolate_lock_test.dart`,
`apps/flutter/test/core/offline/sync_status_banner_test.dart`,
`apps/flutter/test/features/messaging/data/message_offline_queue_test.dart`,
`apps/flutter/test/features/security/incident_save_service_test.dart`,
`apps/flutter/test/features/security/security_providers_test.dart`, and
`backend/src/sync/sync-upsert.service.spec.ts` plus
`backend/src/common/interceptors/idempotency.interceptor.spec.ts`.

### INV-CONC-007 — Ordered and aggregate intent MUST remain the authored intent

**Applies to:** flutter, backend

**Normative:** Mutations in an ordered stream
MUST use a persisted monotonic sequence allocated under the durable queue's
serialization boundary; mutable wall time and random identifiers MUST NOT define
authored order. Coalescing MUST retain a distinct successor whenever replay
equality depends on its predecessor. A logical aggregate edit MUST commit
through one database transaction and one exact aggregate version fence, not
independent child writes whose interleaving can produce a state authored by
nobody.

**Falsified by:** a clock correction reversing queued messages; a later
live send overtaking an earlier queued send; replacing a base-less grade create
with a newer edit; or attendance status buckets committing a hybrid roster.

**Why:** R123 found each shape in Flutter. In all four, individually successful
requests composed into a final order or aggregate state no user submitted.

**Enforced by:** `apps/flutter/test/core/offline/sync_ordering_test.dart`,
`apps/flutter/test/core/offline/sync_queue_extended_dedup_test.dart`,
`apps/flutter/test/features/messaging/data/message_offline_queue_test.dart`,
`apps/flutter/test/features/attendance/screens/attendance_partial_commit_replay_test.dart`,
and `backend/src/sync/sync-upsert.service.spec.ts`.

### INV-CONC-008 — A replay identity MUST bind every effect-defining input

**Applies to:** backend, portal, flutter, edge

**Normative:** Reusing an
existing result as an idempotent replay is valid only when the durable identity
is bound to every input that defines the external or persisted effect. A request
with the same natural key or idempotency key but a different amount, recipient,
destination, period, or policy input MUST fail as a conflict; it MUST NOT be
acknowledged as the prior effect.

**Falsified by:** returning an existing fee
after its requested amount changed, or replaying a delivery key after the
rendered recipient or content changed.

**Why:** R123 found fee creation
reporting success for changed monetary terms, which then caused bulk billing to
use a price the operator did not submit.

**Enforced by:**
`backend/src/finance/fee-structures.service.spec.ts`,
`backend/src/finance/manual-payment-idempotency.spec.ts`,
`backend/src/finance/finance-payments-extra.service.spec.ts`,
`backend/src/common/interceptors/idempotency.interceptor.spec.ts`, and
`backend/src/finance/finance-reminder-delivery.helper.spec.ts` prove request-,
principal-, recipient-, and rendered-content-bound replay identities. The assessment create replay identity
is proven by `backend/src/assessments/assessment-create-collision.spec.ts`.

### INV-CONC-009 — Durable queue coordination MUST survive disposable workers

**Applies to:** flutter

**Normative:** Serialization authority for a durable
offline queue MUST be owned by a process-independent transactional primitive
whose lock is released when a worker process or engine dies. A named Dart port,
timer, in-memory lease, or disposable WorkManager Flutter engine MUST NOT be the
sole authority on the production queue path. Foreground and background engines
MUST serialize the complete durable read-modify-write through the same SQLite
transaction.

**Falsified by:** stopping a headless Flutter engine leaves a named
coordinator that prevents later enqueue, claim, completion, or recovery; or
independent foreground and background database connections enter the queue
critical section concurrently.

**Why:** R123 found a stopped WorkManager engine
could leave the secure-storage queue permanently addressed to a dead `SendPort`
until the Android process was restarted.

**Enforced by:**
`apps/flutter/test/core/offline/sync_queue_sqlite_lock_test.dart` exercises the
production queue lock through independent SQLite connections and proves that the
legacy isolate coordinator is not consulted;
`apps/flutter/test/core/database/app_database_migration_test.dart` proves an
existing v1 installation receives the process-independent mutex table during
the real v4 upgrade rather than only on a fresh install (gate `[40]`).

### INV-CONC-010 — One submitted user intent MUST remain single-flight

**Applies to:** portal, flutter

**Normative:** From the first fallible stage of
a user-triggered mutation chain until its final stage settles, the initiating
control MUST remain single-flight and expose one pending lifecycle. An
intermediate stage completing MUST NOT re-enable submission while a later
dispatch is still pending. This UI guard does not replace server-side
idempotency where retries can repeat an external effect.

**Falsified by:** a
create-and-send flow whose button becomes enabled after the draft and recipient
writes finish but before the send request resolves.

**Why:** R123 found
communication submission re-enabled during final dispatch, allowing a second
draft and delivery chain to start from the same composed input.

**Enforced by:**
behavioral coverage in
`apps/portal/src/tests/components/communication/CommunicationDialog.test.tsx`.

### INV-CONC-011 — Deterministic provisioning refusal MUST precede remote identity effects

**Applies to:** backend, edge

**Normative:** Every deterministic field, role,
destination, date, and policy condition needed to provision an identity MUST be
validated for the complete request before the first Auth or provider effect; a
later malformed row MUST NOT be discovered only after earlier rows have already
committed.

**Falsified by:** parsing a supplied hire date only while constructing
the staff insert after Auth, profile, role, and public-user rows already
committed.

**Why:** R124 found malformed staff dates and later malformed batch
rows stranding role-bearing identities created earlier in the same import.

**Enforced by:**
`supabase/functions/_shared/import-row-validation_test.ts` and
`supabase/functions/bulk-import-execute/pre-effect-validation_test.ts`.

### INV-CONC-014 — An indeterminate provider mutation MUST remain non-repeatable

**Applies to:** portal, flutter, backend, edge

**Normative:** When a remote
provider accepts a mutation request but its final result is processing, unknown,
or lost to a transport timeout, the initiating surface MUST preserve an
indeterminate state and MUST NOT permit the same intent to be submitted again
until an authoritative provider or backend reconciliation proves a terminal
outcome. A client-side single-flight guard supplements, but does not replace, a
server idempotency key or durable reservation.

A syntactically successful but unusable provider response, an unknown provider
status, or an idempotency conflict that proves a prior request may exist is also
indeterminate. The durable reservation MAY be released only when an exact
provider rejection proves that this generation created no remote effect; a
generic 4xx classification MUST NOT serve as that proof.
Malformed provider error fields MUST NOT be coerced into definitive no-effect
evidence. A non-Error rejection MUST retain the reservation and surface a typed
indeterminate outcome, not escape as a raw scalar or object.

**Falsified by:** re-enabling a
card-payment button when `confirmCardPayment` returns `processing`, allowing a
second PaymentIntent for a charge the provider may still settle.

**Why:** R123
found the portal treating an ambiguous Stripe confirmation as a terminal error
and reopening submission, making duplicate financial effect possible.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/payments/StripeCardForm.test.tsx`. Platform
subscription initiation additionally proves that ambiguous Stripe and M-Pesa
dispatches retain their durable row in
`backend/src/finance/subscription-stripe-payment.service.spec.ts` and
`backend/src/finance/subscription-mpesa-payment.service.spec.ts`; explicit
rejection versus generic 4xx, malformed 2xx, idempotency conflict, and transport
ambiguity are classified in
`backend/src/finance/subscription-stripe-provider.helper.spec.ts` and
`backend/src/finance/subscription-mpesa-provider.helper.spec.ts`.

### INV-CONC-015 — Every replayable entity MUST have conflict evidence

**Applies to:** offline-created or offline-updated records

**Normative:** Every
mutable entity admitted to an offline replay queue MUST have a tenant-authorized
server read/version or transactional precondition capable of detecting a
concurrent server mutation. If that evidence cannot be obtained, replay MUST
fail visibly and MUST NOT silently treat the record as conflict-free.

**Falsified by:** returning `null` for an unsupported queued table and proceeding
with replay, or queueing a table with no authorized conflict contract.

**Why:** Treating an unknown version as "no conflict" lets a delayed offline
write overwrite a newer server decision without either participant seeing the
loss.

**Enforced by:** `backend/src/sync/sync-conflict-read.service.spec.ts` and
`apps/portal/src/tests/lib/offline/no-offline-queue.test.ts`. The portal admits
no replay queue under FIRST_SCHOOL_PORTAL_V1 (LB-18), so the native Drift queue
enforces this clause through `apps/flutter/test/core/offline/sync_queue_conflict_resolution_test.dart`.

### INV-CONC-016 — Durable replay failures MUST remain recoverable

**Applies to:** offline/sync queues

**Normative:** Failed and conflicted durable
operations MUST remain individually visible after reload, including the stored
conflict payload needed to resolve them, until the user retries, resolves, or
explicitly discards each operation.

**Falsified by:** loading only pending rows
into a recovery panel, or keeping the sole conflict payload in component memory.

**Why:** A reload, crash, or long offline interval otherwise erases the only
evidence needed to retry or reconcile a rejected operation, converting a
visible conflict into silent data loss.

**Enforced by:** `apps/portal/src/tests/lib/offline/no-offline-queue.test.ts`. The portal admits
no replay queue under FIRST_SCHOOL_PORTAL_V1 (LB-18), so the native Drift queue
enforces this clause through `apps/flutter/test/core/offline/sync_queue_extended_persistence_test.dart`
and `apps/flutter/test/core/offline/sync_queue_conflict_resolution_test.dart`.

### INV-CONC-017 — One coherent multi-target decision MUST commit coherently

**Applies to:** a single user confirmation that changes multiple persisted
targets

**Normative:** The authoritative mutation MUST either commit every
validated target atomically or return an exact, displayed partial outcome; a
client loop of independently committed mutations MUST NOT stand in for atomic
intent. The confirming dialog MUST wait for the authoritative result before it
closes.

**Falsified by:** failure on target N leaving targets 1..N-1 committed
while the form closes as if the decision succeeded.

**Why:** A single confirmation communicates one user intent. Independent client
writes can commit a prefix of that intent and then hide the partial result,
leaving persisted targets in a state the user never approved.

**Enforced by:**
`backend/src/parents/parents-consent-batch.helper.spec.ts`,
`backend/src/enrollments/enrollment-promotion-claim.spec.ts`, and
`apps/portal/src/tests/hooks/useParentalConsent.test.ts`.

### INV-CONC-018 — Retryable partial batches MUST preserve item identity

**Applies to:** portal, flutter, backend, edge

**Normative:** A retryable
multi-item mutation whose authoritative result can be partial MUST preserve one
typed outcome for every requested item, including its stable request identity,
success or failure state, and a safe failure reason. The initiating workflow
MUST remain open after a partial result, display the failed identities durably,
retain exactly those items as the retry scope, and MUST NOT announce or audit
the whole request as committed. A response that reports failures without their
identities MUST fail closed.

**Falsified by:** reducing a batch response to
success/failed counts, closing the dialog when any item failed, clearing the
selection after partial commit, or inferring failed identities from response
position.

**Why:** R124 found enrollment, promotion, and invoice batches
discarding the failed student/enrollment identities and presenting the
partially committed request as completed.

**Enforced by:** behavioral coverage
in `apps/portal/src/tests/components/students/BulkEnrollDialog.test.tsx`,
`apps/portal/src/tests/components/students/PromoteStudentsDialog.test.tsx`,
`apps/portal/src/tests/components/fees/BulkInvoiceDialog.test.tsx`,
`apps/portal/src/lib/api/enrollments/core.test.ts`, and
`apps/portal/src/tests/lib/api/financial.test.ts`.

### INV-CONC-019 — Snapshot replays MUST prove and atomically consume their base version

**Applies to:** every offline or delayed mutation that replays a non-commutative
snapshot of an existing aggregate

**Normative:** A replay that can replace
existing state MUST carry the authoritative version last observed by its
author. The server MUST reject an absent or stale base and MUST consume an
accepted base with a database compare-and-set in the same transaction as every
child write. Every authoritative child-write path MUST advance that aggregate
version. A create with a natural identity MUST be database-arbitrated; its
loser MUST return or expose the winning snapshot without applying the losing
payload. A client receiving that conflict MUST quarantine the durable local
snapshot beside the server snapshot for explicit resolution.

**Falsified by:**
treating a missing base as overwrite permission; checking a version before an
unconditional update; changing attendance entries without advancing their
record version; dropping a queued operation after HTTP 409; or allowing two
class/date creates to bypass the unique winner.

**Why:** R124 found that the PWA
queued existing attendance registers with a fresh id and no
`_base_updated_at`, while the backend treated missing versions as opt-in
last-write-wins. A stale full roster could therefore overwrite a teacher's
intervening marks without opening either conflict UI.

**Enforced by:**
`backend/src/sync/sync-attendance-version-race.spec.ts`,
`backend/src/attendance/attendance-record-version.helper.spec.ts`,
`apps/portal/src/tests/hooks/useAttendanceConflicts.test.ts`,
`apps/flutter/test/core/offline/sync_attendance_create_replay_test.dart`, and
`apps/portal/src/tests/lib/offline/no-offline-queue.test.ts` (the portal admits no replay queue under FIRST_SCHOOL_PORTAL_V1, LB-18).

### INV-CONC-020 — Cross-system compensation MUST remain safe and repairable

**Applies to:** account provisioning across Supabase Auth and tenant domain
records

**Normative:** Before compensation removes any freshly provisioned domain
identity, it MUST durably record the exact tenant, Auth identity, and created
resource set, then prove the Auth identity is non-loginable. Every resolved or
thrown failure MUST leave that repair record unresolved. A production-reachable,
bounded worker MUST retry unresolved records, repeat the non-loginable proof,
tenant-scope every domain deletion, remove Auth before its dependent account
rows, and resolve the record only after every selected artifact is absent.

**Falsified by:** deleting a student or staff row before a successful Auth ban;
treating a resolved Supabase Auth error as cleanup success; recording cleanup
only after a destructive step; leaving unresolved repair records with no
production consumer; using an unscoped domain delete; or resolving the record
while any selected cleanup step failed.

**Why:** R124 found that failed fresh staff and student provisioning could
delete the domain child and then encounter an Auth deletion error, leaving a
loginable, email-occupying identity with no corresponding staff or student
record. The audit row provided visibility but had no reconciler.

**Enforced by:** behavioral ordering and resolved-error coverage in
`supabase/functions/_shared/provisioning-rollback_test.ts`,
`supabase/functions/bulk-import-execute/staff-rollback_test.ts`,
`supabase/functions/bulk-create-users/student-rollback_test.ts`,
`backend/src/queues/provisioning-cleanup.service.spec.ts`, and
`backend/src/queues/job-queue.controller.spec.ts`.

### INV-CONC-021 — Provider lifecycle callbacks MUST advance monotonically

**Applies to:** backend and edge provider callbacks

**Normative:** A provider callback MUST update a tracked operation only when it
advances the authoritative lifecycle or adds a previously absent fact. A stale,
duplicate, or lower-ranked callback MUST be acknowledged without regressing
status, clearing delivery/failure facts, or being reported as a persistence
failure. An unmatched authenticated callback MUST be durably retained for
reconciliation before it is acknowledged.

**Falsified by:** changing `delivered` back to `sent`, clearing `delivered_at`
on a redelivery, returning 503 merely because a valid callback matched no live
mapping, or acknowledging that unmatched callback without a durable record.

**Why:** R124 found out-of-order WhatsApp callbacks overwriting newer delivery
state and permanently retrying valid provider events whose send mapping was
temporarily or permanently absent.

**Enforced by:**
`supabase/functions/whatsapp-webhook/status-persistence_test.ts` and
`supabase/functions/whatsapp-webhook/status-write-result_test.ts`.

### INV-CONC-022 — Security enrollment acknowledgement MUST survive ambiguity

**Applies to:** authentication-factor and security-credential enrollment

**Normative:** Before consuming a one-use enrollment ceremony, the server MUST
reserve a durable receipt that binds its exact owner, tenant, challenge, and
credential material. An identical retry after an ambiguous commit or response
MUST reconcile the authoritative credential and return the committed result;
a changed retry MUST NOT inherit that receipt. The client MUST retain and retry
the identical verification request before beginning a new ceremony.

**Falsified by:** consuming a registration challenge before any recovery record,
reporting a committed credential as failed after response loss, accepting a
different credential against the prior receipt, or replacing the exact request
with a fresh authenticator ceremony on the first ambiguous response.

**Why:** R124 found passkey registration consuming its challenge before the
credential insert and keeping no result receipt, making a successfully stored
credential unrecoverable when its response was lost and excluding it from every
fresh retry.

**Enforced by:**
`supabase/functions/webauthn-verify/registration-receipt_test.ts` and
`apps/portal/src/tests/lib/auth/passkey.test.ts`.

### INV-CONC-023 — One-use credential success MUST replay only its exact operation

**Applies to:** OTP, recovery-code, invitation-token, and one-use credential
verification

**Normative:** Before irreversibly consuming a one-use credential, the server
MUST reserve a durable single-winner receipt that binds the credential identity,
submitted secret digest, principal identity, and client operation identity. An
identical retry after response loss MUST reconcile and return the committed
success; a different operation or changed binding MUST NOT inherit it. The
consume predicate MUST recheck both unused and unexpired state.

**Falsified by:** marking an OTP used and then reporting an exact response-loss
retry as invalid; treating any later operation over the same OTP as the winner;
or consuming a row after it expired because expiry was checked only in an
earlier read.

**Why:** R124 found email OTP verification consuming `used=false` before its
HTTP acknowledgement while retaining no operation-bound result, so a lost 200
made a genuine verification indistinguishable from rejection.

**Enforced by:** behavioral and mutation coverage in
`supabase/functions/verify-email-otp/verification-receipt_test.ts` and wiring
coverage in `supabase/functions/_shared/otp-atomic-rate-limit-wiring_test.ts`.
The backend onboarding OTP consume predicate (unused and unexpired recheck at the
write) is exercised by `backend/src/onboarding/onboarding-otp-consume-storage.spec.ts`.
The ADR-012 F10 revoke-only session capability is the same contract on a
different credential: it binds the session aggregate, principal, provider
session and submitted capability digest at bind, consumes once, and replays the
committed `REVOKED` acknowledgement only to that exact binding, in
`backend/src/auth/native-session.spec.ts` with `F10_MUTATION` cases for its
consume predicate.

### INV-CONC-024 — Account provisioning MUST preserve durable step certainty

**Applies to:** every account-creation path spanning Supabase Auth, tenant
domain records, and setup-credential delivery

**Normative:** Before dispatching an Auth create or invitation, the
authoritative path MUST persist a payload-bound account attempt with a stable
reconciliation identity, normalized login identity, exact expected resource
set, and current step. The Auth mutation MUST carry that attempt identity in
the created user's metadata; reconciliation MUST require both normalized login
identity and the exact marker and MUST NOT adopt an unmarked same-email user.
Every stage change MUST be compare-and-set and durable before its external
effect. A canonical database mutation and its terminal attempt transition MUST
commit atomically where they share a database transaction. Setup delivery MUST
be an unresolved outbox before dispatch and replay with an account-stable
delivery key. Any indeterminate Auth, canonical-transport, setup-delivery,
compensation, or attempt-storage result MUST remain typed and retryable and
return its reconciliation identity; it MUST NOT be tallied, audited, or cached
as an ordinary completed row failure. A production-reachable bounded worker
MUST reconcile stale Auth dispatches with a complete bounded directory scan,
resume setup delivery, or delegate broad tenant-scoped cleanup to the
non-loginable-first compensation worker.

**Falsified by:** creating Auth before an attempt exists; reconciling solely by
email; finalizing a timed-out invite or setup send as failed; incrementing a
bulk-import failure tally for a backend 202 or lost response; committing tenant
rows separately from a terminal attempt transition; leaving `setup_pending`
without a consumer; using a random setup replay key; or resolving a capped Auth
directory scan as absence.

**Why:** R124 found bulk account writers with no durable pre-Auth attempt or
step resume, and found typed setup ambiguity collapsed into an ordinary cached
row failure with no reconciliation identity.

**Enforced by:** behavioral and wiring coverage in
`supabase/functions/_shared/provisioning-attempt_test.ts`,
`supabase/functions/_shared/canonical-provisioning_test.ts`,
`supabase/functions/bulk-create-users/canonical-student-provisioning_test.ts`,
`supabase/functions/bulk-import-execute/canonical-provisioning-wiring_test.ts`,
`backend/src/common/provisioning-saga.helper.spec.ts`,
`backend/src/staff/staff-core.service.spec.ts`,
`backend/src/guardians/guardian-import.service.spec.ts`,
`backend/src/queues/provisioning-attempt-reconciliation.helper.spec.ts`,
`backend/src/queues/provisioning-attempt-reconciliation.service.spec.ts`, and
`backend/src/queues/job-queue.controller.spec.ts`.

### INV-CONC-026 — Security interaction caps MUST reserve through a linearizable ledger

**Applies to:** authentication, verification, recovery, and unauthenticated
security ceremonies

**Normative:** Admission under an aggregate security interaction cap MUST charge
a durable, linearizable database counter or reservation before the protected
comparison, ceremony creation, or delivery. An expiring application-owner lease
MUST NOT arbitrate that cap: a worker that resumes after another worker has
reserved the final slot MUST be counted or refused, never admitted from its
earlier observation. Counter reads MUST prove their bounded result is complete
and every database error MUST fail closed. A provisional unit denied after a
concurrent increment MAY be atomically returned, but an ambiguous write MUST
remain charged rather than be guessed absent.

**Falsified by:** counting recent OTP attempts under a 30-second lease, allowing
that lease to expire, and letting the original owner perform its attempt after a
successor has consumed the last slot; treating a truncated counter page as the
whole window; or compensating an ambiguous increment in a way that can make the
authoritative total smaller than admitted actions.

**Why:** R124 found that the shared Edge identifier limiter expired and
reclaimed an unfenced owner between its separate count and reservation awaits.
A delayed original worker and its successor could therefore both consume the
same final OTP-send or verification-attempt slot.

**Enforced by:** delayed-owner, concurrency, completeness, transition, and
applied-DDL behavioral coverage in
`supabase/functions/_shared/identifier-rate-limit_test.ts`, plus real-handler
coverage in
`supabase/functions/send-verification-email/resend-limit_test.ts`.

### INV-CONC-030 — Creation eligibility MUST be arbitrated with the authoritative write

**Applies to:** backend, edge

**Normative:** A count-based entitlement, active-parent predicate, mutable
policy, or other eligibility condition that can change concurrently MUST be
locked and rechecked by the database in the same transaction that creates the
qualified row or relationship. A prior application read, a second unlocked
read, RLS, or a foreign key that proves only retained-row existence MUST NOT be
treated as that arbiter.

**Falsified by:** counting available student seats and then inserting outside
the lock transaction; or reading `students.deleted_at IS NULL`, performing
remote Auth effects, and later inserting `student_guardians` against the
soft-deleted row retained by its foreign key.

**Why:** R124 found concurrent Edge imports able to overrun the last purchased
student/staff seat and create a new parent relationship after the selected child
had been soft-deleted.

**Enforced by:** `backend/src/entitlements/tenant-seat-quota.helper.spec.ts`,
`backend/src/students/students.service.spec.ts`, and behavioral and mutation
coverage in `backend/src/guardians/guardian-import.service.spec.ts` and
`backend/src/boarding/boarding-warden.service.spec.ts`. Migration-first legacy
boarding writes are covered by the stale-preflight and trigger-lock proof in
gate `[17]`'s required R123 boarding ownership suite
(`scripts/run-migration-regression-gate.sh`), with a non-vacuity floor.

### INV-CONC-031 — Relationship imports MUST serialize and reuse canonical principal identity

**Applies to:** backend, edge

**Normative:** When several valid relationship-import rows identify one
principal by the same tenant-scoped normalized natural key, the database MUST
serialize that key, resolve at most one existing identity, provision at most one
new identity, and idempotently create every distinct relationship. Ambiguous
pre-existing matches MUST fail closed; a second child relationship MUST NOT
start another Auth-user creation merely because its child differs.

**Falsified by:** two parent rows with the same case-insensitive email and
different admission numbers each calling Auth creation; or a concurrent pair
both observing no guardian and creating separate principals.

**Why:** R124 found the parent import treating each row as a new account even
though `student_guardians` is intentionally many-to-many, so the second child
failed at Auth creation and never received its valid relationship.

**Enforced by:** behavioral and mutation coverage in
`backend/src/guardians/guardian-import.service.spec.ts` and proxy wiring in
`supabase/functions/bulk-import-execute/canonical-provisioning-wiring_test.ts`.

### INV-CONC-032 — Linked payment plans and invoices MUST remain mutually settleable

**Applies to:** backend payment-plan and invoice lifecycle writers

**Normative:** An active payment plan linked to an invoice MUST remain
settleable against that invoice for every admitted installment. A writer that
cancels, voids, refunds, deletes, or otherwise makes the invoice unpayable MUST
atomically refuse the transition or coherently transition the linked plan and
its remaining schedule. Plan creation and settlement MUST derive eligibility
under the same locked invoice lifecycle and exact outstanding-money authority.

**Falsified by:** cancelling an invoice with an active linked plan and leaving
all later installments to roll back forever when they try to credit the
cancelled invoice.

**Why:** R123 found the plan link validated only at creation while invoice
writers could independently destroy the obligation the plan was meant to
settle.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/payment-plan-invoice-link.helper.spec.ts` and invoice
cancel lifecycle suites.

### INV-CONC-033 — A money-state downgrade MUST reverse every derived asset atomically

**Applies to:** backend and edge financial lifecycle writers

**Normative:** A transition that changes received money into a non-money state
MUST atomically reverse the exact persisted invoice allocations and every
derived credit, overpayment, refund, or other spendable asset created from that
money. The transition MUST fail and roll back if any allocation is ambiguous,
already consumed, concurrently changed, or cannot be reversed exactly. A
scalar payment amount or primary invoice link MUST NOT stand in for the
authoritative allocation record.

Partial reversal MUST shrink the exact durable allocation constituent and full
reversal MUST delete or terminalize it; changing only the invoice scalar or
payment metadata is not a reversal. Other still-active constituents, including
applied credit notes, MUST remain counted and unchanged. If the authoritative
effect representation is replaced, every predecessor refund/dispute identity,
amount, and terminal state MUST be imported or read exactly before the new
writer can derive a delta. Inferring an old refund or dispute from a scalar net
amount is ambiguous and MUST fail closed rather than silently reclassifying it.

**Falsified by:** marking an overpayment failed after debiting only its scalar
invoice while leaving the originating credit note active and spendable.

**Why:** R123 found receipt downgrades reporting success while split invoice
credits and overpayment assets remained in the ledger.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/receipt-status-write.spec.ts` and payment-correction suites.

### INV-CONC-034 — A delayed capture MUST revalidate current settlement headroom

**Applies to:** backend and edge asynchronous payment settlement

**Normative:** When an authenticated provider result arrives after its payment
request was reserved or initiated, the settlement transaction MUST lock the
current obligation and revalidate amount, currency, lifecycle, and remaining
settlement headroom against every intervening completed or reserved payment.
The callback MUST NOT mark an obligation paid or book completed cash beyond its
exact total merely because the provider request was valid when initiated. Any
authenticated excess MUST become an explicit quarantined overpayment/refund
asset; it MUST NOT disappear or inflate collected revenue.

**Falsified by:** reserving a provider collection for `100.00`, accepting an
intervening manual payment of `20.00`, then completing the delayed provider
callback and booking `120.00` against a `100.00` invoice.

**Why:** R124 found both mobile-money and Stripe subscription callbacks using
their original requested amount without revalidating locked current coverage.

**Enforced by:** behavioral and mutation coverage in
`backend/src/finance/delayed-provider-settlement-headroom.spec.ts` and the
canonical Stripe/mobile-money settlement suites.

### INV-CONC-035 — Natural-key retries MUST remain typed and non-destructive

**Applies to:** backend writers for tables with a tenant-scoped natural key

**Normative:** A retry or concurrent collision on a database-enforced natural
key MUST use an explicit conflict-safe insert/upsert shape and return a stable,
typed domain conflict (or the exact previously committed idempotent result).
Raw driver/Prisma constraint errors MUST NOT escape as opaque 500 responses,
and a collision path MUST NOT overwrite the existing row unless the operation
explicitly authors a replacement of every effect-defining field.

**Falsified by:** issuing a raw insert for `(tenant_id, date, meal_type)` and
letting the unique-index error surface as an unclassified P2010/500, or
turning a retry into an update that silently replaces an already published
meal plan.

**Why:** R124 found catering meal-plan retries reaching the database unique
index without a typed collision contract, so an ordinary offline retry became
an opaque server error and the caller could not distinguish duplicate intent
from an outage.

**Enforced by:** `backend/src/boarding/boarding-catering.service.spec.ts`.

### INV-CONC-036 — Bulk imports MUST advance through durable bounded checkpoints

**Applies to:** portal, backend, production queue workers

**Normative:** A bulk import that can outlive one request MUST persist its
payload-bound idempotency claim before the first row effect, execute only from a
production-reachable bounded worker, and durably checkpoint each stable source
row identity before advancing. The upload-intent fingerprint MUST bind the raw
request before time-dependent defaults are allocated, so an exact retry replays
the same stored job across tenant-calendar boundaries. A reused key with
different raw intent, or retrying an older job while another job owns the active
organization/entity slot, MUST return a typed conflict rather than a raw
database error. Mapping keys and values MUST be flat strings within explicit
count, length, and byte bounds before they are hashed or persisted.

Every student row MUST own an immutable, tenant/job/row-scoped effect receipt
whose digest covers the complete normalized row intent, including guardian,
enrollment, medical, and consent inputs, and whose effect identity is inserted
in the same serializable transaction as the student and all dependent effects.
Only that receipt may prove that a recovered row belongs to the job; a matching
admission number, email, or other natural key MUST NOT be treated as ownership.
Worker loss MUST leave the current row safely replayable or explicitly awaiting
reconciliation; it MUST NOT turn an indeterminate account-provisioning result
into an ordinary row failure or count a pre-existing natural-key record as
created. A claimed job whose durable cursor already equals its total MUST be
released directly to its truthful terminal state.

Before every effect, the worker MUST revalidate that the target is the same
tenant's active non-group operational leaf paired one-to-one with an active
school profile. Bulk-import routes are an ADMIN capability for both supported
entity types until a broader role/entity matrix is independently specified and
proved. Status, progress, cancellation, partial failures, and retry scope MUST
come from the durable record. Cancellation may stop only before the next row,
MUST win every pre-effect or retry/defer race, and MUST retain the truthful
outcome of any row already in flight; an indeterminate in-flight row is
reconciled under the same receipt before cancellation terminalizes. A
manual retry MUST become eligible against the database scheduler's clock;
application clock skew MUST NOT defer it into the future or backdate its
eligibility. Lease age and the eligible-backlog count MUST use the same database
clock as claim eligibility: host skew MUST neither steal an unexpired lease,
prevent recovery of an expired lease, nor report delayed jobs as ready (or ready
jobs as delayed). This scheduling guarantee does not authorize replay of a new row
after cancellation or bypass reconciliation of an existing effect. A stale
claim that preserves `cancel_requested` and an existing row-start marker MUST
recover that same row, not skip directly to payload purge; a cancellation
without that marker MUST NOT admit a new row. The durable release predicate
MUST require the current owner and a cleared row-start marker. Execution and
checkpoint failures are separate outcomes: a missing checkpoint acknowledgement
MUST NOT become a failed business row, a second error checkpoint, or proof that
an effect never committed. A rate-limit or server failure after an effect was
attempted MUST preserve its unresolved intent rather than consume it as an
ordinary row rejection. Every
status/cancel/retry read or write MUST bind the authenticated tenant, initiating
actor, and current same-role-row organization authority. All durable failures
MUST remain reachable through bounded pagination even when the inline sample is
truncated. Client error aggregation MUST preserve all 500 permitted source-row
failures, reject cumulative overflow before appending a page, and bound page
requests even when a malformed response repeatedly advertises more empty pages.
An invalid traversal MUST NOT publish a partial or oversized result as complete.
The production cron receipt MUST expose bounded import work and
backlog/reconciliation counts.
The per-invocation work budget MUST use monotonic elapsed time: a wall-clock
correction MUST neither extend the execution budget nor prematurely consume it.

Prepared rows MUST persist only fields needed for execution. Completion or
cancellation MUST immediately purge the stored rows and mapping. No automatic
age-based purge of pending, failed, or reconciliation-required payloads may be
shipped until BP-LEGAL-001 has an owner- and counsel-approved retention period;
that unresolved policy blocks release rather than authorizing an invented TTL.

**Falsified by:** processing an uploaded roster in one unbounded Vercel request;
holding progress or a lock only in browser/process memory; starting a row before
the job and row marker exist; inferring a recovered student from an admission
number; binding replay to a default date that changes at midnight; executing
against an archived or group-root target; retrying a timed-out provisioning
effect under a new identity; overwriting `cancel_requested` with `pending`;
leaving a final checkpoint in an endless retry loop; reporting a processing job
as cancelled while its in-flight row can still commit; exposing only the first
50 row failures; returning only success/failure counts without stable source-row
failures; retaining completed payload rows; guessing an unapproved PII TTL; or
reading another actor's job by UUID.

**Why:** The legacy portal invoked an Edge function synchronously while its
NestJS import-lock routes were absent. A 500-row sequential request could time
out after partial effects, with no durable cursor, truthful cancellation, or
canonical-backend recovery path.

**Enforced by:** behavioral and wiring coverage in
`backend/src/import/bulk-import-validation.helper.spec.ts`,
`backend/src/import/bulk-import-preflight.helper.spec.ts`,
`backend/src/import/bulk-import-job.service.spec.ts`,
`backend/src/import/bulk-import.controller.spec.ts`,
`backend/src/import/bulk-import-controller-bindings.spec.ts`,
`backend/src/import/bulk-import-job.store.spec.ts`,
`backend/src/import/bulk-import-processor.service.spec.ts`,
`backend/src/import/bulk-import-row-outcome.helper.spec.ts`,
`backend/src/import/bulk-import-lease.store.spec.ts`,
`backend/src/import/bulk-import-recovery.postgres.integration.spec.ts`
(the actual coordinator/store SQL with a simulated downstream effect boundary,
separately floored by the PostgreSQL runner; not full student/staff effect proof),
`backend/src/import/bulk-import-row.executor.spec.ts`,
`backend/src/students/student-bulk-import-effect.helper.spec.ts`,
`backend/src/queues/job-queue.controller.spec.ts`,
the mandatory isolated PostgreSQL 17 proof separately floored by gate `[17]`
through `scripts/run-migration-regression-gate.sh`,
`apps/portal/src/tests/lib/api/imports.test.ts`, and
`apps/portal/src/tests/components/import/bulk-import/useImportWizard.test.tsx`.

### INV-CONC-037 — An effect-only or void SQL statement MUST use `$executeRaw`

**Applies to:** backend

**Normative:** A raw SQL statement whose top-level result set is `void`, or that
is executed only for its effect, MUST be issued with `$executeRaw` /
`$executeRawUnsafe`, never `$queryRaw` / `$queryRawUnsafe`. This covers
`pg_advisory_xact_lock`, `pg_advisory_lock`, `pg_notify`, `pg_sleep` and any
other void-returning function. Prisma's `$queryRaw` cannot deserialize a `void`
column ("Failed to deserialize column of type 'void'"), so every such call
throws at runtime and the surrounding request returns HTTP 500. A lock taken
inside a CTE whose outer `SELECT` returns real rows is not a void result set and
MAY use `$queryRaw`. The lock key expression MUST NOT change when a call is
moved between the two APIs.

**Falsified by:** a `$queryRaw`/`$queryRawUnsafe` whose literal statement is a
top-level `SELECT` that names `pg_advisory_xact_lock`, `pg_advisory_lock` (or
their `_shared` forms), `pg_advisory_unlock_all`, `pg_notify` or `pg_sleep`/
`pg_sleep_for`/`pg_sleep_until` anywhere in its select list or FROM clause
(bare, parenthesised, after `*`, `ALL` or other projections, schema-qualified
with any spacing, or double-quoted), after optional leading whitespace, escaped
whitespace or SQL comments, passed as a template, a string, `Prisma.sql` or
`Prisma.raw`.

**Why:** Unit tests mock Prisma, so nine call sites (including the shared
`withNaturalKeyLock`, used by about 26 files) shipped broken: a real-Postgres run
returned 500 on `POST /academic/enrollment` and `POST /staff/assignments`.

**Enforced by:** Semgrep rule `brightpath-no-queryraw-void-function` in
`.claude/semgrep/brightpath-invariants.yml`, run by gate `[8]`
(`scripts/semgrep-invariants-ratchet.sh`) and canaried (positive, negative and
mutation cases) in `scripts/test_brightpath_semgrep_rules.py`, which gate `[30]`
(`scripts/ci-local-gates.sh`) and the `Prove BrightPath Semgrep rules can fail`
step of `.github/workflows/code-quality-gates.yml` run and which cites this
clause in its header and PASS line. The rule matches
a literal statement that begins with `SELECT` (after optional whitespace, escaped
whitespace or SQL comments) and names `pg_advisory_xact_lock`,
`pg_advisory_lock`, their `_shared` forms, `pg_advisory_unlock_all`,
`pg_notify` or `pg_sleep`/`pg_sleep_for`/`pg_sleep_until` before its closing
quote, in any projection or qualification, passed directly to
`$queryRaw`/`$queryRawUnsafe` (as a template, string, `Prisma.sql` or
`Prisma.raw`). Gate `[8]` prints `SKIP: semgrep not installed` and does not
evaluate the rule when Semgrep is absent from the local machine, so a local run
without Semgrep is not enforcement evidence for this clause; the CI Semgrep
install and the fail-closed gate `[30]` canary are. A statement that begins with
`WITH` (the CTE form) is not
matched; that
closed list is the mechanically enforced scope of "any other void-returning
function". The real PostgreSQL proof in
`backend/src/common/natural-key-lock.postgres.integration.spec.ts` is executed
by gate `[17]` through `scripts/run-migration-regression-gate.sh`, which runs
the r124 finance Postgres regression runner (its `# INV-CONC-037` block), and
covers the shared `withNaturalKeyLock` helper. Admitted residuals: SQL assembled in a
variable or by concatenation before `$queryRaw(q)`, a `Prisma.raw` argument built
from a non-literal, a void function called through an alias or a user-defined
wrapper, and void functions outside the list, are not detected statically; a new void function is added to the rule's list in the
same change that introduces it.

### INV-CONC-039 — A pending-invitation re-issue, resend or cancel MUST guard on status and the current token, never on a timestamp

**Applies to:** backend, edge-functions

**Normative:** A write that re-issues, resends or cancels a pending invitation
MUST use an optimistic predicate on `status` together with the current
`invitation_token` (the row version it read), and MUST NOT compare a timestamp
column such as `updated_at` for that purpose. A timestamp column whose stored
precision the ORM cannot round-trip (PostgreSQL `timestamptz` keeps microseconds,
Prisma returns milliseconds) makes the predicate match zero rows against its own
row, so a legitimate operation fails as a conflict.

**Falsified by:** a Prisma `updateMany`/`update` whose `where` clause on a
pending-invitation re-issue, resend or cancel path names `updated_at` (or another
`timestamptz` column read from the same row) as its optimistic guard, or that
drops the `status` or `invitation_token` predicate, observed by the real-PostgreSQL
proof in `backend/src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts`
failing with a `ConflictException` on a legacy pending row that the migrations expired;
or an Edge Function re-issue (`supabase/functions/onboarding-group/index.ts`, the
principal invitation) whose update does not filter on the `invitation_token` it
read, so a concurrent retry rotates the token again and voids the link the other
call emailed.

**Why:** Migration `20261108121000_expire_legacy_pending_invitation_tokens.sql`
stamps `updated_at` with `now()` (microsecond precision). Unit specs mock Prisma
and cannot observe the precision mismatch, so the PR #435 re-issue path returned a
conflict for every legacy invitation. The status-plus-token
predicate is the state the caller actually read and cannot drift at millisecond
resolution.

**Enforced by:** the real-PostgreSQL proof in
`backend/src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts`,
executed by gate `[17]` through `scripts/run-migration-regression-gate.sh`, which
runs the r124 finance Postgres regression runner (its `# INV-CONC-039` block,
floored by `INVITATION_REISSUE_JEST_TEST_FLOOR`, with its selftest coverage);
and, for the Edge path, the Deno test "a re-issue compare-and-sets on the digest it
read" in `supabase/functions/onboarding-group/invitation-token-at-rest_test.ts`,
run by `scripts/test-edge-functions.sh`.

---

### INV-CONC-040 — A timestamp compare-and-set token MUST be compared at the precision the reader observed

**Applies to:** backend

**Normative:** Where a write uses a timestamp the application read back from the
database (typically `updated_at`, stamped by `now()`, `CURRENT_TIMESTAMP` or the
`set_updated_at` trigger) as its optimistic-concurrency token, the write predicate
MUST match the half-open window `[observed, observed + 1 ms)` through
`atTimestampVersion` / `atNullableTimestampVersion` in
`backend/src/common/timestamp-version.ts`, and MUST NOT compare that column by
equality. A stale token still matches no row, so a concurrent writer still wins;
two writes inside the same millisecond are indistinguishable, which is the
inherent resolution of a timestamp token. A timestamp the application itself
writes at millisecond precision (for example `graded_at` or an idempotency
`expires_at`) round-trips exactly and is outside this clause. INV-CONC-039 is the
invitation-specific instance, resolved there by a non-timestamp token.

**Falsified by:** a Prisma `update`/`updateMany`/`updateManyAndReturn`/`delete`
predicate (inline `where`, or a named `*Where` object passed to one) that sets
`updated_at` equal to a value read back from the row; or a microsecond-faithful
store in which a second edit of the same row, or an expired lockout's auto-unlock,
is refused as a conflict with no concurrent writer.

**Why:** PostgreSQL `timestamptz(6)` keeps microseconds and a JS `Date` keeps
milliseconds, so an equality predicate on a read-back `updated_at` matched no row
for about 999 of every 1000 stored values. Proven against PostgreSQL 16 through
Prisma 7 with `@prisma/adapter-pg`: the equality compare-and-set updated 0 rows on
every edit, the window updated 1, and a stale replay updated 0. The effect was
that a second attendance-register edit and an offline attendance sync push
returned 409, an MFA factor could not be marked verified, and a locked account
never auto-unlocked. Unit specs mocked Prisma with millisecond fakes and could not
observe it.

**Enforced by:** `backend/src/common/timestamp-version.spec.ts` (a
microsecond-faithful fake table driving the real attendance version helper and the
real `SecurityLockoutService`, plus a sweep that fails on any equality
`updated_at` in a write predicate across `backend/src`), executed by the backend
Jest suite in the canonical backend verification.

### INV-CONC-043 — A quota check and a quota reservation MUST apply the same limit

**Applies to:** backend

**Normative:** A metered operation's pre-flight check and its reservation MUST
resolve the same limit, including for an operation key with no configured limit,
where the shared default applies to both paths. A reservation whose count exceeds
the whole limit MUST be refused before any counter write, and the reservation MUST
be one conditional write so a concurrent writer cannot exceed the limit.

**Falsified by:** a reservation that writes a counter for a key the check path
meters without applying a limit; or a reservation that succeeds for a count the
check path denies.

**Why:** `recordUsage` in `backend/src/finance/billing-rate-limit.service.ts`
skipped the limit for an unknown operation while `checkRateLimit` denied the same
request against a 100/month default, so the reservation path let a tenant exceed a
quota that the check path enforced.

**Enforced by:** `backend/src/finance/billing-rate-limit.service.spec.ts` (an
over-quota unknown-operation reservation is refused before any counter write).

---

### INV-CONC-042 — A transfer MUST close the source placement in the same transaction as the target

**Applies to:** backend

**Normative:** A create that moves a student from a source placement to a target
placement MUST close the open source placement in the same serialized transaction
that creates the target. The student MUST NOT be open in both placements at once.
A repeated request that finds the target already open MUST still close the source.

**Falsified by:** a transfer create that stamps `transfer_from_class_id` on the new
row while the source placement keeps `exited_at` NULL.

**Why:** A transfer left the student open in both classes, so class rosters and
capacity counts double-counted the student.

**Enforced by:** `backend/src/academic/academic-enrollment-transfer.spec.ts`.

### INV-CONC-044 — A state-change audit record MUST be written only after the change it records has committed

**Applies to:** backend

**Normative:** A write path that records a state change in the audit trail MUST
call the audit producer only after that change is durably committed, and only
when at least one row actually changed. A thrown write, a rolled-back
transaction, or a compare-and-set that matches zero rows MUST NOT leave an audit
record stating that the change happened. The audit producer is fire-and-forget
and cannot be rolled back with the transaction, so the record must be written
after the commit point, never inside the transaction before its later writes.

**Falsified by:** a bulk publish that audits before its compare-and-set and so
records a publish when the compare-and-set throws or matches zero rows, or a
publish-by-batch transaction that audits before its assessment update and so
keeps a publish record after the transaction rolls back.

**Why:** The grades adjudication found the publish audit written before the
compare-and-set and before the transaction's writes, so an official grade record
showed publishes that never committed.

**Enforced by:** `backend/src/grades/grades-publish.helper.spec.ts` (a throwing or
zero-row compare-and-set writes no publish audit; a changed-row one writes one)
and `backend/src/grades/grades-grading-publish-audit.spec.ts` (a rolled-back
publish writes no audit; a committed one writes one).

### INV-CONC-046 — A finance writer transaction MUST NOT spend its interactive-transaction budget on JIT compilation

**Applies to:** backend

**Normative:** The tenant finance writer lock (`lockFinanceTenantWriter`), which
every finance writer transaction runs before its first row lock, MUST scope
PostgreSQL JIT off for that transaction (`set_config('jit', 'off', true)`) in the
same statement as the lock, so the exact-relation guard statements that follow
are planned without JIT. The timeout of an interactive finance transaction MUST
NOT be raised to absorb compilation time, and no tenant, school or lock
predicate may be removed to shrink the statements.

**Falsified by:** a writer lock that omits the JIT scope, so the guard
statements (about 350 correlated subplans, planner cost above `jit_above_cost`)
JIT-compile roughly 10,000 functions per statement and the settlement
transaction exceeds its 10 s budget ("A commit cannot be executed on an expired
transaction").

**Why:** On a real PostgreSQL 17 database the installment settlement
transaction took 10.1-18 s, of which one guard statement spent 4.9 s in JIT
emission to run a query that executes in milliseconds; with the scope the same
transaction takes under 0.5 s of database time.

**Enforced by:** `backend/src/finance/finance-writer-jit-containment.spec.ts`
(the lock statement carries the transaction-local JIT scope) and the real
PostgreSQL proof `backend/src/finance/finance-writer-callgraph.postgres.integration.spec.ts`
("settles one installment and closes its plan with one exact invoice credit"
commits inside its 10 s budget).


## INV-STORAGE — externally stored bytes and mutation outcomes

### INV-STORAGE-001 — A storage mutation's resolved failure MUST be observed

**Applies to:** backend, portal

**Normative:** Every correctness-relevant Supabase object-storage or durable
auth/session-storage mutation whose failure can leave an externally reachable
or inconsistent state MUST inspect its actual outcome before reporting or
implying success. Awaiting inside `try/catch` is not enough for an SDK that
resolves `{ error }`, and invoking a browser storage method is not enough when
the method throws or does not durably apply the requested change. A failed
compensation, rejection cleanup, session write, or session removal MUST remain
observable; a response or audit detail MUST NOT claim that the mutation occurred
unless the storage result confirms it.

**Falsified by:** an awaited `.upload()/.remove()/.move()/.copy()`
result being discarded on a correctness-relevant path; changing a checked
`{ error }` result to a discarded result without making its behavioral proof
fail; an error response that implies deletion after storage returned
`{ error }`; or an auth adapter acknowledging a session write/removal after the
durable browser store threw or retained the prior value.

**Why:** R122 — a rejected script-capable upload and a failed
database insert both discarded the resolved result of their compensating storage
delete. The API rejected the row while the public object could remain reachable,
and no operator signal distinguished that orphan from a successful cleanup.
R124 found the generated Supabase client unable to report durable auth-storage
failure until an allowed wrapper verified writes and removals without editing
the generated client.

**Enforced by:** `backend/src/files/path-safety-cleanup.spec.ts`,
`backend/src/common/storage-object.spec.ts`, and
`apps/portal/src/tests/lib/auth/supabase-client.test.ts`.

### INV-STORAGE-002 — A complete archive MUST be path-safe, collision-free, and byte-bounded

**Applies to:** backend, edge

**Normative:** Every archive entry path MUST be
assembled from normalized non-empty basename segments that cannot be absolute or
`.`/`..`; generated names MUST be reserved and every caller-owned entry MUST
receive a deterministic unique name. An archive claimed as complete MUST include
every canonical attachment representation, and an in-memory archive producer
MUST enforce a non-request-widenable aggregate attachment-count and byte ceiling
before materializing the archive.

**Falsified by:** passing `..` to a ZIP folder
API; adding two distinct blobs at the same entry path; omitting a canonical
attachment manifest; or buffering an unbounded number of individually allowed
files.

**Why:** R124 found one submission ZIP exhibiting all four shapes:
traversal, silent overwrite, omitted `file_urls`, and multiple base64-buffered
50 MB files.

**Enforced by:**
`supabase/functions/download-submissions/archive-layout_test.ts` and
`supabase/functions/download-submissions/submission-collect_test.ts`.

### INV-STORAGE-003 — General client Storage access MUST remain closed

**Applies to:** Supabase Storage configuration, backend, portal, Flutter, Edge,
deployment and recovery

**Normative:** Every bucket containing application records, generated reports,
identity material, health/safeguarding data, assignments or tenant content MUST
be private. `storage.buckets` and `storage.objects` MUST retain RLS and no policy
applicable to `anon`, `authenticated`, `PUBLIC`, or a role they inherit may
authorize general client access. Provider-owned Storage schema/table ACLs MAY
remain only as substrate required by the Storage service; an ACL is not proof of
object access and MUST be paired with the RLS/policy boundary above. Clients MUST
NOT list a bucket, choose a provider path, upload through a general SDK
credential, or retrieve bytes through a public object URL. A client MAY transfer
bytes only through the exact short-lived one-purpose URL minted after an
authorized NestJS reservation selects the bucket and path, and reads MUST use an
authorization-checked backend response/proxy or an equally exact short-lived
download capability. Bucket privacy changes MUST use Supabase's supported
Storage API rather than writing provider-owned `storage` metadata directly.
Deployment MUST inventory every actual bucket and old public URL/object before
claiming containment.

This clause is only the private transport/capability boundary. It does not prove
the separate `BP-FILE-001` state machine, `QUARANTINED → SCAN_PENDING →
USABLE` transition, malware/content-policy decision, or later attachment gate.
Those controlled-draft requirements remain non-activatable under
`OWNER-FILE-001`; upload-path or byte-transfer tests MUST NOT be cited as their
implementation evidence.

**Falsified by:** `storage.buckets.public = true` for an application bucket;
disabled RLS or an applicable browser policy on Storage; a successful
list/general upload; an application record whose `/object/public/` URL still
returns bytes; an upload URL not bound to one server-chosen bucket/path and one
reservation; or a deployment claim based only on SQL while the provider bucket
stayed public. A passing transport test presented as proof of quarantine, scan,
usable-state or attachment enforcement also falsifies this clause's evidence
boundary.

**Why:** The provider-boundary audit found no versioned bucket/policy manifest,
several server paths historically persisted permanent public URLs for student,
medical/identity/HR, assignment and report bytes, and a no-profile NestJS/Edge
guard cannot revoke an already issued public object URL. Supabase documents that
public-bucket reads bypass access control, whereas its signed upload route can
use one verified token and exact path without granting the client general
Storage authority.

**Enforced by:** private-bucket preflight, Storage RLS/policy checks,
Auth/Storage provider-role preservation, hostile general-upload rejection and
mutations in the mandatory suite collected by
`scripts/run-migration-regression-gate.sh` through gate `[17]`; direct client
transport exclusion in `scripts/check-direct-db-calls.mjs` through gate `[8]`;
and the narrower server-selected reservation-before-URL/path shape in
`backend/src/files/files-upload.service.spec.ts` and
`backend/src/files/path-safety.helper.spec.ts`; and the course-material and LMS
material Storage-key rules (server-minted keys only; client `file_path` /
Storage-key `file_url` refused; purge gated on the minted key) in
`backend/src/academic/course-materials-storage-key.spec.ts` and
`backend/src/lms/lms-materials-create.service.spec.ts`. The Flutter HTTP test proves only
that bytes use the issued URL and confirmation returns to NestJS; it is not
quarantine/scan/attachment evidence. Live bucket, policy, general-operation,
old-object and public-URL probes remain Owner Actions receipts; repository
evidence alone is `FIXED_NOT_LIVE`, and `BP-FILE-001` remains an activation
blocker.

### INV-STORAGE-010 — A transfer capability MUST disclose its real lifetime, and bytes written outside the application window MUST never be accepted or retained

**Applies to:** backend (every issuer of a provider upload capability and every
confirm/cleanup path for the bytes it can write)

**Normative:** When a storage provider fixes a transfer capability's lifetime
independently of the application window that issued it (reservation, intent or
session), the server MUST NOT report the application window as the
capability's expiry or claim that the capability cannot outlive it. The
disclosed capability expiry MUST be the provider's actual expiry (read from the
issued credential when available, otherwise the provider's documented
lifetime). Because the capability can write after the application window
closes, confirmation MUST refuse an object whose provider creation time is
unknown or falls outside that window, and a reconciler MUST retire every
unconfirmed reservation once its last capability can no longer write, so the
bytes it could have written are purged rather than accumulating.

**Falsified by:** returning the reservation or intent expiry as the capability
`expires_at`/`expiresIn` while the provider token stays valid longer; a confirm
that accepts bytes without checking their creation time against the window; or
an unconfirmed reservation whose object stays in a non-purgeable state forever.

**Why:** The red-team sec-upload-capability review found the feature 15
reservation returning its 600 s reservation expiry as the capability expiry
while Supabase signed upload URLs (`createSignedUploadUrl` accepts no expiry)
stay valid for about 2 h, the policy comment claiming the capability "never
outlives" the reservation, the legacy upload URL reporting `expiresIn: 600`, and
no path ever retiring an abandoned RESERVED object.

**Enforced by:** `backend/src/files/lifecycle/sec-upload-capability-lifetime.spec.ts`,
`backend/src/files/storage-adapters.cov.spec.ts`,
`backend/src/files/files-upload.service.spec.ts` and
`backend/src/files/files.service.spec.ts`.

**Owner action:** provider bucket `file_size_limit` and `allowed_mime_types`
for the quarantine/staging buckets are Owner Actions receipts, described in
the file-bucket provisioning runbook under docs/ops/RUNBOOKS; repository
evidence alone is `FIXED_NOT_LIVE`.

### INV-STORAGE-009 — The portal MUST NOT persist business data in IndexedDB

**Applies to:** `apps/portal/src/**` non-test source and the portal start-up code.

**Normative:** Under FIRST_SCHOOL_PORTAL_V1 section 6 the portal MUST ship no
service worker and MUST NOT store IndexedDB or localStorage business data. No
non-test portal module MUST reference IndexedDB (`indexedDB`, an IndexedDB type
such as `IDBDatabase` or `IDBObjectStore`, or an IndexedDB wrapper package)
except the legacy purge module `apps/portal/src/lib/offline/offline-purge.ts`,
and that module MUST only delete databases left by older builds: it MUST NOT
open a database, create an object store, or write a record. The guard fails
closed.

**Falsified by:** a non-test portal module outside the purge module that
references IndexedDB; or a purge module that opens a database, creates an object
store, or writes a record.

**Why:** A read cache in `useOfflineQuery` wrote tenant records to IndexedDB on
every successful query. Nothing in production imported it, but the code still
shipped the write path that section 6 forbids.

**Enforced by:** `apps/portal/src/tests/lib/offline/no-offline-queue.test.ts`
(static IndexedDB surface guard, with a positive control that proves the guard
detects a violation).

---

## INV-STRUCT — the shape of the codebase itself

### INV-STRUCT-001 — Source files MUST stay under their surface's cap

**Applies to:** backend, portal, flutter

**Normative:** Backend `*.service.ts` ≤
200 lines, `*.controller.ts` ≤ 150, `apps/portal/src/**` ≤ 300,
`apps/flutter/lib/**` ≤ 200. Over the cap, extract to a helper file rather than
compressing the code. **A cap MUST NOT be satisfied by a change that alters
dispatch semantics** — see INV-STRUCT-006.

**Falsified by:** an in-scope source file exceeding its surface cap, a missing
surface causing the scan to examine zero files, or a cap repair that changes
which request, event, or workflow reaches the extracted behaviour.

**Why:** Repeated oversized services, controllers, screens, and components hid
unreviewed branches and made small repairs collide. Compression or blind
extraction can satisfy a line counter while changing behaviour, so the size
constraint and semantic-preservation constraint are inseparable.

**Enforced by:** gates `[1]`, `[2]`,
`[3]`, `[4]`; the workflow implementation and its mutation proof are
`scripts/code-quality-subgates.py`, `scripts/test_code_quality_subgates.py`,
and `scripts/flutter-size-gate-floor.test.mjs`.

### INV-STRUCT-002 — The backend MUST compile, not merely transpile

**Applies to:** backend

**Normative:** `ts-jest` is transpile-only, so a green
unit suite says nothing about type errors that break the deploy build. A full
`tsc` build MUST pass.

**Falsified by:** the authoritative backend TypeScript build returning nonzero,
emitting an error diagnostic, failing to examine the expected source corpus, or
producing no deployable entry artifact.

**Why:** The audit repeatedly observed green Jest suites for source that could
not compile. Transpile-only tests exercise runtime paths but cannot prove the
static contract required by the production build.

**Enforced by:** gate `[6]`

### INV-STRUCT-003 — Web surfaces MUST lint clean under their deploy commands

**Applies to:** backend, apps/portal

**Normative:** The exact backend and portal
`lint:ci` commands their deploy pipelines run MUST pass with zero warnings.

**Falsified by:** either deploy lint command returning nonzero, failing to
start, or accepting a warning.

**Why:** A different local lint invocation can omit the configuration, plugins,
or zero-warning policy used during deployment. Binding the exact package
commands prevents local green results from hiding a release-blocking lint
failure.

**Enforced by:** gates `[15a]` and `[15b]`

### INV-STRUCT-004 — Portal type errors MUST ratchet down

**Applies to:** apps/portal and production modules imported by portal proofs

**Normative:** The portal's package `typecheck` command MUST execute the real
application-project ratchet; it MUST NOT invoke the solution-style tsconfig in
project mode and compile **zero** files. The real compile's error count MUST
never increase, and its legacy allowance MUST be bound to a normalized
content-addressed diagnostic multiset of repo-relative file, TypeScript code,
and full message (excluding line/column while preserving multiplicity). A new
identity or increased multiplicity MUST fail even when another legacy error was
removed and the scalar total stayed equal or fell. The scalar and multiset
totals MUST agree; a missing, malformed, or parser-incomplete identity manifest
MUST fail closed. A completed diagnostic exit status defined by the pinned
TypeScript compiler MUST NOT be misclassified solely because a cold composite
compile emitted its build-info file; an unsupported status, a diagnostic status
without parsed diagnostics, or an incomplete transcript MUST fail closed.
Baseline maintenance MAY write only a strict subset already
allowed by both manifests; equality MUST be a byte-for-byte no-op, and a
missing manifest MUST require explicit reviewed bootstrap rather than being
generated by the gate. A portal verification program intentionally scoped
outside the application project MUST compile with zero errors under a dedicated
config, MUST retain static imports of the production modules whose exports and
signatures it consumes, and MUST enforce a fixed declared-source floor. A
dynamic import hidden behind a hand-written type assertion does not establish
that cross-surface contract. The application project MUST compile every
eligible TypeScript source under `apps/portal/src` exactly once, except a
reviewed explicit exception independently compiled by a zero-error dedicated
program. Source inventory and compiler membership MUST agree exactly; an
omitted subtree or file, stale exception, unexpected source, unresolved
symlink, or symlink escape MUST fail before any ratchet pass or baseline
update.

**Falsified by:** a new or more frequent diagnostic identity; a scalar/multiset
disagreement; a missing, broadened, or newly generated baseline; a typecheck
that compiles zero or omits an eligible source; a source appearing twice; an
unresolved or escaping symlink; or a dedicated proof losing its production
import or zero-error result.

**Why:** A scalar error count let one new defect replace one old defect without
raising the total, and a solution-style configuration once reported success
while compiling no portal source. Exact diagnostic identities and source
membership turn the ratchet into evidence rather than a number that can be
gamed.

**Enforced by:** gate `[9]` and the workflow-floor mutation proof in
`scripts/portal-typecheck-baseline.test.mjs`; the normalized manifest is
`apps/portal/.typecheck-diagnostics-baseline`, implemented by
`scripts/portal-typecheck-diagnostics.mjs` and mutation-proved by
`scripts/portal-typecheck-diagnostics.test.mjs`. Package-script wiring is
pinned by `scripts/portal-production-build.test.mjs`. The Stripe cross-surface
program is `apps/portal/tsconfig.stripe-webhook.json`; its real export-drift
mutation proof is `scripts/portal-stripe-typecheck.test.mjs`.
The generated Supabase browser client
(apps/portal/src/integrations/supabase/client.ts) is the second reviewed
exception: it may not be hand-edited and the composite application project
cannot serialize its inferred declaration type (TS7056), so gate `[9]` compiles
it with zero errors in the dedicated noEmit program
(tsconfig.supabase-client.json) through `scripts/portal-typecheck-ratchet.sh`,
and fails if that program errors or no longer compiles the file.
Exact application membership and fail-closed symlink rejection are implemented
by `scripts/portal-typecheck-source-membership.mjs` and mutation-proved in
`scripts/portal-typecheck-baseline.test.mjs`.

### INV-STRUCT-005 — Dependency security overrides MUST agree across manifests

**Applies to:** repo root

**Normative:** Security overrides MUST agree between every active
package-manager manifest and lockfile, and an advisory's applicability guard
MUST be evaluated rather than assumed. Every tracked standalone package
manifest or lockfile MUST either be governed by the declared workspace or be
explicitly classified and verified; an orphaned historical service MUST NOT
silently retain a second dependency or runtime architecture.

**Falsified by:** conflicting override versions across active manifests or
locks, an override whose advisory applicability predicate is false or untested,
or a tracked package or lockfile absent from both workspace governance and an
explicit verified classification.

**Why:** A patched root dependency does not protect a separately resolved lock
or orphan package. Divergent resolution paths can quietly restore a vulnerable
version or keep an obsolete production surface alive outside the audited
workspace.

**Enforced by:** gates `[7]`, `[7b]`, `[7c]`, and `[78]` (Feature 80 FR-021: `scripts/check-override-consistency.mjs` compares `package.json` `pnpm.overrides` with `backend/package.json` `overrides` and fails on an emptied manifest block)

### INV-STRUCT-006 — A refactor MUST NOT change dispatch semantics

**Applies to:** flutter, backend, portal

**Normative:** Moving a method to
satisfy a line cap or a module boundary MUST preserve how it dispatches.
Converting an instance method to a Dart `extension` method, or to a free
function called directly, makes dispatch **static** — every subclass override
and every test fake silently stops intercepting it.

**Falsified by:** an
`extension` method on a class whose subclasses or test doubles override it;
`override_on_non_overriding_member` from the analyzer.

**Why:**
`signIn`/`resetPassword` were moved onto `extension AuthActions on AuthNotifier`
to fit the 200-line cap. Every test fake's `@override` went inert and the live
Supabase call ran instead. The only signal was a Dart analyzer **warning**,
which nothing was failing on.

**Enforced by:** gate `[40]` — `flutter analyze`
treats `override_on_non_overriding_member` as fatal.

### INV-STRUCT-007 — A transitive security override MUST preserve consumer runtime compatibility

**Applies to:** repository dependency manifests, lockfiles, and every runtime
consumer of an overridden package

**Normative:** A security override MUST
constrain the resolved dependency to a patched version that preserves the module
format and runtime contract consumed by every importer. A
compatibility-sensitive override MUST be exact and agree across every active
package-manager manifest and lockfile. Verification MUST exercise the installed
dependency tree through direct import and representative transitive-consumer
smoke tests; the authoritative full suite remains required before the tree is
called verified. Advisory resolution alone is not a pass.

**Falsified by:**
`uuid: ">=11.1.1"` resolving uuid 14 (ESM-only) while Nest/Jest and ExcelJS
consumers still require CommonJS; manifests naming 11.1.1 while a lock resolves
14; an audit-only check that never imports the installed package.

**Why:** R122
— the open-ended uuid override satisfied the vulnerability floor but pnpm
selected uuid 14. Eight backend suites then failed at module load in the logging
interceptor and ExcelJS chain. Pinning both override manifests to 11.1.1 and
regenerating the resolved tree restored 21/21 targeted and 462/462 affected
tests; the version floor had hidden a runtime migration.

**Enforced by:**
`scripts/check-override-runtime-compat.mjs` (gate `[7c]`), with the complete
backend verification receipt at gate `[28]` preserving the full suite boundary;
the React Router advisory exception is mutation-proven by
`scripts/check-react-router-rsc-exposure.test.mjs`.

### INV-STRUCT-008 — New web styling MUST use MUI

**Applies to:** portal, marketing

**Normative:** New or moved web-surface
styling MUST use MUI v7 `sx` or `styled()`. A grandfathered Tailwind utility
initializer MAY remain only at its existing source location and shape while that
debt is removed; it MUST NOT be copied, moved, expanded, or used to style a new
component.

**Falsified by:** a new JSX `className` initializer containing
Tailwind utility tokens, or a grandfathered initializer appearing under another
path or with an additional occurrence.

**Why:** R122's cap-safe
CareerExploration extraction copied its legacy Tailwind cluster styles into a
newly created selector even though the web surface contract is MUI-only. Lint,
typecheck, and 22,116 portal tests all passed, so ordinary behavioral
verification could not observe the architecture regression.

**Enforced by:**
`scripts/check-web-mui-only.mjs` (gate `[49]`) binds every grandfathered
initializer to its path, normalized source digest, and occurrence ordinal; its
self-test proves exact debt passes while moved utility styling fails.

### INV-STRUCT-009 — A production bundle MUST reject broken module linkage

**Applies to:** web production and PWA builds

**Normative:** Every package-owned production build path MUST propagate the
bundler's nonzero exit and MUST treat a missing export or unresolved import as
fatal even when Rollup reports it as an exit-zero warning. Advisory chunk-size,
chunk-splitting, and mixed static/dynamic-import warnings MAY remain non-fatal
when they do not identify a broken module edge.

**Falsified by:** Rollup reporting that a hook's namespace member is not
exported by the production API barrel, then Vite exiting zero and publishing a
bundle whose call target is `undefined`; or the PWA build bypassing the policy
through a direct `vite build` package script.

**Why:** R124 found three finance hooks whose Vitest double invented API exports
that do not exist. The app-project compiler reported the bad members, but an
aggregate error-count reduction could mask them; the production build printed
all three missing-export warnings and still exited zero.

**Enforced by:** `scripts/portal-production-build.mjs` on every portal package
build path, behavioral and wiring proofs in
`scripts/portal-production-build.test.mjs` at gate `[9]`, and the real
service-worker-enabled build at gate `[21]`.

---

### INV-STRUCT-010 — Every workspace MUST declare each package its source imports

**Applies to:** every package-owned manifest in the pnpm workspace, including a
manifest that also carries its own npm lockfile (`backend/package.json` with
`backend/package-lock.json`)

**Normative:** Each module a workspace's source imports, including the `@types/*`
declaration package the compiler resolves for an untyped runtime import, MUST be
declared in that workspace's own manifest and recorded for that importer in every
lockfile the workspace is installed from. A build MUST NOT depend on a transitive
copy that one install layout happens to hoist: the workspace MUST compile under
pnpm's isolated layout and npm's flat layout alike.

**Falsified by:** `backend/src/prisma/prisma.service.ts` importing `pg` while
`@types/pg` reached the backend only transitively through `@prisma/adapter-pg`, so
the pnpm workspace build failed with TS7016 (taking backend lint and OpenAPI
freshness down with it) while the npm-installed canonical test run, which only
transpiles, stayed green; or a manifest dependency missing from either lockfile's
importer or root entry.

**Why:** a lockfile refresh during r124's dependency hardening left `@types/pg`
reachable only by hoisting, and the one verification that installs with npm
cannot see type errors.

**Enforced by:** gate `[6]`, which builds the backend under the pnpm workspace's
isolated layout, and the in-container `npm ci` of
`scripts/canonical-backend-verification.mjs`, which rejects a manifest dependency
that its lockfile does not record.

### INV-STRUCT-011 — Third-party source text MUST NOT enter the repository

**Applies to:** every tracked Markdown document, and in particular any document
that studies a third-party product's source code or clients (`docs/product/`,
`docs/architecture/`), including the fenced evidence receipts those studies
carry

**Normative:** BrightPath may learn BEHAVIOUR from third-party software whose
licence does not permit reuse of its expression (Canvas LMS and the Canvas
mobile clients are AGPL-3.0 / GPL-3.0; Blackboard is proprietary). A study,
plan or decision record MUST describe what the product does, which rules it
enforces and which states exist, in BrightPath's own words, and MAY cite a
path and line range as evidence that the behaviour exists. It MUST NOT carry
the third-party source statement, schema, migration, grep output, fenced
source block, UI string, translation or asset found at that location, and a
checked-in evidence receipt MUST reduce such a line to its `path:line`
citation. A name proposed for a BrightPath table, column, endpoint or state
MUST NOT coincide with the studied product's identifier for the same concept.
A study MUST record the checkout identity it read (repository, commit, date)
and who read it, so that a later implementer can be shown not to have; for the
Canvas studies those records are `docs/product/canvas-parity/PROVENANCE.md`
and `docs/product/canvas-parity/CLEAN_ROOM.md`, and a work package drawn from
them MUST carry the attestation that file templates.

**Falsified by:** a tracked Markdown line of the form `path.rb:NN:` or
`path.kt:NN:` followed by code; a fenced block whose info string names Ruby,
ERB, Kotlin, Java, Swift or CoffeeScript; a Ruby or Kotlin statement shape
(method or class definition, model macro, word-array literal, double-quoted
or numeric ALL_CAPS constant, `fun`/`val` declaration) inside a document that
names a studied checkout or vendor; or a study with no recorded checkout
commit and reader.

**Why:** PR #343 (2026-10-29) added six Canvas parity studies whose fenced
`evidence_log_line` receipts quoted ten verbatim Ruby lines from canvas-lms,
including a constant that carried a Canvas UI string, while the PR description
asserted that no Canvas code or UI strings were copied. The existing LMS
lessons document had set the precedent of public-documentation-only research;
nothing mechanical distinguished a `path:line` citation from the source line
beside it, so the regression was visible only to a human reading 3,207 lines.

**Enforced by:** gate `[68]`,
`scripts/check-third-party-source-text.mjs` (shape detector with a MIN_FILES
corpus floor and a positive/negative fixture selftest) and its mutation proof
`scripts/check-third-party-source-text.test.mjs`, which also runs the detector
over the tracked tree. The detector covers the source-text sentences only; the
name-coincidence and checkout/reader-record sentences are checked at review
against the per-work-package attestation and are not mechanically detected.

## INV-SEC — secrets, headers, guards

### INV-SEC-001 — Migrations MUST NOT carry credentials or seed auth

**Applies to:** supabase/migrations

**Normative:** Migrations MUST contain no credential literals and MUST NOT write
to `auth.users`. Top-level migration SQL MUST NOT `INSERT`, `UPDATE`, `MERGE`,
or `COPY` rows in the canonical `user_roles` authorization table; role grants
belong to validated runtime workflows or explicitly invoked development seeds,
not production migration replay. An exactly targeted `DELETE` MAY revoke a
known historical grant.

**Falsified by:** a migration that creates a login, embeds a credential, grants
an identity a role directly, or bulk-promotes profiles during replay. A role
write inside a runtime function definition is not a seed and is outside this
clause's top-level-DML prohibition.

**Why:** Production migrations are replayed broadly and often automatically.
Embedding credentials or top-level role grants turns schema deployment into an
unreviewed authentication or authorization change that can persist across every
environment.

**Enforced by:** `scripts/migration-credential-scan.mjs` at gate `[16]`

### INV-SEC-002 — The portal CSP MUST be singular, profile-driven and narrow

**Applies to:** apps/portal; the repository-root `vercel.json` (the one
authoritative portal header layer, served by the linked Vercel project) and
`apps/portal/vercel.json` (which MUST define no header)

**Normative:** The portal MUST emit exactly one effective enforced
Content-Security-Policy, and it MUST be defined at exactly one authoritative
header layer: the repository-root `vercel.json`, on a catch-all route. No other
portal Vercel header file may define any response header. The target policy's
host sources MUST be exactly the portal's own origin (`'self'`), the backend API
host and the provider origins that the active release profile lists; no
provider origin is mandatory, Stripe included. `FIRST_SCHOOL_PORTAL_V1` lists
no provider origin (O-79-2, profile section 8). The target policy MUST NOT
contain a wildcard host, `*`, `http:` or `https:`; MUST NOT contain
`'unsafe-inline'`, `'unsafe-eval'` or `'wasm-unsafe-eval'` in any directive
(portal styles come from hashed or nonce-bearing Emotion sheets, and any
exception needs a recorded decision receipt); MUST admit `data:` and `blob:`
only in passive directives (`img-src`, `font-src`, `media-src`); MUST carry
`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri`
and `form-action`; and MUST carry no `report-uri` or `report-to` in production
(O-79-7). Rollout follows feature 79 migration steps 5 and 6. In step 5 the
target policy ships as exactly one `Content-Security-Policy-Report-Only` header
beside the enforced policy. That enforced policy MUST NOT gain a source outside
its frozen legacy set, and its `script-src` MUST stay free of unsafe and
wildcard sources. In step 6 the target policy becomes the enforced policy and
the report-only header is removed.

**Falsified by:** zero or multiple enforced CSP headers, or more than one
report-only CSP; a CSP or any other header in a second portal Vercel header
file; a CSP scoped to a non-catch-all route; a target-policy origin that is
neither `'self'`, the backend API host nor an origin listed by the active
profile; a wildcard, scheme-wide or unsafe source in the target policy; an
enforced step-5 policy that gains a source outside its frozen legacy set; a
reporting directive in the production policy; or a gate that still requires a
provider origin the active profile does not list.

**Why:** Multiple policies can intersect into an accidental outage. A mandatory
payment origin keeps a third-party script and frame boundary open for a profile
that has no payment provider. A broad repair removes the browser boundary for
unrelated scripts and framing attacks. The deployed portal needs one auditable
least-privilege policy derived from the profile it ships. Report-only first
means that narrowing cannot break a legitimate journey without anyone seeing
it. Checked-in header files are inventory only. Deployed-response evidence
(feature 79 FR-011) is separate release evidence, and this clause does not
replace it.

**Enforced by:** gate `[29]`

### INV-SEC-085 — An enforced CSP MUST NOT admit a source an attacker can publish to

**Applies to:** every enforced `Content-Security-Policy` a web surface ships, at
every rollout step, including a frozen or legacy policy kept during a
report-only window; today the repository-root `vercel.json`, its Cloudflare
Pages mirror `apps/portal/cloudflare/_headers`, and the reference directives in
`apps/portal/src/lib/security/cspPolicy.ts`

**Normative:** An enforced policy MUST NOT list, in `script-src`,
`script-src-elem` or `default-src`, a host that serves arbitrary
third-party-published files (a public package or repository CDN such as
`cdn.jsdelivr.net`, `unpkg.com`, `cdnjs.cloudflare.com`, `esm.sh`,
`cdn.skypack.dev`, `ga.jspm.io` or `raw.githubusercontent.com`). It MUST NOT
list a wildcard host source (`*` or `*.domain`) in any directive through which a
script can fetch code or send data (`default-src`, `script-src`,
`script-src-elem`, `connect-src`, `frame-src`, `child-src`, `worker-src`,
`form-action`); a provider host the surface genuinely calls is listed as its
exact origin. A source the shipping surface does not use, proven by a search of
its source and entry document, MUST be removed rather than kept "if needed". A
"may only narrow" ceiling is narrowed with the policy, so a removed source
cannot return without a reviewed change.

**Falsified by:** an enforced policy naming a public package CDN in a script
directive; a wildcard host in an active fetch directive (for example
`connect-src https://*.supabase.co`, where anyone can create a project); or a
ceiling that still admits a source the enforced policy already dropped.

**Why:** CSP is the containment layer for an XSS foothold. `'self'` is worthless
if the same directive admits a CDN that serves any npm package, and a wildcard
platform domain gives the payload an attacker-owned endpoint to send stolen data
to. Narrowing the enforced policy does not wait for the full target policy.
Known residual exposure: `img-src https:` stays in the step-5 enforced policy
because the portal renders server-supplied image URLs (library cover URLs,
avatars, photos) whose hosts are not yet constrained; GET image beacons remain an
exfiltration path until the target policy is enforced (INV-SEC-002 step 6).

**Enforced by:** gate `[29]` (`auditAttackerHostableSources` in
`scripts/check-portal-csp.mjs`), tested by
`scripts/fr-010-portal-csp-single-layer.test.mjs` (`INV-SEC-085` cases) and
`apps/portal/src/tests/lib/security/cspPolicy.test.ts`; header parity by
`apps/portal/src/tests/deploy/pages-headers-parity.test.ts` (INV-SEC-048)

### INV-SEC-003 — A guard MUST have preservation tests

**Applies to:** backend — every guard module under `backend/src/**/*.guard.ts`
and the specs that exercise it

**Normative:** Every guard MUST be accompanied by
tests proving it still admits the legitimate paths. A backend guard module
(`backend/src/**/*.guard.ts`) MUST be statically imported, by a value import,
from at least one backend spec that holds a test case which either DECLARES the
allow in its title (`admits`, `allows`, `permits`, `grants`, `preserves`,
`accepts`, `legitimate`) and asserts an allowing outcome (`not.toThrow()`,
`true`, or the admitting return: `undefined`, `null`, an empty projection), or
whose `expect(...)` observes the guard's own imported binding with that outcome.
A test that declares the allow and asserts a rejection is not preservation, and
neither is a spec that describes a copy of the guard it never imported. The
title requirement makes the obligation auditable: a suite must say which case is
the allow instead of leaving a reader to infer it from a body of denials. Every
guard that does not yet meet this is recorded by module path in
`scripts/.guard-preservation-baseline.json`; that set is shrink-only — a guard
missing from it fails immediately, and an entry must be retired when its guard
gains an admit test.

**Falsified by:** a guard whose specs assert only rejection; a guard module no
spec imports; an admit-titled test whose body asserts a refusal; or a baseline
entry that outlives the admit test it exempted.

**Why:** seen 8+ times — a fix that
blocks a legitimate user is a defect, not a conservative choice.

**Enforced by:** `scripts/check-guard-preservation.mjs` (gate `[89]`) — the
guard population is discovered by module suffix (146 modules at introduction),
each companion spec is resolved from its import, admission evidence is the union
of a declared admit test and an observed allow assertion, and the shrink-only
baseline holds the 43 guards that still lack one. Guard, spec and
admit-evidence floors fail a renamed tree instead of certifying it.

### INV-SEC-004 — A client value MUST NOT be authority over server state

**Applies to:** backend, edge

**Normative:** A client-supplied value (a clock,
an intent flag, an id the caller chose) MUST NOT be treated as authority. It
MUST be server-observed or server-signed.

**Falsified by:** a handler trusting a
client id over the caller's JWT.

**Why:** Any caller can alter a request body, identifier, timestamp, or intent
flag. Treating it as authority lets the client choose ownership, ordering, or
entitlement facts that only the authenticated server boundary can establish.

**Enforced by:** `backend/src/common/validation/dto-invariants.spec.ts` — a
repository-wide AST scan refuses any DTO that accepts a caller-supplied
authority field (`tenant_id`, `school_id`, `organization_id`, `role(s)`,
`permissions`, `is_admin`, `created_by`, `effect_id`) without a reviewed
declaration, with a shrink-only baseline;
`backend/src/common/validation/authority-field-declaration-truth.spec.ts` — each
declaration names the real code that binds the value to the principal;
`backend/src/auth/roles.guard.spec.ts` — a supplied header/query/body tenant
claim that differs from the JWT or the frozen snapshot is refused, so the
effective tenant is never derived from a client value.

### INV-SEC-005 — Logs and responses MUST NOT carry secrets or PII

**Applies to:** backend, edge

**Normative:** Provider callbacks, webhook bodies,
phone numbers and message contents MUST NOT be copied into logs, and internal
error text MUST NOT be echoed in a response body.

**Falsified by:**
`JSON.stringify(rawBody)` in a log; `error.message` in a public response.

**Why:** Logs and error payloads are copied into consoles, vendors, support
systems, and long-lived retention. A secret or personal message disclosed there
escapes the access controls and deletion lifecycle of its authoritative store.

**Enforced by:** `backend/src/common/invariants/sec-log-response-redaction.repo-contract.test.ts`
— a repository-wide scan of `backend/src` and `supabase/functions`: no log call
may receive a request/webhook body (`req.body`, `rawBody`) or carry a phone
number, OTP or message-content value, and no HTTP response or exception may echo
an error message that is not narrowed by `instanceof` or typed as a declared
domain-error class. The create-invitation response token half is gated by
`backend/src/onboarding/onboarding-create-invitation-token.spec.ts`.

### INV-SEC-006 — A staged credential MUST be rejected before commit

**Applies to:** repository changes

**Normative:** The pre-commit secret scan
MUST recognise assignment syntax used by dotenv, TypeScript, JSON and YAML (`=`
or `:`, snake/camel case), credential values with no nearby key name, and
private-key blocks. It MUST inspect added lines rather than blocking removal of
an old leak.

**Falsified by:** a staged `supabaseServiceRoleKey: "eyJ…"`, bare
signed JWT, `sb_secret_…`, live Stripe key, or private-key header reaching a
commit.

**Why:** the old expression required an uppercase key followed by `=`,
so the same service credential in ordinary source/JSON/YAML was invisible.

**Enforced by:** `.husky/pre-commit --selftest` and its staged scan in gate
`[13]`.

### INV-SEC-086 — A remote database credential MUST be detected by the secret scan, and per-developer configuration MUST NOT be tracked

**Applies to:** repository changes, `.gitleaks.toml`, `.gitignore`

**Normative:** The repository gitleaks configuration MUST flag a
`postgres://` or `postgresql://` URI that carries a non-empty password for any
host other than loopback, a docker-internal name (a single-label compose service
or `*.docker.internal`) or an RFC 2606/6761 reserved example/test domain; an
interpolation or redaction placeholder in the password position is not a
credential. Per-developer local configuration (`.claude/settings.local.json`)
MUST be ignored, not tracked, so local credentials cannot ride into a commit.

**Falsified by:** a committed URI with a password for a provider pooler or
direct database host passing the `Scan for secrets` job; the rule firing on
`app:not-a-real-password@db.example.com`, `localhost` or `127.0.0.1`; `git
ls-files .claude/settings.local.json` printing the path.

**Why:** a tracked `.claude/settings.local.json` carried a remote database
connection string with its password in commits from 2026-06-03 to 2026-06-23.
The default gitleaks ruleset has no detector for that shape, so every gitleaks
run passed it; trufflehog found it. Rotation is an owner launch-day action
(`docs/ops/LAUNCH_PACKET.md`); history is not rewritten.

**Enforced by:** `.github/workflows/gitleaks.yml` job `Scan for secrets` loads
`.gitleaks.toml` rule `database-uri-with-password`, whose comment names its
local positive/negative sample proof (mutation-proved: deleting the rule fails
the positive samples, deleting its host allowlist fails the negative samples).
`.gitignore` lists `.claude/settings.local.json`.
`scripts/gitleaks-database-uri-rule.test.mjs` runs the rule over positive and
negative samples in `.github/workflows/workflow-guard-tests.yml`.

### INV-SEC-007 — Credential signature verification MUST be format-strict and total

**Applies to:** authentication signature verifiers

**Normative:** An untrusted
credential signature MUST be parsed according to the exact encoding required by
its declared algorithm. The parser MUST reject non-minimal integers, invalid
tags or lengths, truncated values, trailing bytes, and alternate encodings;
malformed input MUST produce an ordinary failed verification rather than an
uncaught parser exception. Test signatures MUST use that same wire encoding and
forged fixtures MUST be deterministic.

**Falsified by:** selecting ECDSA DER
solely because the first byte is `0x30`; accepting a sequence whose declared
length does not consume the input; throwing on a truncated attacker signature;
or feeding random raw `r||s` bytes into a DER API and relying on their first
byte not to collide with the DER tag.

**Why:** R122 — a forged-signature
regression failed about once per 256 runs because random raw bytes beginning
with `0x30` entered a partial DER parser. The handler remained fail-closed, but
the ambiguous parser and fixture made the authentication proof probabilistic.

**Enforced by:** real ES256, wrong-key, tamper, replay-counter, and
deterministic malformed-DER coverage in
`backend/src/auth/passkey-verification.helper.spec.ts`.

### INV-SEC-008 — Every client-input binding MUST be runtime validated

**Applies to:** backend

**Normative:** Every Nest handler parameter carrying
client-controlled body or query input MUST retain a runtime metatype that the
global `ValidationPipe` validates, or carry an explicit validating pipe. A
TypeScript annotation alone MUST NOT claim a constraint that runtime accepts
without checking. The global pipe MUST remain configured to transform,
whitelist, and reject unknown properties, and every published write body MUST
resolve to the same validated contract.

**Falsified by:** a keyless `@Body()` or
`@Query()` bound to `any`, `unknown`, `Record`, an interface, an erased
type-only import, or an undecorated class; a named binding whose literal union
or enum is documented but has no validating pipe; a top-level array with no
array validator; a weakened global pipe; or an OpenAPI write operation whose
request body is absent or free-form while the handler consumes structured input.

**Why:** R124 found three library filters whose TypeScript literal unions and
OpenAPI enums promised a closed set, while Nest emitted `String` and accepted
every value. The preceding whole-object gate deliberately did not inspect keyed
scalar bindings, global-pipe wiring, or the OpenAPI half, leaving the same
validation failure class able to return through a different binding shape.

**Enforced by:** `scripts/check-endpoint-dto-binding.mjs` (gate `[54]`) joins
the TypeScript AST and emitted metatype rules to `backend/openapi.json`, asserts
the global pipe contract and non-vacuity floors, and proves every verdict class
with positive and negative self-tests. The canonical school-fee payment method
vocabulary is enforced on both create and correction DTOs, including production
mobile-money writer values, by
`backend/src/finance/dto/payment-method-vocabulary.spec.ts`. Gate `[54]` also
serves INV-CONTRACT-038 for the `GET /app/version-check` query binding; the
rules that gate cannot see are stated in that clause. The batch-withdraw
`reason` shares the single withdraw's validated contract (non-empty, at most 500
characters) and is pinned by `backend/src/enrollments/enrollment-batch-withdraw-dto.spec.ts`.

### INV-SEC-009 — A security diagnostic MUST measure the control it names

**Applies to:** backend, edge, operations

**Normative:** A production diagnostic
that reports a security control as passing MUST derive that result from
authoritative state or from a probe whose principal exercises the control.
Connectivity through a bypass principal, hardcoded success, and the mere absence
of an exception are not evidence that RLS, a policy, or another access-control
boundary is effective. Missing or ambiguous evidence MUST report failure.

**Falsified by:** reporting RLS green from `SELECT 1` through `service_role`, or
when an expected table has no metadata row, RLS is disabled, or no policy is
present.

**Why:** R123 found two operator-facing endpoints that reported RLS
success without inspecting or exercising RLS, concealing precisely the isolation
failure they claimed to diagnose.

**Enforced by:**
`backend/src/common/health-admin.controller.spec.ts`.

### INV-SEC-010 — A correctness-relevant audit producer MUST have a truthful delivery path

**Applies to:** backend, portal, flutter, edge

**Normative:** An audit producer
used for authentication, authorization, money, or other security-relevant events
MUST be accepted for the legitimate actor roles that invoke it, or durably
queued before the originating workflow reports completion. Caller-controlled
identity fields MUST NOT confer attribution. A delivery failure MUST remain
visible or retryable; it MUST NOT be swallowed as if the audit record were
written.

**Falsified by:** ordinary-user logout events receiving 403 while the
client suppresses the error, or accepting a client-supplied user id as the event
actor.

**Why:** R123 found the shared audit logger invoked by ordinary
authenticated roles against an administrator-only endpoint; rejected logout and
denial events were silently lost.

**Enforced by:**
`backend/src/security/security-events.controller.spec.ts`,
`apps/portal/src/tests/lib/auth/securityAuditLogger.test.ts`,
`backend/src/grades/assessment-approval-audit.spec.ts`,
`backend/src/grades/hod-department-guard.spec.ts`, and
`backend/src/auth/impersonation-end-atomic.spec.ts` (an impersonation end and
its audit row commit in one transaction, so a failed audit insert leaves the
session open and retryable). The subscription-plan delete writes its audit row on
the same transaction as the delete and fails closed when that row cannot be
written, as proved by `backend/src/finance/finance-adjudication-writes.spec.ts`
and `backend/src/finance/finance-platform-writes.service.spec.ts`; and the enrolment CREATE audit names the authenticated actor rather than `system`
(`backend/src/enrollments/enrollment-create-audit.spec.ts`). Also: The READ access-audit path is covered by
`backend/src/audit/audit-read-persist-swallow.spec.ts` (a failed insert rejects,
so decrypted PHI is not released without its access row), the R70 contract in
`backend/src/audit/audit.service.spec.ts` (warn-only for best-effort mutations;
READ and money failures reject), the money-event path by
`backend/src/audit/audit-money-log-dead-catch.spec.ts` (a failed money audit is
reported at error level and surfaces through `logAwait`), and the enrolment
CREATE actor by `backend/src/enrollments/enrollment-create-audit-actor.spec.ts`
(the audit actor is a uuid or null, never the literal `system`).

### INV-SEC-011 — Equivalent sensitive authorization mutations MUST share step-up

**Applies to:** backend

**Normative:** Every production route that performs the
same sensitive authorization mutation MUST enforce the same session-bound
recent-reauthentication gate. Organization scope, role ceilings, MFA enrollment,
and endpoint aliases do not substitute for fresh credential proof. Read-only
inventory routes MUST remain usable without a mutation step-up unless
independently classified as sensitive.

**Falsified by:** one role-grant
controller requiring `RecentReauthGuard` while a second registered controller
can create, update, or delete the same `user_roles` rows without it; or any
mutation handler of `RoleGrantsController` (`/access/role-grants` issue and
revoke, school and platform) that admits a request without the same gate,
which in BFF web-session mode requires a live session-bound `ROLE_GRANT`
elevation (feature 42 US-42.4).

**Why:**
R123 found the primary role-management routes correctly guarded while the
parallel role-context surface allowed equal-level administrator grants from a
stolen but otherwise valid session.

**Enforced by:**
`backend/src/auth/role-context-reauth-wiring.spec.ts`,
`backend/src/auth/recent-reauth.guard.spec.ts` and
`backend/src/users/users-admin-remove-reauth.spec.ts` (DELETE /users/:id, which
deprovisions the same user_roles rows, carries the same step-up).
`backend/src/auth/role-grants/role-grants-reauth-wiring.spec.ts` and
`role-grants-elevation.spec.ts` (the canonical access_grants routes; found
2026-11-19 issuing grants with no step-up, which the earlier sweep missed;
mutation-proved: removing the guard from one handler fails the wiring spec).

### INV-SEC-012 — A direct authentication boundary MUST enforce principal lifecycle state

**Applies to:** backend, edge

**Normative:** Verifying a bearer signature is
necessary but not sufficient. Every direct authenticated boundary that can reach
privileged data or effects MUST also enforce the current account lock/disabled
state, the exact device session and logout-all cutoff state, and the tenant's
active lifecycle state. Lifecycle-read failures MUST fail closed as unavailable;
they MUST NOT be converted into a valid principal or a genuine authorization
denial.

**Falsified by:** an Edge function accepting `auth.getUser()` plus
`profiles.tenant_id` without consulting `user_sessions` or `tenants`.

**Why:**
R124 found locked users, revoked devices, and decommissioned tenants retaining
direct access to archives, reports, billing effects, imports, and passkey
registration until their JWT expired.

**Enforced by:**
`supabase/functions/_shared/edge-principal_test.ts` and focused wiring cases in
the affected Edge function suites. Long-lived backend transport revalidation is
covered by `backend/src/events/events.gateway.spec.ts` and
`backend/src/events/events.service.spec.ts`. The impersonation target lifecycle
(a locked or disabled target refused at start and on every effective request)
is covered by `backend/src/auth/impersonation-lifecycle-authority.spec.ts`.

### INV-SEC-013 — Destructive confirmation MUST be the exact validated literal

**Applies to:** backend, portal, flutter, edge

**Normative:** A destructive
confirmation value MUST be runtime-validated as the exact literal the contract
requires. Truthiness, string coercion, and type-only annotations MUST NOT
authorize a destructive transition.

**Falsified by:** `if (!body.confirmDelete)`
accepting the string `"false"`, an array, or an object as confirmation.

**Why:**
R124 found the self-erasure Edge route accepting every truthy JSON value as
permission to archive an account.

**Enforced by:**
`supabase/functions/gdpr-delete-data/index_test.ts`.

### INV-SEC-014 — Pre-authentication ceremonies MUST be opaque, isolated, and abuse-bounded

**Applies to:** backend, portal, flutter, edge

**Normative:** A pre-authentication ceremony MUST be keyed by an opaque,
single-use handle rather than a caller-supplied account identifier. Independent
ceremonies for one account MUST coexist, verification MUST consume only the
exact returned handle, and options for unknown, disabled, and credential-less
identifiers MUST be indistinguishable. Every pre-authentication issuer MUST
enforce durable per-identifier and per-network-source attempt budgets before
persisting or returning challenge state.

**Falsified by:** upserting a WebAuthn challenge on `(user_id, type)`, returning
a distinct status for a disabled email before login, verifying whichever
challenge is newest for a credential owner, or issuing challenges without a
durable identifier/IP attempt reservation.

**Why:** R124 found that an unauthenticated caller could overwrite any user's
in-flight passkey challenge, distinguish account lifecycle and credential
state, and issue unbounded ceremonies.

**Enforced by:**
`supabase/functions/webauthn-authenticate/persist-challenge_test.ts`,
`apps/portal/src/tests/lib/auth/passkey.test.ts`,
`backend/src/auth/auth-verification-adjudication.spec.ts` (email verification
challenges: per-address guess budget, verified-handle re-verify and resend
cooldown), and applied-schema dependency gates `[43]`/`[52]`.

### INV-SEC-015 — Primary authentication MUST establish a canonical session

**Applies to:** backend, portal, flutter, edge

**Normative:** A successful primary-authentication assertion MUST either create
a canonical authenticated session or issue a short-lived, single-use exchange
grant through the canonical identity provider. Account and tenant lifecycle
MUST be rechecked immediately before issuance, and a client MUST redeem the
grant and confirm a real session before reporting authentication success. A raw
user identifier is not an authentication result.

**Falsified by:** returning `success: true` and a user id after a passkey
signature without a session, minting a grant for a disabled account or inactive
tenant, or letting the portal navigate as authenticated before exchange
redemption confirms a session.

**Why:** R124 found the pre-login passkey verifier accepting a valid assertion
and advancing its counter while returning only a profile identifier, leaving
the caller unauthenticated to every JWT-protected BrightPath route.

**Enforced by:**
`supabase/functions/webauthn-verify-auth/session-exchange_test.ts` and
`apps/portal/src/tests/lib/auth/passkey.test.ts`; the NestJS ceremony, real
signature, counter/receipt compare-and-set and resolved provider-error paths
are exercised by `backend/src/auth/passkey-ceremony-commit.spec.ts`. Its
database/provider fixtures are not applied PostgreSQL locking/rollback or
managed-provider redemption evidence.


### INV-SEC-073 — A provider factor enrolment MUST accept the provider's real reply and MUST stay retryable

**Applies to:** the BFF TOTP enrolment adapter
(`backend/src/auth/web-ceremonies/gotrue-mfa-provider.helper.ts`) and any later
provider adapter that creates a second factor on the user's behalf.

**Normative:** The adapter MUST read the provider's documented enrolment reply in
full, under a stated byte bound sized from a measured reply (GoTrue embeds the QR
code as an SVG data URI); only that call may exceed the default provider-reply
bound. Every enrolment attempt MUST carry a provider factor name unique to that
attempt, so that a failed, abandoned or lost enrolment never makes a later attempt
fail. When the adapter refuses a reply whose factor it can identify, it MUST try to
remove that unverified provider factor before failing closed.

**Falsified by:** an enrolment that the provider accepted but the BFF answers 503
because the reply exceeded the bound; a second enrolment refused by the provider
because an earlier attempt left a same-named factor; or an identifiable unusable
factor left behind, while `gotrue-mfa-provider.enrol.spec.ts` passes.

**Why:** 2026-11-19 local staging (supabase/gotrue v2.197): every BFF enrolment of
the admin and operator accounts returned `503 AUTH.CEREMONY.UNAVAILABLE` because the
518 KB reply (406 KB QR SVG) exceeded the 256 KB provider-reply bound, after GoTrue
had already created the factor. Each retry then hit `422 mfa_factor_name_conflict`
for the empty-named orphan, so no staff account under the MFA policy could ever
enrol. Unit fakes returned small replies, so the defect reached dev in #574.

**Enforced by:** `backend/src/auth/web-ceremonies/gotrue-mfa-provider.enrol.spec.ts`
(real-size reply accepted, over-bound reply refused, unique name per attempt,
unusable factor removed; each mutation-proved), run by the canonical backend
receipt. The local staging login proof (the self-host BFF login test) additionally
enrols, activates and verifies TOTP for every staff account the MFA policy covers;
it is an executed, recorded act, not a gate.

### INV-SEC-074 — A BFF portal build MUST start without any identity-provider configuration

**Applies to:** the portal's startup environment validation (`apps/portal/src/lib/env/schema.ts`,
`validate.ts`, `validate-authenticated.ts`) and any later startup check of the web surfaces.

**Normative:** The portal is BFF-only in every build (ADR-005 rollout step 6; feature 42 FR-001):
the browser holds an opaque HttpOnly session and never a provider session or provider client.
Startup validation therefore MUST NOT require any identity-provider setting (Supabase URL,
publishable or anon key, project id). A provider setting that is present may still be checked for
format, but its absence MUST NOT stop the application from rendering.

**Falsified by:** a production portal build made without any `VITE_SUPABASE_*` value that fails to
render its sign-in page, or that answers "Environment validation failed", while
`apps/portal/src/tests/lib/env.test.ts` passes.

**Why:** 2026-11-19, local staging: the portal built from dev (123afca9ea) in BFF mode with only
the same-origin API base rendered "BrightPath could not load" (`Environment validation failed`),
because the env schema still required the three Supabase values of the removed direct-provider
mode. No browser journey could start. With the values optional, the same build renders the
sign-in form on staging.

**Enforced by:** `apps/portal/src/tests/lib/env.test.ts` ("accepts a production BFF env with no
Supabase configuration"; mutation-proved against the previous schema), run by the portal unit
suite.

### INV-SEC-075 — Every step of the portal's two-step sign-in MUST be reachable before the second factor

**Applies to:** `MfaPolicyGuard` exemptions on the cookie-session routes (`GET /auth/web-session/status`,
`/auth/web-session/mfa/enroll|verify|factors|challenge`) and the portal's MFA transport
(`apps/portal/src/lib/api/auth/web-session.ts`).

**Normative:** A portal session that still owes its second factor MUST be able to (a) read its own status
and session-bound CSRF proof, (b) list its own active factor references, (c) enrol and verify a TOTP factor,
and (d) answer a TOTP challenge, all through the cookie-session routes and nothing else. The portal MUST NOT
call the native bearer ceremony (`/auth/mfa/*`) for any of these steps. Every other route stays gated by
`MfaPolicyGuard` until the session holds current second-factor proof.

**Falsified by:** a local staging admin whose school requires two-step sign-in who, after entering the right
password, cannot enrol a factor or answer a challenge from the browser. Examples: "Your session has ended" on
"Add authenticator", a 403 from status, or a 503 from `/auth/mfa/*`.

**Why:** 2026-11-19, local staging, synthetic admin. After sign-in, the MFA_REQUIRED redirect reloaded the
page, which dropped the in-memory CSRF proof. The only way to read it back, `GET /auth/web-session/status`,
was MFA-gated and answered 403. The enrol ceremony (MFA-exempt, but CSRF-bound) then failed locally with
"Your session has ended". Separately, the sign-in step listed factors from `/auth/mfa/factors`, the native
bearer route, which the release profile does not admit for the portal (503). No admin could sign in.

**Enforced by:** `backend/src/security/mfa-enrolment-reachability.spec.ts` (each route of (a)–(d) reads as
MFA-exempt in the guard's handler-then-class order; mutation-proved on status) and
`apps/portal/src/tests/lib/auth/inv-sec-075-bff-mfa-signin.test.ts` (the sign-in transport uses only the
cookie-session routes; mutation-proved against dev's client).

### INV-SEC-076 — The platform operator's dashboard MUST be built only from control-plane reads

**Applies to:** the portal's platform-operator dashboard (`apps/portal/src/hooks/usePlatformDashboardData.ts`,
`apps/portal/src/pages/platform/PlatformDashboard.tsx`) and any other operator landing page.

**Normative:** The platform operator is denied every school-content operation (feature 37 FR-002,
O-37-1 decided "No"), and routes classified as school content are closed to every role. An operator
page MUST NOT request such a route, and MUST NOT make its own rendering depend on one. It is built
from control-plane reads only: the tenant registry, payment issues, quota breaches and system
health. Figures derived from school content (fee revenue, student or user totals) are not shown to
the operator.

**Falsified by:** the operator's dashboard requesting `GET /platform/dashboard/metrics` (or another
route in `backend/src/common/platform-operator-content-routes.ts`), or showing "Failed to load
dashboard" because such a route answered 403, while the tests below pass.

**Why:** 2026-11-19, local staging: the synthetic operator completed two-step sign-in and landed on
`/platform-admin/dashboard`, which showed "Failed to load dashboard" and "Backend Offline". The page
treated the metrics route as critical. That route is closed by design (`@Roles()`, classified school
content because its revenue sums schools' fee payments) and answered 403 in about 10 ms. The page
could never load for the only role that reaches it.

**Enforced by:** `apps/portal/src/tests/hooks/inv-sec-076-operator-dashboard.test.tsx` (the metrics
route is never requested; the dashboard loads from the tenant registry) and
`apps/portal/src/tests/pages/platform/PlatformDashboard.test.tsx` ("shows the operator no school fee
revenue, user or student totals"), both mutation-proved against dev's page and hook, run by the
portal unit suite.

### INV-SEC-077 — Provider credentials MUST have one custodian, and every V1 portal operation MUST use only the BFF session channel

**Applies to:** every client surface's credential stores (`scripts/session-custody-store-scan.mjs`)
and the operation catalogue's credential-channel field (`scripts/session-custody-channel-policy.mjs`),
as specified by feature 34 FR-002 and FR-003.

**Normative:** Exactly one session authority owns provider credentials on a surface. No second store
(browser storage, SharedPreferences, SQLite, logs, URLs, queued mutation bodies) may hold them. A
store that is still non-conformant is named individually in `KNOWN_NON_CONFORMANCES` with its reason
and reported as known, never as a pass. When a known store is fixed, its entry MUST leave the list,
so the store becomes a new violation if the persistence returns. In FIRST_SCHOOL_PORTAL_V1 every user
operation names the BFF_SESSION channel only. A Bearer-class or second channel, or a missing
channel, fails, and Bearer-class operations stay disabled until the custody decision is accepted.

**Falsified by:** a provider session persisted in a client store that is neither reported as a
violation nor named as a known non-conformance; a fixed store still listed as known; or a V1
operation naming a channel other than BFF_SESSION, while the tests below pass.

**Why:** 2026-11-19: the proofs that enforce feature 34 FR-002/FR-003 were cited by no clause, and
the workflow that runs them (`workflow-guard-tests.yml`) installed no backend dependencies, so every
PR that path-triggered it failed with `Cannot find module 'typescript'` (first seen on #579; the last
dev run was 2026-09-24). With the dependency installed, the store scan also failed: it still expected
`lib/auth/supabase-client.ts` as a known violation, which the ADR-005 BFF cutover had fixed, together
with `lib/tenancy/dbFactory.ts`.

**Enforced by:** `scripts/session-custody-store-scan.test.mjs` (including "a persisted session fixed
by the BFF cutover is a new violation if it returns", mutation-proved against dev's known list) and
`scripts/session-custody-channel-policy.test.mjs`, run by `.github/workflows/workflow-guard-tests.yml`.

### INV-SEC-078 — A portal request MUST target the same-origin BFF, never a backend named by VITE_API_URL

**Applies to:** every non-test source file under `apps/portal/src`.

**Normative:** Portal code MUST send backend requests, including health and version probes, to the same-origin `/api/v1` BFF (ADR-005). No source file may read `VITE_API_URL` (as `import.meta.env.VITE_API_URL`, `import.meta.env['VITE_API_URL']` or `getEnv('VITE_API_URL')`) to choose a backend.

**Falsified by:** a non-test portal source that reads `VITE_API_URL`; a portal request whose origin differs from the page's.

**Why:** Measured on local staging 2026-11-19: `apps/portal/.env.production` sets `VITE_API_URL` to the hosted backend, a local staging build inherited it, and `useBackendHealth` probed the hosted backend. The probe failed, so every signed-in page showed "Backend Offline" while the same-origin health endpoint answered 200. The version probe had the same shape. A local or staging build must never call a hosted backend, and a cross-origin call bypasses the BFF session and CSRF contract.

**Enforced by:** `apps/portal/src/tests/lib/inv-sec-078-no-cross-origin-api-url.test.ts` and `apps/portal/src/tests/components/pwa/OfflineIndicator.health.test.tsx` (mutation-proved: with the previous hook both fail).

### INV-SEC-142 — Hosted portal routing MUST reach the same-origin BFF before the SPA fallback

**Applies to:** portal Vercel templates, effective deployment configuration and
active portal deployment instructions.

**Normative:** `/api/(.*)` MUST precede the SPA fallback and forward to the
operator-supplied `BACKEND_ORIGIN`, retaining `/api`, the captured path and query.
The routing rule MUST NOT hard-code an upstream origin or use a public browser
variable to select it. A checked-in JSON generator MUST resolve the origin
before Vercel ingests configuration, fail on unset/malformed input without
echoing it, and preserve existing build gates and the complete root header
policy (INV-SEC-048 / INV-SEC-002). The origin is HTTPS without credentials,
path, query or fragment; HTTP loopback is permitted for local proof. Routing
MUST preserve BFF transport semantics: method, body, cookies, Origin, CSRF,
response status and redirects. Deployment instructions MUST name the origin
as a deployment-day input and MUST NOT prescribe an obsolete public API URL
setting for the portal.

**Falsified by:** generated routing serving `index.html` for an API call,
dropping `/api`, changing a canonical header, accepting an invalid origin, or
an active deployment instruction selecting a cross-origin browser backend.

**Why:** ADR-005 decision 5 requires API-before-SPA routing. The previous
SPA-only rewrite returned HTML for BFF calls and the guide prescribed a
cross-origin browser URL. Build-time substitution cannot repair configuration
already ingested by the provider. Local proofs do not establish live Vercel
cookie/forwarding behavior or release approval.

**Enforced by:** gate `[29]` of `scripts/ci-local-gates.sh` through
`scripts/portal-vercel-routing.test.mjs` and
`scripts/generate-portal-vercel-config.mjs`. Existing portal absence and Pages
parity tests additionally enforce INV-SEC-078 and INV-SEC-048.

### INV-SEC-080 — The BFF login per-address ceiling MUST be the configured abuse budget, never a tighter generic throttle

**Applies to:** `POST /auth/web-session/login` (`backend/src/auth/bff-web-session.controller.ts`), the release pre-gate per-address budget `ReleasePreGateThrottlerGuard` (`backend/src/common/guards/release-pregate-throttler.guard.ts`, configured by `RELEASE_PREGATE_LIMIT` / `RELEASE_PREGATE_TTL_MS`), the generic throttler tiers registered in `backend/src/app.module.ts` (`AppThrottlerGuard`, `THROTTLE_SHORT` / `THROTTLE_MEDIUM` / `THROTTLE_LONG`, listed once in `backend/src/common/guards/throttler-tiers.helper.ts`), and the durable password-login budgets in `backend/src/auth-ceremonies/password-login-budget.helper.ts` and `backend/src/common/session-custody/login-budget.helper.ts`.

**Normative:** The per-address ceiling on the BFF password-login operation MUST be the configured durable abuse budget. The login route MUST skip every module throttler tier by name (`@SkipThrottle({ short, medium, long })`); a cookie-only BFF call carries no bearer, so the generic tracker falls back to `req.ip`, and adding, renaming or re-limiting a tier that the skip list does not name re-throttles login and is a violation (the removed `@Throttle({ long: { ttl: 60000, limit: 10 } })` did exactly that). One per-address meter still runs in front of every route in a release-restricted runtime and is not a login tier: the `ReleasePreGateThrottlerGuard` pre-gate (INV-AUTHZ-043) increments one counter per `req.ip` for EVERY route in its own fixed `RELEASE_PREGATE_TTL_MS` window (documented default 120 per 60 s), exempts only `GET` health probes, and reads no `@SkipThrottle` metadata. It MUST NOT impose a tighter per-address ceiling than the login budget: the binding invariant is that the pre-gate per-address ceiling MUST be >= the configured login address budget, compared as a rate over the respective windows (`RELEASE_PREGATE_LIMIT / RELEASE_PREGATE_TTL_MS >= AUTH_PASSWORD_LOGIN_SOURCE_LIMIT / (AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS * 1000)`), and boot MUST fail closed (`validateAppEnv` -> `assertPreGateCoversLoginAddressBudget`) when it does not. Because the pre-gate counts the address's ordinary portal and sync traffic as well, an operator sizes it at or above the login budget; below that the shared-NAT 429 returns. The enforced ceiling is the source budget `AUTH_PASSWORD_LOGIN_SOURCE_LIMIT` per `AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS` (planning value 60 per 60 s, no compiled default); the session-custody ceiling `AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE` (planning value 60/min) binds once `AUTH_BUDGET_ADDRESS_MEASUREMENT_ID` names the LB-34 measurement and is report-only before that. The address budget is a fixed calendar window (`floor(epoch/w)*w`, refusal only at `count > limit`), not a sliding window: the maximum cross-boundary burst is 2 x the limit, i.e. up to 120 provider-bound attempts from one address in the short interval spanning a window boundary at planning values (2 x 5 = 10 per identifier per 900 s; 2 x 300 = 600 globally per minute). The per-identifier budget (`AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT`, 5 per 900 s), the global login ceiling (`AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT`, 300/min) and the feature-55 `auth.login` origin/target budget (`ABUSE_BUDGET_CONFIG.operations['auth.login']`, bound on the handler by `@AbuseBudget(AUTH_LOGIN_BUDGET)`) MUST remain enforced, so removing the generic tiers never removes the credential-stuffing or global bounds.

**Falsified by:** a configured `RELEASE_PREGATE_LIMIT` / `RELEASE_PREGATE_TTL_MS` whose per-address rate is below the configured login address budget while the service still boots; a generic throttle tier (decorator or module default) that 429s a shared address before the configured address budget is reached; a login burst of 15 distinct accounts from one address inside a minute where any attempt is refused; or the per-identifier/global budgets no longer refusing an over-limit attempt.

**Why:** Measured on local staging 2026-11-21: the route carried `@Throttle({ long: { ttl: 60000, limit: 10 } })`, while the same route already charges the durable per-identifier (5/900 s), per-address (60/60 s) and global (300/min) password-login budgets. Fifteen staff behind one school NAT signing in over a morning get 429 after the tenth attempt — the hard-coded decorator silently overrode the declared address budget the operator configures. The same symptom returns from the other direction if an operator sets `RELEASE_PREGATE_LIMIT` below the login address budget: the pre-gate counts the school's ordinary portal and sync traffic against the same address, so the binding ceiling must be the configured budget and the process must refuse to boot when the pre-gate is tighter.

**Enforced by:** `backend/src/auth/bff-web-session.http.spec.ts` tests titled `INV-SEC-080` (15 distinct accounts from one address all reach the credential check with the real module tier list installed via `throttlerTiers`; every configured tier is named in the login skip list; the configured source budget, the per-identifier 5/900 s limit and the global ceiling each still refuse) — mutation-proved: deleting the login `@SkipThrottle` fails the 15-account test (200 for attempts 1-5, 429 for the rest from the `short` tier) and the tier-binding test. `backend/src/auth/inv-sec-080-login-address-ceiling.spec.ts` (the boot assertion reads the real `deploy/selfhost/.env.example` values and the documented pre-gate default, rate-normalised across `RELEASE_PREGATE_TTL_MS`; the feature-55 `auth.login` claim is bound to `ABUSE_BUDGET_CONFIG` and the handler metadata) — mutation-proved: removing the `validateAppEnv` assertion fails the boot test.

`backend/src/cache/postgres-throttler.storage.spec.ts` test titled
`SEC-008 / INV-SEC-080` exercises the real `LoginBudgetGuard` with
`PostgresThrottlerStorage` and the SQL-evaluating table double: 60 distinct
identifiers at 59.900 s plus 60 at 00.100 s are allowed across the calendar
boundary, as specified in SECURITY_SPEC §1.2; the next attempt is refused with
`AUTH.RATE_LIMITED` and `Retry-After`. Removing measured-address enforcement
fails this test. This preserves the specified fixed-window policy rather than
claiming sliding-window enforcement.

### INV-SEC-082 — An identity-sensitive refusal MUST NOT be distinguishable by latency

**Applies to:** every unauthenticated or pre-authentication operation whose refusal could otherwise reveal whether an account, identifier or protected resource exists (password sign-in, invitation acceptance, recovery start and similar ceremonies), in every client channel.

**Normative:** When the work a refusal performs depends on whether the protected identifier exists (for example an early return after a lookup misses, versus an attempt write and a provider credential check when it hits), the operation MUST equalise the branches: either every refusal performs the same fixed-cost work, or every refusal finishes no earlier than one documented floor measured on a monotonic clock from before the first identity-dependent step. The floor MUST sit above the expected latency of the most expensive refusal branch and be recalibrated from measurement; work that only the existing-identifier branch performs and that cannot be padded MUST be detached from the response. Identical status and body are necessary but not sufficient.

**Falsified by:** an unknown-address sign-in refusal that returns after one query while a registered address's refusal also pays a provider password verification, with no floor or dummy work between them; or a floor clock that starts after the identity lookup.

**Why:** The 2026-11-26 red-team review found `BffSessionLifecycle.passwordLogin` answering an unknown address straight after one SELECT while a registered address also ran `beginLogin` and the GoTrue password grant (bcrypt, typically 100+ ms) before the same 401. The latency gap enumerated registered staff, parents and learners in every tenant even though INV-SEC-020 held for body and status; invitation acceptance already padded refusals to a floor (FR-026).

**Enforced by:** `backend/src/auth/bff-session-lifecycle.timing.spec.ts` (unknown, ambiguous and wrong-password refusals and a redacted outage all finish at the same floor on an injected monotonic clock; no extra wait once the floor has passed; an invalid floor fails construction) — mutation-proved: removing the `padToLoginFloor` call from `BffSessionLifecycle.passwordLogin` fails the equal-latency test. The invitation-accept floor is covered by its own FR-026 specs.

### INV-SEC-110 — Recovery start MUST be indistinguishable by body, status and caller-visible time for a known and an unknown address

**Applies to:** the anonymous password-recovery start (`POST /auth/web-session/recovery/start`, `RecoveryCeremonyController.startRecovery` and `RecoveryCeremony.startRecovery` in `backend/src/auth/web-ceremonies/`), and any later route or helper layered on it.

**Normative:** For a known address and an unknown address the operation MUST answer the same status and the same body, and MUST resume its caller after the same identity-independent work: the one identity lookup that both branches pay. Everything that only an existing account triggers (link issue, issue-budget refusal, provider delivery) MUST be detached from the response, so neither its latency, nor a delivery that never settles, nor an issue or delivery failure reaches the caller; such a failure MUST be recorded as a redacted ceremony signal instead. A route or helper layered on recovery start MUST NOT branch on existence and MUST NOT add a wait that only one branch pays. This is the recovery-start instance of INV-SEC-082, which already holds sign-in and invitation acceptance to equal latency.

**Falsified by:** a known address whose recovery-start call resumes later than an unknown address's (for example because link issue or delivery is awaited), a known-address call that does not resume while its delivery is still pending, a delivery or issue failure that changes the caller's status, body or timing, or a status or body that differs between the two.

**Why:** Security start-now item 26 (2026-12-04). Sign-in (INV-SEC-082) and invitation acceptance (FR-026 floor) were proven equal-latency; recovery start already detached its known-address work with `void this.issueAndDeliver(...)`, but no test held that property, so changing `void` to `await` would have reintroduced a latency oracle that enumerates registered accounts while every body and status check stayed green.

**Enforced by:** `backend/src/auth/web-ceremonies/recovery-ceremony.timing.spec.ts` (on jest's fake clock: a known and an unknown address resume the caller after the same 5 ms lookup with the same result, at the helper and at the HTTP route, whose 202 status is static; the caller resumes while the known address's delivery is still pending; a delivery failure, an issue outage and a spent issue budget each leave the caller's result and timing unchanged and are signalled) — mutation-proved: changing `void this.issueAndDeliver(...)` to `await` in `RecoveryCeremony.startRecovery` fails all five tests (known path resumes at 345 ms, or never while delivery is pending), and removing the delivery `.catch` from `issueAndDeliver` fails the delivery-failure test.

### INV-SEC-083 — A guess-limited attempt MUST be counted atomically before the guess is evaluated

**Applies to:** every server-side secret-guess budget (one-time codes, proof codes, claim tokens, verification challenges) whose counter lives in a shared row.

**Normative:** Each attempt MUST spend one unit of the budget in a single atomic statement that both increments the counter and refuses when the budget is already spent (`SET n = n + 1 WHERE ... AND n < limit`), and the presented secret MUST be compared only after that statement succeeded. A counter written by a read-then-compare-and-set on a version or on the previously read value is a violation: concurrent losers of the compare-and-set are evaluated but never counted, so one wave of N requests spends one attempt and the effective budget becomes the limit times the wave width. The spend that reaches the limit MUST make the secret unusable.

**Falsified by:** N concurrent wrong guesses against one row evaluating more than the configured limit of secrets, or leaving the counter below `min(N, limit)`; or a correct secret accepted after the budget was spent.

**Why:** The 2026-11-26 red-team review found the US-21.4 contact-change proof legs comparing the guessed code first and then counting it through a version compare-and-set whose losers threw the same refusal uncounted, so a session thief with a fresh re-authentication proof could multiply the per-leg guess budget by the request wave width. The auth-ceremony store's `attempt()` already counted with `attempt_count < limit` in the WHERE clause.

**Enforced by:** `backend/src/identity/identity-contact-change-proof.attempts.spec.ts` (a six-request concurrent wave against a limit of three on each leg evaluates exactly three codes, leaves the counter at the limit and cancels the change; the right code still works on the last attempt and is refused uncompared once spent) — mutation-proved: restoring the compare-then-CAS counting in the contact-change `verifyLeg` fails both wave tests.
### INV-SEC-101 — An identifier lookup MUST match the submitted value literally and refuse an ambiguous match

**Applies to:** every backend lookup that selects a row by an email address, phone number or other identifier supplied by a caller or read from an identity, and that matches case-insensitively (Prisma `{ equals, mode: 'insensitive' }`).

**Normative:** Prisma compiles `{ equals, mode: 'insensitive' }` to `ILIKE`, so `_` and `%` in the value are wildcards. Such a lookup MUST build its filter with `exactInsensitive()` from `backend/src/common/exact-identifier.helper.ts` (which escapes `\`, `%` and `_`), and a lookup whose result selects one subject (recovery, setup link, identity resolution, guardian import) MUST read `take: 2` and refuse when two rows match (`soleMatch()`), never pick one. Role names, currency codes and other server-owned constants are not caller identifiers and are out of scope.

**Falsified by:** a submitted `al_ce@school.org` or `a%@school.org` selecting the row of `alice@school.org` on any covered lookup; or two rows differing only by case being resolved to one of them.

**Why:** White-box attack plan finding F2 (AUTH-003, 2026-12-03): `RecoveryService.request` matched the address with a case-insensitive LIKE and an unordered `findFirst`, so a mailbox the attacker owns could select a victim's account and receive the victim's recovery token once a real notifier is wired. The login path already avoided this with `lower(email) = lower($1)`; eight other lookups (setup link, create-identity invitation check, guardian import, report-card recipient, rights subject key, import dedup, passkey options, e-mail whitelist) carried the same flaw.

**Enforced by:** `backend/src/common/exact-identifier.attack.spec.ts` (wildcard addresses never select a different stored address on recovery, setup link, create-identity, rights subject key, report-card recipient and guardian import; an exact different-case address still resolves; case-only duplicates are refused) - mutation-proved: removing the escape from `exactInsensitive` fails 10 tests, and restoring the pre-fix `RecoveryService` fails 4. Not yet wired to a gate: the CTO may add a Semgrep rule forbidding `mode: 'insensitive'` beside an `equals` on `email`, `phone` or `email_pattern` outside the helper (sites: `rg "equals: .*mode: 'insensitive'" backend/src`).

### INV-SEC-092 — An anonymous ceremony budget keyed on a client address MUST key on the normalised address, with an IPv6 client counted at its /64

**Applies to:** every anonymous budget charged with a client address: the password sign-in source budget, the login address budget (`LoginBudgetGuard` address key) and the recovery, setup and verification source budgets.

**Normative:** The address used as the budget key MUST be the normalised address produced by the same rule as the stock throttler tracker: an IPv4-mapped IPv6 address MUST key as its IPv4 address, and an IPv6 address MUST key as its /64 prefix. A raw `req.ip` MUST NOT be a budget key. Hosts that differ only in host bits inside one /64 therefore share one budget, and the per-identifier budget continues to bind one identifier across every address.

**Falsified by:** two IPv6 hosts inside one /64 (or an IPv4 address and its IPv4-mapped form) each receiving a fresh source or address budget, so an attacker rotating host bits exceeds a configured per-address limit.

**Why:** G3.5 (PREFLIGHT row, 2026-12-02). The generic throttle tier was already /64-normalised; the anonymous ceremony sources read `req.ip` directly, so the per-address ceilings were evadable by IPv6 host-bit rotation. Address keying on these routes remains a per-address ceiling, so a school NAT still shares it; that trade-off is not changed by this clause and is recorded as open in the G3.5 evidence.

**Enforced by:** `backend/src/auth-ceremonies/G3.5.shared-nat-ceremony-sources.spec.ts` (password sign-in source budget refuses the fourth host of one /64 and the fourth IPv4-mapped form; a different /64 keeps its own budget; the login address key is one key per /64 and per IPv4-mapped form; one identifier from six addresses is refused at the sixth). Mutation-proved: the pre-fix tree fails four of the five tests, and making `clientAddressKey` return the raw address fails the same four. The recovery call site is proved directly by `backend/src/auth-ceremonies/recovery.controller.spec.ts` (test titled `G3.5 keys the recovery source on the /64-normalised IPv6 address`): reverting `RecoveryController` to the raw `req.ip` fails it.

### INV-SEC-093 — Every email verification code issuance MUST spend one durable per-identifier budget unit, shared by generate and resend

**Applies to:** `POST /auth/verification/generate` and `POST /auth/verification/resend` (`backend/src/auth/auth-verification.service.ts`, and `spendVerificationIssue` in `backend/src/auth/auth-verification-challenge.helper.ts`).

**Normative:** Each code issuance for one email identifier, from generate or resend, MUST spend one unit of a durable per-identifier budget (`email-verify-issue-identifier:<identifier>`, 3 issuances per 3600 s, the value of FR-013 "3 issuances per account and purpose per 3600 s") before a code is minted or sent. A refused issuance MUST send nothing and mint no challenge. The budget is keyed on the identifier whether or not an account exists, so the refusal reveals nothing about the address. The per-address route tier (3 per 60 s on generate and resend) remains an outer bound and does not replace it.

**Falsified by:** a fourth code issued for one email inside 3600 s from generate or from resend; a refused issuance that still sends an email or creates a challenge; or an issuance budget that a fresh challenge handle resets.

**Why:** feature-05 route row for `/auth/verification/generate`, `resend` and `verify` requires "budgets per account and purpose". Before G3.5 round 2 the only issuance limit on these routes was the per-address tier, so one school address shared 3 issuances a minute and one email had no per-account bound on issuance. The verify attempt budget was already per identifier.

**Enforced by:** `backend/src/auth/auth-verification.issue-budget.spec.ts` (fourth generate refused and nothing sent; another email keeps its own budget; resend spends the same budget). Mutation-proved: removing the generate spend fails 3 of 3; removing the resend spend fails 1 of 3.

### INV-SEC-094 — Every email verification attempt MUST spend the FR-013 verify budget: 3 verifications per 900 s, per challenge and per identifier

**Applies to:** `POST /auth/verification/verify` (`spendVerificationAttempt`, `VERIFY_MAX_ATTEMPTS` and `VERIFY_WINDOW_SEC` in `backend/src/auth/auth-verification-challenge.helper.ts`).

**Normative:** Each verify attempt MUST spend one unit of `email-verify-attempt:<challengeId>`. A matched identifier and challenge pair MUST also spend one unit of `email-verify-attempt-identifier:<identifier>`, and a refusal on either budget MUST refuse the attempt. Both budgets take 3 attempts per 900 s, the values of FR-013 "3 verifications per 900 s". The owner's stricter value is kept; a looser value is a defect.

**Falsified by:** a fourth matched verification for one identifier inside 900 s, across challenges; a per-challenge or per-identifier verify budget above 3 per 900 s; or an identifier refusal that does not refuse the attempt.

**Why:** the verify budget was 5 per 600 s, looser than FR-013. The owner ruled that the spec's values are the authority.

**Enforced by:** `backend/src/auth/auth-verification.verify-budget.spec.ts` (the FR-013 values; a fourth matched verification across challenges is refused) and `backend/src/auth/auth-verification.service.spec.ts` (the per-challenge call is pinned at 3, 900). Mutation-proved: an identifier budget that no longer refuses fails the verify-budget spec 1 of 2.

### INV-SEC-113 — A durable job's payload MUST parse strictly for its kind and match its leased row's scope before any processor runs

**Applies to:** the durable job drain (`runDrainJob` in `backend/src/queues/job-drain-run.helper.ts`, `JobDrainService.dispatch` in `backend/src/queues/job-drain.service.ts`), the per-kind parsers and scope binding in `backend/src/queues/job-payload.helper.ts` and `backend/src/queues/job-payload-fields.helper.ts`, and every site in `backend/src` that inserts a `public.job_queue` row.

**Normative:** Every job kind (`queue/name`) that any backend producer enqueues MUST have exactly one strict payload parser, and the drain MUST run it on the leased row before the external-effect `dispatching` marker and before any processor. A payload with an unknown field, a wrong-typed field or a missing required field, or of an uncatalogued kind, MUST be refused. A tenant-scoped payload's `tenantId` MUST equal the row's `tenant_id` (a row without a tenant refuses it), and every school the payload names (the FR-003 authority envelope's leaf `organizationId`, or a payload `organizationId` / `schoolId`) MUST equal the row's `organization_id`; a global system kind MUST run on a row with neither. The processor MUST receive the tenant from the row, never a payload-chosen one. A refusal MUST mark the job `failed` at once with a fixed reason code (`JOB.PAYLOAD.UNKNOWN_KIND`, `JOB.PAYLOAD.INVALID` or `JOB.PAYLOAD.SCOPE_MISMATCH`), with no retry, and no log line or error report MAY carry payload contents.

**Falsified by:** a processor or provider effect running for a payload with an extra key, a wrong-typed or missing id, or an uncatalogued kind; a job processed whose payload `tenantId` (or envelope tenant or school) differs from its row; a refused job returned to `pending` or marked `dispatching`/`indeterminate`; a refusal whose log or Sentry report contains a payload value; an enqueue site in `backend/src` whose kind has no parser.

**Why:** security start-now item 32 (job-payload validation and least privilege for workers). Prisma connects as `service_role` and bypasses RLS, and every processor cast `job.data` to its expected shape, so a malformed or cross-tenant payload ran with whatever tenant it named; only the owed provider revoke (`parseOwedProviderRevoke`) was parsed.

**Enforced by:** `backend/src/queues/job-payload-admission.spec.ts` (per kind, an unknown field, a wrong-typed id, a missing id and a non-object payload are refused and recorded failed with no processor, no `dispatching` marker and no payload in logs; a tenant, envelope-tenant, envelope-school or system-scope mismatch is refused; a valid payload reaches its processor unchanged); `backend/src/queues/job-payload.helper.spec.ts` (the kind catalogue, row-tenant binding, school equality and nested shapes); `backend/src/queues/job-payload-catalogue.sweep.spec.ts` (every enqueue call site in `backend/src` names a catalogued kind or is a declared forwarder). Mutation-proved: removing the tenant equality check fails the admission spec's tenant-mismatch cases.

### INV-SEC-081 — A server-side request to a tenant- or caller-chosen destination MUST be vetted at egress, pinned to the vetted address and never follow a redirect

**Applies to:** every backend egress whose URL or host is supplied or stored by a tenant or caller (payment-gateway `collection_url` request-to-pay and status queries in `backend/src/finance/momo-request-to-pay.helper.ts` and `backend/src/finance/payment-provider-query-http.helper.ts` through `backend/src/finance/provider-egress.helper.ts`; provider webhooks; SMTP and other connection tests; any future fetch of a caller URL), and the shared non-public address list in `backend/src/common/ssrf-guard.ts` that all of them consume.

**Normative:** A write-time validator may only reject IP literals; the destination decision is made at the moment of the request. The backend MUST resolve the host once, refuse unless every answer is a public unicast address, connect only to the vetted address (a pinned lookup, so the client cannot re-resolve into a rebinding answer, and no environment proxy that would resolve on its behalf) and MUST NOT follow a redirect: a 3xx is a refusal, never a hop. A refusal raised before anything is sent is a definite failure. "Non-public" is one authoritative list in `ssrf-guard.ts`: loopback, RFC 1918, link-local and metadata, `0/8`, `100.64/10` shared CGNAT, `192.0.0/24`, the TEST-NETs, `198.18/15`, `224/4` and above; IPv6 unspecified, loopback, IPv4-mapped or compatible forms of any of those, `fe80::/10`, `fc00::/7`, `ff00::/8`, `2001:db8::/32` and the translation prefixes `64:ff9b::/96`, `64:ff9b:1::/48` and `2002::/16`. A consumer may refuse more, never less.

**Falsified by:** a tenant-chosen hostname resolving to `10.0.0.1` (or any listed range) that receives a request; a provider answer of `302 Location: http://169.254.169.254/...` that is followed; a request whose socket address differs from the vetted answer; any listed address accepted by `isBlockedAddress`.

**Why:** red-team review at dev `d61d06ebcc`: the gateway configure DTO rejected only IP literals and pointed at an egress check that did not exist. `raiseMomoRequestToPay` sent `axios.post(collection_url)` with the gateway bearer, default redirect following and its own DNS lookup, and the MTN/Airtel status queries `fetch`ed `collection_url` the same way, so a tenant admin could pivot the backend onto internal or metadata endpoints. The shared guard also accepted `100.100.100.200` (a cloud metadata address), CGNAT overlay hosts, multicast and NAT64/6to4 forms that embed a private IPv4.

**Enforced by:** `backend/src/finance/provider-egress.ssrf.spec.ts` (a name resolving to `10.0.0.1` is refused before any POST or GET; request-to-pay carries `maxRedirects: 0`, `proxy: false` and an agent pinned to the vetted address; a `302` to the metadata address is refused) and `backend/src/common/ssrf-guard.non-public-ranges.spec.ts` (every listed range is refused, adjacent public addresses are allowed). Mutation-proved: removing the egress vet or the added ranges fails these specs.

### INV-SEC-098 — Every outbound call site MUST be inside the egress guard or on a reviewed constant-destination allowlist, and a caller-chosen URL MUST NOT carry userinfo or reach a bare `fetch`

**Applies to:** every outbound network call site in `backend/src` and `supabase/functions` (global `fetch`, axios and the Nest `HttpService`, `node:https`/`tls`/`net` connections, SMTP transports, provider SDK clients, WebSocket clients), and the import worker's fetch of a job-supplied file URL in `backend/src/queues/processors/import.processor.ts`.

**Normative:** A destination that a tenant, a request or a queued job can influence MUST be reached only through the egress guard of INV-SEC-081 (`vetProviderEgress` / `providerEgressGet` in `backend/src/finance/provider-egress.helper.ts`, or the pinned webhook transport in `backend/src/queues/provider-webhook-delivery.helper.ts`): https only, no userinfo, every resolved address public unicast (IPv4, IPv6, IPv4-mapped and decimal, octal and hex host forms included), the connection pinned to the vetted address, and a 3xx answer refused rather than followed. `assertSafeFetchUrl` (validation only) MUST refuse userinfo and MUST NOT be followed by a bare `fetch`, because the resolution it checked is not the one the socket uses and `fetch` follows redirects. Every other outbound call site MUST be a literal provider origin or an operator-configured origin and MUST appear in the census allowlist with a reason, a destination class and a pinned site count. A new call site outside the guard and the allowlist, or an extra site in a listed file, fails the census; the author routes it through the guard or adds a reviewed entry.

**Falsified by:** a new `fetch`, axios, `https.request` or SDK call in a file that is neither the guard nor a reviewed allowlist entry; an import file URL on a name that resolves to `169.254.169.254` that receives a request; a public import host answering `302 Location: http://169.254.169.254/` that is followed; `https://public.example@10.0.0.1/` accepted by `assertSafeFetchUrl`; a connection whose socket address differs from the vetted answer.

**Why:** red-team item 7 of the security adversarial loop (2026-12-03). The inventory (`docs/evidence/security-07-egress-inventory-20261203.md`) found one tenant-influenced destination still outside the INV-SEC-081 guard: the import worker called `assertSafeFetchUrl` and then `fetch(safeUrl)`. That is a time-of-check gap (the socket re-resolves, so a DNS answer that flips to a private address after the check wins) and `fetch` follows redirects by default, so a public file host could bounce the worker to the metadata endpoint. `assertSafeFetchUrl` also accepted userinfo. Nothing stopped a new unguarded call site from appearing.

**Enforced by:** `backend/src/common/egress-guard.refusal-classes.spec.ts` (one case set per refusal class through the real guard: scheme, userinfo, non-public IPv4 and IPv6 literals, decimal/octal/hex host forms, a name resolving to a non-public address, redirect to a refused address, DNS rebinding via the pinned lookup, and the import worker refusing a metadata-resolving name and a redirect with no bare `fetch`) and `scripts/egress-census.test.mjs` (repo level, since it reads backend/src and supabase/functions; every outbound call site is guard or allowlisted with a reason; per-file site counts are pinned; guarded consumers hold zero raw sites). Mutation-proved: deleting the `169.254.0.0/16` refusal in `ssrf-guard.ts` fails nine refusal cases; deleting the redirect refusal in `providerEgressGet` fails five; dropping the pinned lookup from `vetProviderEgress` fails the rebinding case; adding a bare `fetch` to a new file or to the import worker fails the census.

### INV-SEC-016 — Production dependency license policy MUST fail closed

**Applies to:** every JavaScript production workspace and its installed
dependency graph

**Normative:** The production license scan MUST enumerate the production
dependencies across every active workspace, evaluate compound SPDX expressions
rather than matching one literal spelling, and reject a dependency that has no
permitted license branch. A scanner error, malformed report, or empty dependency
inventory MUST fail the job; it MUST NOT be interpreted as an absence of
forbidden licenses.

**Falsified by:** a versioned GPL-only dependency passing because the policy
tool compares one comma-delimited exact string; `MIT OR GPL-3.0` being rejected
despite its permitted branch; or an empty/error report returning success.

**Why:** The former workflow delegated policy to an exact-match option whose
input shape could not match ordinary versioned SPDX identifiers, so a real
copyleft production dependency produced a green legal-compliance result.

**Enforced by:** `scripts/check-production-licenses.mjs`, its positive,
negative, expression, empty-report, and error-report proofs in
`scripts/check-production-licenses.test.mjs`, and workflow integration coverage
in `scripts/test-security-workflow-guards.py`.

### INV-SEC-017 — Static analysis MUST prove complete scanner reachability

**Applies to:** Semgrep policy, target selection, scanner output, and every
surface the rules claim to inspect

**Normative:** Semgrep target roots MUST be derived from the rules' declared
include scopes, and the scan MUST cover both tracked files and non-ignored
untracked files in those roots from the exact working tree. Every derived root
MUST contribute scanned files, scanner errors MUST fail or match an exact
source-bound debt identity, and every custom rule MUST retain positive and
legitimate-negative behavioral canaries. A finding-count ratchet MUST NOT
report clean when parsing or target collection was partial.

**Falsified by:** a rule claiming an Edge scope while the invocation omits it;
a newly created source file being absent only because Git does not track it yet;
a Flutter argument contributing zero files to TypeScript rules; a new parser
error disappearing from the result count; or deleting a rule pattern while its
regression suite stays green.

**Why:** Independent rule and command-line scope lists had drifted in both
directions, while scanner errors and unexercised custom rules could turn an
incomplete scan into a plausible zero.

**Enforced by:** `scripts/check-semgrep-errors.py`,
`scripts/semgrep-target-roots.py`,
`scripts/test_brightpath_semgrep_rules.py`, and
`scripts/tests/semgrep-gates-regression.sh`.

### INV-SEC-018 — Database advisor debt MUST ratchet from a real live result

**Applies to:** the linked Supabase database advisor workflow

**Normative:** The advisor command MUST execute against the linked database and
its JSON result MUST be parsed before comparison. Every ERROR finding MUST fail,
and WARN findings MUST NOT exceed the reviewed baseline. A missing baseline,
command failure, non-JSON response, or blocking workflow step that cannot be
reached MUST fail rather than report a clean database.

**Falsified by:** one ERROR or a new WARN returning zero; a failed advisor CLI
being swallowed; or the advisor step living behind a predictably failing job
dependency and therefore never running.

**Why:** A database control is only evidence when the live advisor ran and its
severity result reached a blocking branch; workflow presence alone proves
neither.

**Enforced by:** `scripts/check-supabase-advisor.mjs` and the reachability and
failure-propagation checks in `scripts/test-schema-validation-guards.py`.

### INV-SEC-019 — An active security scan MUST target only an explicit allowlisted origin

**Applies to:** DAST and Nuclei workflow targets

**Normative:** An active scanner MUST refuse to run without an explicit target
and non-empty hostname allowlist. The selected target MUST be HTTPS on its
default port, contain no credentials, control text, shell metacharacters,
query, or fragment, and match an allowlisted hostname exactly. Untrusted
dispatch input MUST remain data and MUST NOT be interpolated into shell source.

**Falsified by:** a missing target being treated as success; scanning
`allowed.example.attacker.test`; accepting a CR/LF or command-substitution
payload; or a scanner process failure being followed by a manufactured report.

**Why:** Active scans have external effects. Ambiguous defaults or shell-bound
dispatch values can scan the wrong system or execute attacker-controlled text
inside the workflow runner.

**Enforced by:** `scripts/validate-zap-target.py`, `scripts/evaluate-scan-result.py`
(a scan run must bind its allowlisted target, its true exit status and a non-empty
parsed report before the workflow may report success), and the malicious-input,
missing-target, allowlist, and scanner-failure proofs in
`scripts/test-security-workflow-guards.py`.

### INV-SEC-084 — Workflow code MUST be immutable by reference and every workflow token MUST be explicitly scoped

**Applies to:** every `.github/workflows/*.yml` workflow, its step and job
`uses:` references, and the `GITHUB_TOKEN` scope of every job

**Normative:** Every non-local action or reusable-workflow reference MUST name
a full 40-character commit SHA (a docker action MUST name an `@sha256:`
digest) followed by a `# <version>` comment, so an upstream tag or branch move
cannot change the code a job executes and the github-actions update route can
still bump the pin. A floating reference is admitted only through a
shrink-only, reasoned exception list bound to exactly one occurrence, for a
reference that an existing guard still binds by literal text. Every workflow
MUST declare a top-level `permissions:` mapping, normally `contents: read`, so
token scope never depends on an unenforced repository setting; a wider scope
MUST be granted only on the job that demonstrably needs it, and `write-all`
MUST NOT be granted at any level.

**Falsified by:** a step using `owner/action@v3`, `@main`, a short SHA or a
mutable docker tag being accepted; a SHA pin without its version comment being
accepted; a workflow with no top-level `permissions:` (or `write-all`) being
accepted; or an exception entry that no longer occurs remaining green.

**Why:** Red-team review at dev `d61d06ebcc`: third-party actions in
secret-bearing deploy and release jobs (Vercel deploy, Slack notify, GitHub
release upload) and the self-hosted gitleaks scan floated on tags, so a moved
tag would execute with `VERCEL_TOKEN`, `SLACK_WEBHOOK` and the release token;
23 of 28 workflows declared no top-level permissions and relied on the repository
default token scope.

**Enforced by:** `.github/scripts/test-workflow-supply-chain.py` (hostile
canaries for every rejected shape plus the real workflow tree), run by the
`workflow-guards` job of `.github/workflows/workflow-guard-tests.yml`.

### INV-SEC-020 — Primary-authentication failures MUST remain identity-opaque

**Applies to:** every unauthenticated sign-in surface and its authentication
provider adapter

**Normative:** A failed primary-authentication attempt MUST return and render
one stable, generic credential-failure outcome regardless of whether the
identifier exists, the account is disabled, or the provider supplies other
identity-sensitive diagnostic detail. Provider error text and codes MAY be
recorded only through an approved internal diagnostic path; they MUST NOT be
forwarded verbatim through an adapter result, rendered UI, browser console, or
client-side telemetry. Browser conformance MUST
submit through the real production form and observe both the outbound value
and rendered result; merely searching a blank page for forbidden wording is
not evidence.

**Falsified by:** returning a provider's `User not found` or `email does not
exist` message from a sign-in adapter; logging that same provider detail to the
pre-authentication browser console or client error tracker; or an enumeration browser test whose
email/password fills and submit action are optional when the auth form is
missing.

**Why:** The R124 transition review found the portal forwarding
`AuthApiError.message` verbatim and a green browser assertion that tolerated
every form control being absent, so a provider wording change could disclose
account existence while both the product and its supposed security proof
passed review.

**Enforced by:** `apps/portal/src/tests/lib/auth/usernameAuth.test.ts`, the
resolved-error, thrown-error, audit-failure, and brute-force-path assertions in
`apps/portal/src/tests/contexts/AuthContext.test.tsx` and
`apps/portal/src/tests/security/penetration.test.ts`, the adapter assertions in
`apps/portal/src/tests/lib/auth/authService.test.ts`,
`apps/portal/src/tests/lib/api/auth.test.ts`,
`apps/portal/src/tests/integration/authentication.test.ts`, and
`apps/portal/src/pages/accept-invitation/AcceptInvitation.US-96.3.test.tsx`, the mandatory-form mutation checks in
`apps/portal/e2e/security-spec-assertions.check.ts`, and gate `[32]`'s
production-bundle browser run, whose exact security identities and outcomes are
bound by `scripts/portal-e2e-manifest.mjs` and
`scripts/verify-portal-security-report.mjs`; and the native adapter and rendered
surface proofs in `apps/flutter/test/core/auth/auth_actions_test.dart` and
`apps/flutter/test/features/auth/screens/login_screen_test.dart`.

### INV-SEC-021 — Native transport trust MUST fail closed in every build

**Applies to:** Flutter API and health transports, Android network-security
configuration, iOS App Transport Security configuration, and mobile release
configuration

**Normative:** Every Flutter build MUST use an absolute HTTPS endpoint and the
unmodified platform trust decision for certificate chain, hostname and validity.
Application code MUST NOT install a certificate-acceptance callback, custom
socket/client factory, process-wide HTTP override, extra trust root, cleartext
exception or platform transport-security exception. Debug and profile builds
MUST NOT have a weaker trust boundary than release builds.

Optional SPKI pinning MUST have no runtime or build-time activation path until
an exact, accepted mobile transport-trust ADR supplies the pin form/scope,
independently controlled overlap and rotation material, expiry monitoring,
staged rollout, old/offline-client recovery, signed emergency recovery and
accountable approval evidence. Pure SPKI parsing, hashing and evaluation
utilities MAY remain inert; they are not release authority. The first proposed
activation MUST update this clause and its mechanical gate in the same reviewed
ADR-bound change rather than enabling a dormant flag. A TLS failure remains a
transport failure and MUST NOT become cached authoritative truth or mutation
success.

**Falsified by:** a debug-only callback accepting an invalid certificate; an
Android debug trust anchor for user-installed interception CAs; a cleartext
localhost fallback; an ATS exception; a compile-time flag that can activate
stale pins; a custom Dio/`HttpClient` or socket factory; a health probe that
bypasses the API endpoint validator; or pinning activated without the accepted
ADR and recovery evidence.

**Why:** The R124 spec audit found release mode rejecting invalid chains while
debug/profile deliberately accepted them, Android debug trusted user-added CAs,
the default debug API used cleartext HTTP, and a dormant build define could
activate obsolete Render-era pins. That combination made development evidence
non-representative and allowed one unreviewed build argument to exchange a
known platform trust boundary for an unproved outage/interception policy.

**Enforced by:** `scripts/check-flutter-transport-trust.mjs` and its positive,
negative, missing-input and empty-walk mutation proofs in
`scripts/check-flutter-transport-trust.test.mjs` at gate `[58]`; `treeFloorProblems`
requires non-empty per-root floors (380 Dart, 10 Android, 8 iOS files) so an
empty walk fails; the walk skips
only an untracked symlink that git ignores (a tracked symlink is always
inspected even when it matches `.gitignore`, and an unanswerable ignore query
refuses); runtime endpoint
and untouched-adapter preservation coverage in
`apps/flutter/test/core/api/api_endpoint_test.dart`,
`apps/flutter/test/core/api/api_client_coverage2_test.dart`, and
`apps/flutter/test/core/offline/connectivity_monitor_test.dart`, executed by gate
`[40]`.

### INV-SEC-022 — A native credential-custody design MUST NOT be recorded as accepted without its evidence

**Applies to:** every trace, receipt, release-profile row and generated artifact
that states the status of a native credential-custody design (including
refresh-only storage in a platform-backed secure adapter), in particular
`docs/architecture/native-release-profile-approval.json`, operator custody
evidence receipts and requirement-trace rows

**Normative:** A statement that a native credential-custody design is
`ACCEPTED` MUST fail verification unless all three pieces of evidence exist:
this clause has landed in this file, the statement cites a threat-model
decision whose recorded status is Accepted, and the statement cites an ADR
whose recorded status is Accepted. Evidence is read from the repository, never
from the statement. The same design stated as `PROPOSED` MUST pass as a
proposal and MUST NOT enable any native release profile, SDK operation or
Bearer channel. An omitted status is no claim and is never accepted; any other
status string fails closed. Landing this clause is not itself acceptance of
any design: until the owner custody decision (OWNER-IDENTITY-001-NATIVE-CUSTODY
under OWNER-NATIVE-SECURITY-001) produces the accepted threat-model decision
and ADR, every accepted custody statement is rejected and the native release
profile stays disabled (ADR-007-A7).

**Falsified by:** an approval record with `session_custody_adr_status`
`accepted` that cites no accepted threat-model decision; a citation of a
Proposed ADR as evidence; a lower-case or decorated status accepted as
`ACCEPTED`; a trace that lists refresh-only custody as the accepted contract
while the threat model is pending; or a verifier that treats an omitted status
as accepted.

**Why:** BLUEPRINT 4.4 and `docs/security/NATIVE_SESSION_CUSTODY_REVIEW.md` label
refresh-only native custody "proposed, not an accepted contract", and CLAUDE.md
rule 3 keeps the at-rest representation a pending threat-model/ADR decision.
Feature 34 (BP-BLUEPRINT-0153-001) found no mechanical check stopping a trace or
approval record from stating the proposal as accepted policy, so a release
record could imply an approved custody design that no reviewer accepted.

**Enforced by:** `scripts/verify-session-custody-claims.mjs` (claims from the
native release approval record and `--claims` files; registry from this file's
clause headings, `docs/architecture/ADR/` and `docs/security/threat-models/`)
with its positive, negative, proposal, unknown-status and unreadable-input
proofs in `scripts/verify-session-custody-claims.test.mjs`; the pure verdict in
backend/src/common/session-custody/custody-claim.helper.ts (exported through
backend/src/common/graph-session-custody-policy-helper.ts), exercised by its
cases in `backend/src/common/session-custody/custody-claim.helper.spec.ts` and
`backend/src/common/graph-session-custody-acceptance.spec.ts`. The verifier is
not yet a numbered `ci-local-gates.sh` gate; wiring it is a separate change
that names this clause.

---

### INV-SEC-023 — Non-identity delegated OAuth MUST be a backend-owned, single-use ceremony

**Applies to:** every non-identity delegated-provider connection (classroom,
meeting, storage and similar providers) in `backend/src/integrations/**` and
every portal or Flutter surface that starts or completes one; identity sign-in
(ADR-005, `BP-IDENTITY-OAUTH-001`) is out of scope

**Normative:** NestJS alone MUST create the OAuth start record, generate
`state`, nonce where applicable and an S256 PKCE pair, handle the callback and
exchange the code. The start record MUST be single-use, expire within ten
minutes, persist only hashes of `state`, redirect and browser binding (the PKCE
verifier and nonce only encrypted), and bind tenant, principal, provider,
purpose, provider account, exact redirect and the initiating browser through an
HttpOnly cookie. A callback whose record is missing, consumed, expired, or bound
to a different tenant, principal, browser or redirect MUST be refused with one
identity-opaque code before any provider call; consumption MUST be a single
conditional update so exactly one concurrent callback wins. Tokens returned for
a different provider account than the record names MUST be discarded. Access and
refresh tokens MUST be stored only server-side and encrypted, and MUST NOT
appear in any API response, redirect URL, script-readable cookie, log or error
body. No client may construct a provider authorization URL or call a provider
business API with a delegated `Bearer` token; a provider that needs a browser
SDK requires a separately accepted contract (FR-004) and never widens token
custody. Every delegated operation MUST stay unreachable in every runtime until
an approved release profile admits it.

**Falsified by:** a replayed `state` accepted from a second browser, principal,
tenant or redirect; two concurrent callbacks that both exchange; a provider
call made before the record is verified; a token, code, verifier or `state` in a
response body, URL, log or fixture; a portal file building an
`oauth2`/`authorize` URL or sending `Authorization: Bearer` to a provider host;
an endpoint returning `access_token` to the browser; or a delegated route
reachable in a development or test runtime while its flag is off.

**Why:** Feature 73 found the Google Classroom, Microsoft Teams and Zoom
prototypes building authorization URLs in the browser, reading
`integration.access_token` and calling provider APIs with browser `Bearer`
tokens, and the Classroom sync endpoint trusting a browser-supplied course
list. No backend start record, `state`, PKCE or callback existed, so any script,
browser or replayed link could obtain or reuse a provider credential.

**Enforced by:** `backend/src/integrations/provider-custody-oauth-policy.helper.spec.ts`
(state/PKCE generation, binding and refusal matrix, secret canary, browser-SDK
contract), `backend/src/integrations/provider-custody-oauth.service.spec.ts`
(replay, concurrency, account mismatch, encrypted custody, no secret in any
response) and `backend/src/integrations/provider-custody-admission.guard.spec.ts`
(every delegated route disabled in every runtime), executed by the canonical
backend battery; the portal boundary test
`apps/portal/src/tests/integrations/provider-custody-boundary.test.ts` executed by the
portal Vitest gate; and the `brightpath-browser-provider-oauth` and
`brightpath-browser-provider-bearer` rules in
`.claude/semgrep/brightpath-invariants.yml` under the semgrep invariant ratchet
(gate `[8]`).

---

### INV-SEC-024 — Credential migration MUST remove obsolete plaintext before admission

**Applies to:** native persisted-session migration and critical startup

**Normative:** Migrating a session from preferences to platform secure storage
MUST preserve an existing secure session without overwriting it with the legacy
copy. When no secure session exists, migration MUST verify the secure write by
reading it back before deleting the legacy value. Successful initialization
MUST leave no legacy plaintext value even if a secure session already existed.
A read, write, verification, or deletion failure MUST prevent authentication
initialization and present a localized retry surface without credential values
or raw exception text. Retrying MUST rerun migration safely and MUST NOT create
concurrent startup attempts. This clause does not authorize plaintext fallback
or establish device backup/key-invalidation guarantees.

**Falsified by:** successful initialization retaining the old preference;
overwriting a current secure session with stale plaintext; deleting the only
copy after a failed/unverified secure write; or opening the application after
migration failed.

**Why:** The old migration returned immediately whenever secure storage already
contained a session, leaving the reusable plaintext credential indefinitely.
Its catch-all also treated storage and cleanup failures as successful startup.

**Enforced by:** native migration and recovery-surface regression/preservation
tests in `apps/flutter/test/core/auth/secure_supabase_local_storage_test.dart`
and `apps/flutter/test/startup_recovery_test.dart`, executed by gate `[40]`.

### INV-SEC-025 — Request-triggered refresh MUST distinguish outage from lost credentials

**Applies to:** native API interceptor and its foreground/background refresh worker

**Normative:** A request-triggered refresh MUST distinguish success, absence of
usable refresh credentials, explicit provider rejection, and an unavailable or
indeterminate result. Transport, timeout, provider 5xx/rate-limit, unknown
provider error, malformed success, and local-storage failures MUST NOT instruct
the interceptor to clear the local session. An SDK refresh failure MUST NOT
silently launch a second raw-HTTP refresh. Raw Auth transport is permitted only
when the SDK is not initialized in that execution context, and MUST use the
validated canonical provider configuration with bounded timeouts. An
indeterminate refresh MUST return a non-successful request outcome and preserve
queued intent/retry budgets. A stale SDK result that the SDK declined to install
MUST NOT be independently persisted or used for a request retry.

**Falsified by:** a failed refresh connection returning the terminal null result
and deleting stored identity; a 503 or unknown 400 being treated as revocation;
a malformed 200 replaying the business request; or an SDK error causing raw
refresh fallback.

**Why:** The background refresh catch-all returned null for every failure,
causing a connectivity problem to sign a legitimate offline user out. The
foreground catch-all could also start an uncoordinated second token rotation.

**Enforced by:** `apps/flutter/test/core/api/native_session_refresh_test.dart`,
`apps/flutter/test/core/api/auth_interceptor_coverage_test.dart`, and
`apps/flutter/test/core/api/auth_interceptor_revoked_identity_test.dart`,
collected by gate `[40]`.

**Limits:** This clause governs the request-triggered worker and interceptor's
own effects. The SDK's independent automatic refresh, cross-engine session
serialization, crash-atomic custody and account-change/clear fencing remain
open requirements in the native custody review; this repair is not full native
session conformance.

### INV-SEC-026 — Supabase token algorithms MUST bind to disjoint trusted key sources

**Applies to:** every backend Supabase user-token verification path, including
native Passport, BFF provider credentials and pre-controller global guards.

**Normative:** All paths MUST use one shared verifier. The untrusted token
header MUST select exactly one closed algorithm: ES256 with an exact JWKS kid
bound to an EC P-256 public key; RS256 with an exact JWKS kid bound to an RSA
public key of at least 2048 bits; or HS256 only with an explicitly configured
legacy shared secret. JWK algorithm/use/key-operation metadata, when present,
MUST permit that verification. Public keys MUST NEVER be used as HMAC secrets.
The required project issuer, authenticated audience, expiry and existing
path-specific session claims MUST remain enforced for every algorithm.
JWKS discovery MUST derive only from the configured project origin, disallow
redirects, bound fetch duration and share an expiring in-memory cache with
single-flight, rate-limited refresh on missing kids and failures, and MUST read
at most a fixed byte cap of JWKS body (declared length and streamed total).
A bearer MUST be verified once per request, with the outcome shared by every
global guard and the Passport strategy; "no bearer" MUST be distinguished from
"bearer present but unverifiable", and policy guards MUST refuse the latter.
Unsupported
algorithms, absent/unknown asymmetric kids, unavailable required keys and
expired caches without successful refresh MUST fail authentication closed.
Startup MUST refuse configuration lacking a usable issuer/discovery origin.

**Falsified by:** a token-selected URL being fetched; a public-key-byte HMAC
forgery being accepted; a valid signature with an unknown kid passing; any
former path keeping independent verification; expired keys being trusted after
a discovery failure; random kids causing more than one fetch per interval; an oversized JWKS body
being buffered; or a guard skipping its policy for a bearer that a later guard
authenticates.

**Why:** Local Auth and hosted Supabase signing-key transitions issue ES256
access tokens that an HS256-only backend rejects. Supporting asymmetric keys
without explicit binding risks algorithm confusion or attacker-driven fetches.

**Enforced by:** `backend/src/auth/supabase-token-verification.helper.spec.ts`,
`backend/src/auth/supabase-token-call-sites.spec.ts`,
`backend/src/auth/request-bearer-single-decision.spec.ts`,
`backend/src/auth/supabase-verification-config.helper.spec.ts`, and
`backend/src/auth/supabase.strategy.spec.ts`.

### INV-SEC-033 — Raw SQL text MUST be literal or an asserted identifier

**Applies to:** backend (`backend/src`, excluding specs)

**Normative:** SQL text handed to PostgreSQL through Prisma MUST be a literal.
Values travel as bound parameters through the `Prisma.sql`, `$queryRaw` and
`$executeRaw` tagged templates. `$queryRawUnsafe` and `$executeRawUnsafe` MUST
NOT receive a non-literal SQL string, `Prisma.raw` MUST receive only a literal
or an identifier that passed `assertSafeIdentifier` (a letter-first plain
identifier, or a member of a closed `allowed` list such as the row lock modes), and `Prisma.sql` MUST NOT
be called as a function nor `$queryRaw`/`$executeRaw` be given SQL built by
interpolation or concatenation. A template passed to `Prisma.raw` is accepted
only when every interpolation is such a guarded call. No pre-existing finding
is baselined: every dynamic identifier is routed through the one shared runtime
guard `backend/src/common/safe-sql-identifier.helper.ts`, so the invariants
ratchet stays at its zero baseline.

**Falsified by:** a request-derived or otherwise variable string reaching
`Prisma.raw` or an `*Unsafe` method; a template with one guarded and one
unguarded interpolation; a SQL string built with `+` or interpolation and passed
to `$queryRaw`.

**Why:** Prisma binds `${...}` in tagged templates, but `Prisma.raw` and the
`*Unsafe` methods splice text into the statement. The service role bypasses RLS,
so an injected statement runs with full database authority.

**Enforced by:** the `brightpath-no-dynamic-unsafe-raw-sql`,
`brightpath-no-unguarded-prisma-raw` and `brightpath-no-built-prisma-sql-text`
rules in `.claude/semgrep/brightpath-invariants.yml` under the fingerprint
ratchet `scripts/semgrep-invariants-ratchet.sh` (gate `[8]`), with positive and
negative canaries and mutation proofs in
`scripts/test_brightpath_semgrep_rules.py` (gate `[30]`).


### INV-SEC-035 — Optional server capability activation MUST default off, fail closed and be operator-containable

**Applies to:** every backend capability that adds an authentication path or
secret-bearing store behind configuration, starting with the ADR-005 BFF cookie
session (`AUTH-WEB-AC-009`).

**Normative:** Activation MUST require an explicit enable flag that defaults
off; while off, no behaviour changes, no BFF guard or route is registered, and the
validated environment gains no default value. Unset, the empty string and
`false` all mean off; any other enable value (`yes`, `1`, `TRUE`, a single
space) MUST refuse boot. Whitespace is never trimmed, so a whitespace-only
value is neither empty nor `false`. With the flag `true`, every key-version reference, the active key version and every
lifetime (for BFF: idle and absolute timeout) MUST be explicit with no default,
and startup MUST refuse any missing or malformed one, naming variables only.
The actual lifetimes are an owner decision recorded in
`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` (starting values
idle 3600 s, absolute 43200 s, provisional, calibrated on staging) and stay
owner-supplied environment values with no code default; ADR-005 Decision item 4 requires idle/absolute
expiry but carries no lifetime values. This clause fixes validation limits only
and they never refuse a value the record permits, except the 60 s idle sanity
floor (the record's rail has none): idle at least 60 seconds, absolute at most 90 days (7776000 s)
and idle not above absolute (the record's rail is idle <= absolute <= 90 days;
its login, refresh and provider-timeout rails are not configured here), plain decimal seconds without leading
zeros, at most 8 key versions, ids of 1-32 `[A-Za-z0-9]` characters unique
case-insensitively with no empty list entry, an active key version that equals
a listed id exactly (case-sensitive, although uniqueness is not), and keys of 32 bytes in canonical
base64url, with every handle and encryption key across all versions distinct.
`BFF_WEB_SESSION_ENABLED` is itself the operator kill switch, as the draft
feature specs (`**Status:** Draft`, line 6 of each) define it: setting it to `false` (or
leaving it unset) turns the BFF config off (no cookie guard or route exists in this slice) without touching existing
authentication (Bearer validation), and with it off the backend MUST boot without key or lifetime
variables, even when they are empty or malformed. There is no second switch; the enable flag alone decides. The offline OpenAPI export is the one documented exception: with `SWAGGER_EXPORT=true` in the non-serving export entry, the web-session controller is registered so `backend/openapi.json` documents its routes, but no BFF guard is registered, the runtime provider is null and nothing listens, so every route answers 404. Empty-string values of every
BFF variable MUST pass the startup schema while the path is off. Secrets
MUST be referenced by variable name; the loader decodes them at boot only to
validate shape and distinctness, later slices read values by name at use, and
they MUST never appear in log lines, error messages or the serialised config
object. Joi's `ValidationError` echoes the whole input in `_original` and
`details[].context.value`, so it is never thrown: the app's ConfigModule
`validate` hook (`backend/src/app-env-validation.ts`) throws only plain
`Error`s (or `BffConfigError`) whose text names variables. Only two limits
are shared with the credential custody helper, the key size (`BFF_KEY_BYTES`)
and the version count (`BFF_MAX_KEY_VERSIONS`), both imported so they cannot
drift. The key-id pattern is NOT shared: the loader accepts `[A-Za-z0-9]{1,32}`
and the custody helper accepts the wider `[a-zA-Z0-9_-]{1,32}`, so every id the
loader accepts is also accepted by custody but not the reverse, and a change to
either pattern is a separate edit. The custody helper's constructor itself MUST
refuse any key material reused across slots or versions, so the guarantee does
not depend on the loader having run. The variables named by the owner-decision
record are `BFF_WEB_SESSION_ENABLED` (enable flag),
`BFF_SESSION_KEYS` and `BFF_SESSION_ACTIVE_KEY_ID`. Decided (CTO
ruling R-B, 2026-10-20 03:05, on the PR #328 review; also recorded in
`OWNER_DECISIONS_2026-10-07.md` under the session-key custody decision): `BFF_SESSION_KEYS` is a comma-separated list of non-secret key
IDS, and the key material lives in per-id Sensitive variables
`BFF_HANDLE_KEY_<ID>`/`BFF_ENCRYPTION_KEY_<ID>` read by name only, where `<ID>` is the
listed id UPPER-CASED (id `v1` reads `BFF_HANDLE_KEY_V1`). The
custody rules of OPS-KEYS-001-CUSTODY apply to those material variables:
generate locally on the owner's machine, paste once into Vercel as Sensitive,
never write to a file, note or backup, record only the key id, creation time
and a 12-hex fingerprint prefix, and rotate every 90 days by overlap (add,
switch active, keep the old key at least the absolute lifetime and until no
rollback target predates the addition, then remove). The lifetime variables
`BFF_IDLE_TIMEOUT_SECONDS`/`BFF_ABSOLUTE_TIMEOUT_SECONDS` and the per-id
material variables `BFF_HANDLE_KEY_<ID>`/`BFF_ENCRYPTION_KEY_<ID>` (`<ID>` upper-cased) are unnamed
in the owner-decision record and are this slice's choice (the latter per R-B). The key list and active id implement
ADR-005 Decision item 3 (key custody: versioned keys, rotation by overlap, new
sessions use the active version only). `features/feature-42-web-native-credentials.md`
(lines 293, 325) and `features/feature-05-auth-ceremonies.md` (line 376) define
`BFF_WEB_SESSION_ENABLED` as the kill switch. This clause matches them only on the name and
on Bearer validation being untouched. It does not yet satisfy feature-42 line 325, which also
requires that disabling revokes BFF rows and cookies: in this slice, disabling only turns
the BFF config off, because this slice creates no sessions and so has nothing to revoke. The
revocation of BFF rows and cookies on disable is required by feature-42 line 325 and lands
with the session-store slice, not with this activation config. Validated lifetimes are in seconds
(`BffLifetimeSeconds`); the lifecycle helper's millisecond policy is a different
type, and a later slice MUST convert explicitly and supply its login and
refresh attempt windows (not configured here).

This clause is partial groundwork for `AUTH-WEB-AC-009` only: no guard consults
the kill switch yet, and AC-009's metrics, audit and revocation, and
`AUTH-WEB-AC-002`/`AUTH-WEB-AC-003`, are untouched and belong to later slices.
The numeric limits above are validation bounds only; the lifetimes are the
owner's decision and stay owner-supplied with no default; the Bearer-untouched property is a design constraint of this module
(it imports no strategy or guard, pinned by its spec) and is proven end to end
only when a guard slice lands.

**Falsified by:** activation with the flag unset; a defaulted lifetime or a
default written into the environment; startup succeeding with a missing or
malformed key or lifetime while `BFF_WEB_SESSION_ENABLED=true`; startup refusing with
the flag false or unset for want of keys or lifetimes; any second kill-switch
variable existing or changing the outcome; an empty BFF variable aborting boot while off; a mistyped enable
value being accepted; an active key version matching case-insensitively;
idle below 60 s, absolute above 90 days (7776000 s) or idle above absolute being accepted,
or an absolute of exactly 7776000 s being refused;
a lifetime with a leading zero, a non-digit or more than 10 digits being accepted;
more than 8 key versions, an id outside 1-32 `[A-Za-z0-9]`, a duplicate id
(any case) or an empty list entry being accepted; a key that is not 32 bytes
(31 or 33) or not canonical base64url being accepted, or a valid key containing
`-` or `_` being refused; turning the BFF config off affecting Bearer authentication; a material variable name built from the id without upper-casing it; a key value in an error, log
or serialised config, or a Joi `ValidationError` (carrying the whole environment) thrown from startup validation; a key reused across slots or versions being accepted by the loader or by the
custody constructor; an active key id absent from `BFF_SESSION_KEYS` being accepted,
or the first listed key being treated as active in place of `BFF_SESSION_ACTIVE_KEY_ID`;
the app's ConfigModule not using `validateAppEnv` as its `validate` hook.

**Why:** A dormant secret-bearing auth path that can switch on by omission, or
that cannot be contained during an incident, is an unreviewed attack surface.

**Enforced by:** `backend/src/auth/bff-config.helper.spec.ts` and
`backend/src/auth/bff-session-crypto.helper.spec.ts` and
`backend/src/app-env-validation.spec.ts` and
`backend/src/auth/bff-registration.spec.ts` (switch-off registration, offline-export exception) and
`backend/src/auth/bff-web-session.http.spec.ts` (switch-off 404, cookie attributes, session-ceremony idempotency isolation) and
`backend/src/auth/bff-web-session.runtime.spec.ts`, run by the `Run unit tests
with coverage` step (`npm run test:cov`) of `.github/workflows/backend-deploy.yml`.
The owner-decision env-name assertions run in
`scripts/check-bff-config-contract.test.mjs` under local gate `[41]`, where the
repository documents are available. Canonical backend Jest mounts only the
backend and retains its schema-name assertions without reading repository docs.
The local mirror does not run Jest or enforce the remaining runtime behavior.

### INV-SEC-036 — Provider callbacks MUST be authenticated by server-side re-query bound to the stored payment; source networks are config-driven defence in depth only

**Applies to:** every Edge Function or backend route that accepts an unsigned
provider callback (currently `mpesa-webhook`, Daraja STK Push).

**Normative:**

1. A source-address allowlist is DEFENCE IN DEPTH ONLY. IT IS NOT
   AUTHENTICATION and MUST NOT be the control that decides whether a callback
   may change state: no Supabase document guarantees that any client-address
   header is unforgeable on hosted Edge Functions.
2. Authenticity is established in two steps, both BEFORE any state change
   (reference repair, receipt write, failure flip, credit, or replay
   re-settlement):
   a. Re-query the transaction server-side (Daraja STK Push Query) with the
      credentials of the merchant that initiated the checkout, resolved
      server-side from the stored payment by its CheckoutRequestID (see the
      provider account scope paragraph below). The provider's answer must agree on
      CheckoutRequestID, MerchantRequestID (when returned) and ResultCode.
      Daraja's documented answer carries no amount, account or receipt, so
      this step cannot bind them. Only if an answer ever carries an `Amount`
      is it compared: it must equal the callback's amount exactly, and an
      answer with an `Amount` against a callback with none is a mismatch.
   b. Bind the callback to the STORED local payment found by the confirmed
      CheckoutRequestID (`_shared/mpesa-local-binding.ts`): exactly one row,
      a tenant, currency exactly `KES` (a NULL, missing or any other stored
      currency is refused: NULL does not pass as "KES by default") and, for a
      success callback, an amount exactly equal to the stored amount. A reference present in BOTH
      `payments` and `subscription_payments`, or in several rows, is
      resolved only by the server-authored initiation identity described
      below, else it is a permanent tenant-less 403 mismatch (never a retry
      loop), so the amount is never checked against one row and settled
      on another; a replay re-settles with the STORED row's amount, never the
      callback's. A mismatch is rejected (403) with no state change and is
      never quarantined from the webhook (the callback amount is
      unauthenticated); the
      reservation hint in the callback URL is accepted only when it agrees
      with the durable alias or the exact mapped row written at initiation.
   Every later lookup of the payment row (idempotency, replay, pending) MUST be
   scoped to the tenant the binding returned, and a confirmed reference with no
   stored payment at binding time MUST NOT be settled from any row that
   appears afterwards. The reference repair write is itself a state change: it
   runs after the re-query and only for a reservation whose stored amount and
   currency agree with the callback.
   The callback `MpesaReceiptNumber` is not part of either step and remains
   unauthenticated provider-supplied data (CTO ruling 2026-10-19 22:00). It is
   REFERENCE DATA ONLY: it MUST NOT be written to the payment row before the
   re-query-gated settlement has completed, it is then stored best effort for
   reconciliation and display (a failed or colliding write never changes the
   outcome), and no credit, idempotency or replay decision may depend on it,
   alone or with other fields. The confirmed body is kept in `webhook_logs`.
   A replay of an already settled payment writes nothing to `payments`
   (`payments.receipt_number` is `NOT NULL`, so there is no unset receipt to
   heal).
3. Outcomes: a Daraja answer that contradicts the callback, or a
   stored-payment mismatch: 403, no state change. No non-2xx Daraja status is
   a verdict. An outage, 408/429/5xx, a missing or refused credential
   (401/403), ANY other 4xx (it may be our own shortcode, passkey or base URL;
   reported separately as a configuration error), an `MPESA_ENVIRONMENT` that
   is not exactly `sandbox` or `production`, a malformed answer, Daraja's
   "still under processing" ResultCode 4999, or an unexpected error before the
   provider confirmed the callback: 503 with `ResultCode` 1, never a credit,
   never an ACK and never a silent drop. A 403 is permanent: this function never
   asks the sender to retry it, and whether Safaricom retries anyway is not
   documented in this repository. Its durable `webhook_logs` record MUST be written first and, when it cannot be,
   the answer is a retryable 503. The two Daraja calls share one total time
   budget and the OAuth token is cached until shortly before it expires.
   Rejections and outages are logged with a null tenant and without the
   callback body, under a deterministic per-(outcome, CheckoutRequestID)
   `event_id` so provider retries collide on the unique index instead of
   accumulating rows; only a stored-payment mismatch is logged, with the stored
   row's tenant. No log row's tenant is ever resolved from the callback's own
   CheckoutRequestID, and the raw body is retained for the error record only
   after the provider has confirmed the callback.
   Local binding by reference: `payment_reference` is not unique across tenants
   (`subscription_payments` is unique only per tenant, invoice and reference, and
   a manual payment accepts a caller-chosen reference AND a caller-chosen
   status, so a planted row may be `pending`, `completed` or anything else),
   so a reference matching more than one stored row is a tenant-less 403
   mismatch UNLESS exactly one matching row carries the server-authored
   initiation identity. STATUS NEVER SELECTS THE ROW. The identity is, for a
   `payments` row, `metadata.provider_outcome = "accepted"` with
   `metadata.merchant_request_id` equal to the callback's MerchantRequestID
   (written by the backend initiator when Daraja accepted the push), and, for
   a `subscription_payments` row, the durable handoff alias in `webhook_logs`
   that names that exact reservation id and tenant. The binding returns the
   chosen row's id and every later read and write (idempotency, replay,
   pending lookup, settlement) is keyed on that id in its own table, so a
   second row sharing the reference is never read or settled in its place.
   A reference held by 50 or more rows is refused rather than scanned.
   Residual, stated honestly: `subscription_payments` has no column the
   initiator writes for this purpose, so a subscription callback whose
   reference is shared with another row resolves only while the handoff alias
   exists; otherwise it is refused and recorded (OWNER: a schema change that
   stores the provider identity on the subscription row). A single matching
   row binds on amount, currency and tenant alone, as before.
   The reference repair never writes ahead of a refusal: before the repair
   write a read-only guard checks that NO stored M-Pesa payment of any tenant,
   in either payment table, already holds the callback's reference, and the
   alias-scoped mapped-reservation read is keyed on the reservation id, so a
   foreign or duplicate row can neither cause a repair followed by a 403 nor a
   permanent retry.
   Provider account scope: the Daraja re-query uses the credentials of the
   merchant that initiated the checkout, never a value from the callback body.
   `_shared/mpesa-query-credentials.ts` resolves them read-only from the stored
   payment whose `payment_reference` equals the confirmed CheckoutRequestID. A
   `subscription_payments` row, and no stored row at all, use the PLATFORM
   `MPESA_*` credentials (unchanged). A `payments` (student fee) row uses the
   credentials of that row's tenant: its active `payment_gateway_settings` row
   with gateway `mpesa` (the backend's canonical row), decrypted with
   ENCRYPTION_KEY through the envelope decryption shared with the Stripe
   verifier, mapped to the consumer key and secret, passkey and business
   shortcode, with `MPESA_ENVIRONMENT` set to `production` only when
   `test_mode` is false. A reference SHARED by fee rows of more than one tenant,
   or by fee and subscription rows, is resolved by the same server-authored
   initiation identity the settlement binding uses (the provider-accepted
   MerchantRequestID stored on the fee row at initiation, equal to the
   callback's): exactly one identified fee row uses its tenant's credentials; no
   identified fee row beside a subscription row uses the platform env (the
   binding still requires the subscription's durable alias before any credit);
   anything else is refused. A planted row can therefore neither block nor
   redirect the genuine merchant's verification. A shared reference with no
   single identified row, a fee row with no tenant, and a tenant with no,
   several, or an inactive M-Pesa row, an incomplete or undecryptable row, or no
   ENCRYPTION_KEY, are retryable configuration errors (503, nothing credited); a
   failed read is a retryable outage. No tenant's credentials are ever used for
   another tenant's checkout.
   `settleSubscriptionPayment` refuses a row with no tenant (retryable, no
   write), as the fee path does. Enforced by `mpesa-local-binding_test.ts` and
   `subscription-settlement_test.ts`.
   A Daraja answer that contradicts the callback stays a PERMANENT 403 (CTO
   ruling R-M2, 2026-10-22): making it retryable would let a forged callback
   be retried. The webhook answers a permanent 403 and does not settle the callback; the row stays untouched (status `pending`, `receipt_number`
   null), which the contradiction test in
   `supabase/functions/mpesa-webhook/authenticity_test.ts` asserts.
   Terminal outcomes (Enforced by `authenticity_test.ts` and
   `settle-fee-payment_test.ts`): every non-zero ResultCode is final
   (1031/1032/1037 `cancelled`, all others `failed`), never left `pending`;
   extra `CallbackMetadata` items such as `Balance` are ignored and never block
   a confirmed success; a confirmed success with no stored payment is a
   retryable 500 (never dropped); a confirmed success for a stored fee row
   already `failed` or `cancelled` leaves the row untouched, writes a durable
   `webhook_logs` recovery record and answers 200 `Review required` (500 when
   the record cannot be written); after a logged recovery record an error is
   answered 200 `Accepted`; the provider receipt is written compare-and-set
   against the value read at claim time, so concurrent redeliveries cannot
   overwrite one another. Provider-account scope: the re-query uses the
   initiating merchant's credentials, resolved as described in the provider
   account scope paragraph above.
   UNMET REQUIREMENT, stated honestly: R-M2 also requires that a genuine
   payment whose callback was refused settles through an STK-query
   reconciliation path. That path does NOT exist. What exists is the finance
   user's manual reconcile (`POST payments/:id/reconcile`), which takes the
   receipt the finance user supplies, reads `payments` only (never
   `subscription_payments`) and does not query Daraja; it is proven for a
   pending M-Pesa fee payment with no receipt by
   `backend/src/finance/payments-write.service.spec.ts` ("R-M2: settles an
   M-Pesa payment whose webhook callback was refused"), and that proves
   manual reconciliation, not STK-query settlement. The backend STK status
   path (`FinancialMpesaStatusService.checkMpesaStatus`) deliberately treats
   a status-only success as an observation (the query carries no amount) and
   does not credit it. Closing the gap would reverse that guard by crediting
   the STORED amount on a status-only Daraja success, a money-crediting
   decision this branch does not take on its own; it is recorded as a
   CTO-filed follow-up branch (automatic STK-query settlement and
   subscription_payments recovery), not something this clause claims;
   manual `POST payments/:id/reconcile` is the recovery path for fee rows (R-24.2).
   `MpesaReceiptNumber` is reference data and gates nothing: a success with an
   absent, null, empty, whitespace-only or otherwise malformed receipt (its
   item `Value` is exempt from payload validation; the authoritative money
   items keep the strict rule) is settled on amount and CheckoutRequestID
   after the re-query, and the receipt is stored only when present and only
   after settlement. A `webhook_logs` row with no tenant is keyed
   `unowned:<CheckoutRequestID>` so it never occupies the bare
   `CheckoutRequestID` key of the tenant-attributed row, and the durable error
   record of a failed reference repair is attributed to the alias-proven
   reservation's tenant. Untrusted text in logs (including operator config
   entries in refusal reasons) is rendered by `safeLogValue`, which also
   neutralises the double quote that frames the denied-IP log field.
4. `MPESA_WEBHOOK_SECRET` is MANDATORY and MUST be at least 32 characters
   (measured AFTER trimming surrounding whitespace, and compared trimmed, the
   same as the backend initiator, so a padded value never passes one floor
   and fails the other)
   (CTO ruling R-M1, 2026-10-22): an unset secret or one shorter than 32
   characters answers 503 before any other processing, and a missing or wrong
   presented value answers 403, before the allowlist and before any other
   work. It is compared with the shared constant-time helper, never with an
   equality operator. The first NON-EMPTY of `?s=`, `?secret=` and, when the
   path has two or more segments, the LAST path segment is the presented
   value (a single-segment path never supplies one).
   Both initiators (`initiate-mpesa-payment` and the backend subscription
   M-Pesa provider) apply the same 32-character floor and register no
   callback URL carrying a shorter secret, so a registered URL is never one
   the webhook answers with 503 on every delivery.
5. The permitted source ranges MUST come from operator configuration in CIDR
   syntax (`MPESA_CALLBACK_ALLOWED_CIDRS`), never from a literal in source.
   Validation is REPORT-ONLY at startup (the function logs the reason and
   keeps serving, because a boot crash cannot answer callers) and is
   re-enforced on every request, where an unusable value answers 503. Unset,
   empty or any malformed entry (including a non-canonical prefix such as
   `/08`), an IPv6 entry, or an IPv4 network address with host bits set
   (`1.2.3.4/24`) MUST reject all requests (no partial list). Any list whose ranges
   together cover all addresses (`0.0.0.0/0`, `::/0`, any `/0`, or split
   ranges such as `0.0.0.0/1,128.0.0.0/1`) MUST be refused as allow-all.
   Independently of that, the list MUST be refused when any prefix is shorter
   than /16, any range touches non-public space (this-network, private,
   CGNAT, loopback, link-local, IETF assignments, documentation ranges
   192.0.2.0/24, 6to4 relay 192.88.99.0/24, 198.51.100.0/24 and 203.0.113.0/24, benchmarking, multicast
   and reserved) or the union exceeds 2^17 addresses. The list is IPv4 only: an
   IPv6 or IPv4-mapped IPv6 client is denied.
6. The client address is read from `x-forwarded-for` (the only pattern
   Supabase documents) under these rules: join all header values, split on
   commas, trim; every proxy hop appends its TCP peer on the right, so entries
   left of the trusted hops are client-supplied and MUST NOT be consulted; with
   H trusted hops (`MPESA_CALLBACK_TRUSTED_HOPS`, integer 1..8, default 1) the
   client is the entry at index (length - H); a chain shorter than H, an empty
   token, or a non-IPv4 selected entry denies. An unset, empty or
   whitespace-only H defaults to 1; any other invalid H is a
   misconfiguration (503). The raw header MUST be bounded and free of C0/C1
   controls, line and paragraph separators, bidi and zero-width controls when
   logged.
7. Missing platform configuration (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
   `BACKEND_URL`) answers a retryable 503 rather than building a client on an
   empty value. A `CheckoutRequestID` or `MerchantRequestID` longer than 128
   characters is not a Daraja id and answers 400 before any verification.

**Falsified by:** a hard-coded address set; a bad entry being skipped while
others stay active; an empty list allowing or being treated as "no check"; the
first (client-supplied) token of a forwarded chain granting access; an IPv6 or
other non-IPv4 selected entry granting access; a `0.0.0.0/0`, `::/0`, other
`/0` range or a split list covering every address being accepted; a
non-canonical prefix being accepted; an invalid hop count being defaulted or
accepted; an unusable allowlist or hop count at startup not being reported or
not failing closed per request; unbounded or control-bearing header text in a
log line (including U+00AD, U+061C and U+2060-U+2064); a state change (write
or settlement call) before the provider re-query confirms; an allowlist
decision, or any other source-address decision, permitting a state change
without the re-query; an empty `?s=` shadowing a later secret source; a client
built on an empty or missing platform config value; a hop count outside 1..8
(or non-integer) not answering 503; a reference matching more than one stored payment (two tenants, or both
payment tables) being settled unless exactly one row carries the
server-authored initiation identity, or answered with a retryable 500 instead
of the durable tenant-less 403; a shared reference resolved by row status; a
settlement, replay or pending lookup keyed on the reference instead of the
bound row id; a reference repair written before a conflicting row's refusal; a
fractional or unsafe Daraja `ResultCode` treated as a verdict instead of a
malformed (retryable) answer; an unusable receipt `Value` refusing a confirmed
payment; the allowlist configuration read before the secret decision; a raw callback body stored on a tenant-less error row; a replay settled with the callback's amount instead of the
stored row's; an `MPESA_ENVIRONMENT` other than exactly `sandbox` or
`production` being accepted, or defaulted to the sandbox; a 403 returned when
its durable record did not land; a log tenant looked up from the callback's
CheckoutRequestID; a forged, amount-mismatched, currency-mismatched (including a stored NULL
or missing currency accepted as KES) or
reference-mismatched callback being credited, or its callback receipt being
written to the payment row before the re-query-gated settlement, or any
credit, idempotency or replay decision reading the receipt; a payment lookup
after the binding that is not scoped to the bound tenant, or an unbound row
settled; a reference repair written for a callback whose amount or currency
differs from the reservation; an alias with an empty identity field accepted;
unverified records accumulating one row per retry; a URL hint with no durable alias
authorizing a reference repair; a re-query outage, credential refusal or
"still processing" answer being ACKed as success or turned into a permanent
403; a Daraja 4xx other than 401/403 being treated as a permanent
non-confirmation; a rejection or outage
record carrying the callback body or a tenant derived from unauthenticated
input; a non-constant-time secret comparison, or the secret treated as
optional; a secret shorter than 32 characters being accepted; a Daraja answer
that contradicts the callback being answered with a retryable status instead of
the permanent 403; a rejection record written with a null tenant when the
durable alias already supplied the reservation's tenant; a fee callback re-queried
with the platform credentials or with another tenant's credentials; a fee
callback credited when its tenant has no active, complete or decryptable M-Pesa
row or when ENCRYPTION_KEY is missing; a planted row in another tenant blocking or
redirecting the verification of the row that carries the stored initiation identity; a query credential chosen from a field of the callback
body; a credential or tenant id written to a log row.

**Why:** Hard-coded provider IPs go stale, forcing an emergency deploy or
dropping real payments, and `X-Forwarded-For` is attacker-influenced, so the
allowlist can narrow noise but cannot prove who sent a request. The provider's
own answer, fetched with credentials only we hold, proves the transaction
exists and its result; the stored payment, written by this system at
initiation, is the only authority for amount, currency and tenant. The Daraja
STK Push Query response carries no amount, so binding the callback amount to
the stored payment is done locally, not by the provider.

**Enforced by:** `supabase/functions/mpesa-webhook/authenticity_test.ts`,
`supabase/functions/mpesa-webhook/tenant-credentials_test.ts` (a fee callback is
verified with the initiating tenant's credentials, host and shortcode; a
subscription or unknown reference keeps the platform env; fail-closed 503s with
nothing credited; a failed read is retryable), `supabase/functions/_shared/mpesa-query-credentials_test.ts`
(credential selection and tenant isolation of the resolver),
`supabase/functions/stripe-webhook/tenant-signing-secret_test.ts` (the shared
envelope decryption, unchanged for Stripe),
`supabase/functions/mpesa-webhook/payment-identity_test.ts` (complete-handler
payment identity, repair ordering and production verifier wiring with only the
outbound transport intercepted),
`supabase/functions/_shared/mpesa-stk-query_test.ts`,
`supabase/functions/_shared/mpesa-local-binding_test.ts`,
`supabase/functions/_shared/mpesa-reference-handoff_test.ts`,
`supabase/functions/_shared/source-ip-allowlist_test.ts`,
`supabase/functions/_shared/validate-mpesa-allowlist_test.ts` (the offline
validator for a proposed allowlist value, which calls the webhook's own parser and
guards; mutant `validator-startup-guard-skipped`), the wrapper `scripts/validate-mpesa-allowlist.sh`
(one ACCEPT exit 0 and one REJECT exit 1 case run in gate `[12]`) and the mutation proof
`supabase/functions/_shared/mpesa-mutation-proof_test.ts` (each mutant of a
control must fail an oracle), all run by `scripts/test-edge-functions.sh`, which is registered as gate
`[12]` ("Edge-function (Deno) test suite") in `scripts/ci-local-gates.sh`;
that step carries a comment naming INV-SEC-036. The backend initiator's
secret floor and trim are pinned by
`backend/src/finance/subscription-mpesa-provider.helper.spec.ts`. `scripts/mpesa-mutation-proof.py` runs the REAL
suites against one defect per scratch copy and fails on a surviving mutant; it
is run by gate `[12]` in `scripts/ci-local-gates.sh`. R-24.5: a confirmed success
on a failed or cancelled fee OR subscription row is logged to `webhook_logs`
and answered 200 "Review required" with no settlement replay, pinned by
`authenticity_test.ts` (mutant `closed-subscription-row-review-removed`).
Constant-time comparison cannot be observed from a pure test: `authenticity_test.ts`
proves behaviourally that the secret decision is exactly the injected
comparator's answer, and structurally (source text) that the default
comparator is the shared `timingSafeEqual` with no equality operator on the
secret.

### INV-SEC-037 — Destructive development utilities MUST fail closed outside an explicit non-production flag

**Applies to:** every Edge Function (and any other service-role entrypoint)
whose purpose is bulk deletion or reset of tenant data for development or test
convenience, currently `cleanup-test-users`.

**Normative:** Such an entrypoint MUST refuse every request with `403` before
resolving the caller, building a database client, parsing the body or touching
any row, unless the deployment carries the exact flag
`ENVIRONMENT=development`. A credential-free CORS preflight (`OPTIONS`) has no
effect and MUST be answered first through the shared `handleCors`, so a browser
sees a normal CORS response rather than an opaque failure; it MUST NOT resolve
the caller, build a client or touch any row. An unset, empty, differently-cased,
whitespace-padded or unreadable flag MUST refuse; the absence of a flag MUST NOT
enable the function. Its responses MUST take `Access-Control-Allow-Origin` from
the shared exact-match origin allowlist (`_shared/cors.ts`), echoing an
allowlisted request origin and falling back to the canonical origin otherwise,
and MUST NOT answer `*`. The flag MUST NOT replace authorization: the
tenant-wide admin role check and tenant-scoped predicates remain required, the
role check MUST precede body validation (a non-admin gets `403`, never a `400`
that describes the body contract), and every delete's `{ error }` MUST be
inspected before success is reported.

`olderThanDays` MUST default to 7 only when absent or `null`; it MUST accept
only a finite number, or a string that after trimming surrounding whitespace is
plain decimal digits optionally followed by a fraction (so `" 30 "` and `"1.5"`
are honoured), in the closed range 0 to 36500. `""`, `false`, `[]` (which
`Number()` turns into 0, an immediate cutoff), `"0x10"`, `"1e3"` and any value
above 36500 (which would make `toISOString()` throw into a `500`) are refused
with `400`. A request body that is not a JSON object is treated as empty and
refused with `400`, never `500`.

**Falsified by:** an `olderThanDays` of `" 30 "` or `"1.5"` refused, or of
`"0x10"`/`"1e3"` accepted; the function deleting, resolving a caller or building a client
with `ENVIRONMENT` unset, empty, `production` or a case/whitespace variant of
`development`; a refusal or preflight carrying `Access-Control-Allow-Origin: *`,
a look-alike origin, or the canonical origin in place of an allowlisted request
origin; the flag being treated as a substitute for the role check; a body
validation `400` reaching a non-admin; a delete failure producing a success
response; `olderThanDays` of `""`, `false`, `[]`, `"0x10"`, `"1e3"` or above
36500 not being refused with `400`; or a non-object JSON body producing `500`.

**Why:** a development-only service-role deletion path with a wildcard CORS
policy, or a guard that enables on absence, would let any origin drive bulk
deletion in production. A retention window that silently coerces to zero, or
an out-of-range value that surfaces as a server error, turns a typo into total
data loss or an uninterpretable failure.

**Enforced by:** `supabase/functions/cleanup-test-users/handler_test.ts`
(behavioural: runs the shipped handler under the flag values unset, empty,
`production`, `staging`, `Development`, `DEVELOPMENT` and whitespace-padded
`development`, and under each origin, role, `olderThanDays`, body-shape,
response-class CORS and delete-error case; the unreadable-flag case is
exercised only against `isCleanupEnvironmentEnabled` in `environment-guard.ts`,
because a handler test cannot make the runner's granted `ENVIRONMENT` read
throw), run by gate `[12]`'s Edge suite. `supabase/functions/cleanup-test-users/authorization-scope_test.ts`
adds a source-text structural backstop only; it is not behavioural proof. The
runner `scripts/test-edge-functions.sh` grants the tests the `ENVIRONMENT`
variable among the names pinned by INV-VERIFY-057. Those Deno suites run in
gate `[12]` of `scripts/ci-local-gates.sh`.


### INV-SEC-038 — Provider connection-test and invitation-SMS entrypoints MUST authorize, validate and bound their effects

**Applies to:** the Edge Functions `test-email-connection`,
`test-mpesa-connection` and `send-invitation-sms`; the 503 outage rule of item 1
also covers `test-stripe-connection`, `test-sms-connection` and
`test-whatsapp-connection` (INV-SEC-039 to INV-SEC-044 carry their remaining
connection-test obligations).

**Normative:**
1. `test-email-connection` and `test-mpesa-connection` MUST verify a real user
   (the anon key and a header-only check are rejected with `401`) before any
   provider request. The platform's own provider credentials MUST be used only
   for a verified caller holding a role in `PLATFORM_ADMIN_ROLE_VALUES`
   (`platform_admin` or `super_admin`, `_shared/invitation-roles.ts`), judged
   per `user_roles` row as INV-SEC-039 defines (R-EAS-2); a caller who supplies
   no credentials of their own and does not hold one MUST NOT trigger a
   provider request. Every connection-test handler (stripe, mpesa, sms, email
   and whatsapp) MUST, before any provider request, require a verified caller
   holding a tenant administrator role for that tenant or a platform role, even
   when the caller supplies their own credentials (R-EAS-1, least privilege;
   INV-SEC-043): a caller who is neither MUST receive `403` and no provider
   request, and a tenant or platform administrator's own complete credential
   pair MUST be probed. `test-stripe-connection` and `test-email-connection`
   accept no caller credentials: they gate on a platform role only, so a
   tenant administrator who is not a platform administrator is refused `403`
   even when the body carries a credential pair. A role-lookup outage MUST be a
   `503`, never a `403` or a silent skip (R-SYNC-2; INV-SEC-039), in all five
   connection-test functions. `test-email-connection` MUST answer `403` to a
   verified caller who holds no platform role, before any provider request.
2. `test-mpesa-connection` MUST answer `401` before any validation `400`, and
   `400` when exactly one of `consumer_key`/`consumer_secret` is supplied, for
   every caller, and MUST NOT complete the pair from the platform secret. A body
   that is not a JSON object is treated as empty. `environment`, when present,
   MUST be exactly `"production"` or `"sandbox"` and `is_sandbox`, when present,
   MUST be a boolean; anything else is a `400` for every caller before any role
   lookup or provider request. Production is probed only for
   `environment: "production"` or an explicit `is_sandbox: false`;
   `environment` takes precedence over `is_sandbox`; a request naming neither
   probes the sandbox host. The probe MUST be a `GET` of
   `/oauth/v1/generate?grant_type=client_credentials`. `consumer_key` and
   `consumer_secret`, when present, MUST be strings (anything else, including
   `null`, is a `400` before any role lookup or provider request; only an absent
   field is not supplied); an empty or whitespace-only string is treated as not
   supplied, and a supplied string is used trimmed. A supplied key or secret MUST
   be printable ASCII (`0x20` to `0x7e`) after trimming, else `400` before any
   role lookup or provider request, for every caller (R-EAS-FINAL; `btoa` cannot
   encode anything else). A caller with
   no credentials of their own who holds no platform role receives `403`
   (`Forbidden`), as from `test-sms-connection` and `test-whatsapp-connection`,
   with no provider request; a platform administrator with no credentials and
   no platform secret configured receives `200` with `configured: false` and
   `environment: "simulation"`. `MPESA_ENVIRONMENT` is not read and MUST NOT influence the host.
3. Provider failure text MUST NOT be reflected to the caller.
4. `send-invitation-sms` MUST admit only the internal service-role caller. It
   MUST answer `400` when `X-Idempotency-Key` is missing/blank, when the body
   is not `{ data: {...} }` (unparseable JSON, `null`, a non-object `data`), when
   `phone`, `message` or `tenant_id` is missing or not a non-blank string, or
   when `invitation_id` is present (not absent/`null`) yet not a non-blank
   string. `invitation_id` is optional: without it the SMS is sent untracked and
   the response MUST report `data.tracked: false`. For tracked and untracked
   sends alike, the function MUST answer `500` (never `200`) when the downstream
   send is unsuccessful: an invoke `{ error }` yields the generic
   `Failed to send SMS invitation`; `data: null`, `success` not exactly boolean `true` (a truthy `"false"` or `1` included), or
   `simulation: true` with `success: false` yields the message
   `SMS invitation not sent`. When `invitation_id` is supplied the function MUST
   resolve the `user_invitations` tracking row (by id and `tenant_id`) before the
   billable send, MUST use `phone`, `tenant_id` and `invitation_id` trimmed (the
   same form validated), MUST inspect the `{ error }` and matched row of the tracking
   update before reporting success, and MUST record `sms_simulated` alongside
   `sms_sent` so a simulated send is distinguishable from a delivered one.
   The caller gate (`_shared/send-auth.ts`) may answer `401`, `403` or `503`
   to a wrong or unconfigured caller before any read, invoke or write.
5. Every response of these functions MUST take `Access-Control-Allow-Origin`
   from the shared exact-match allowlist (echoing an allowlisted request
   origin, otherwise the canonical origin) and MUST NOT answer `*`.

**Falsified by:** a non-admin or unauthenticated caller causing a provider
request with platform credentials; a tenant or platform administrator's own
complete credential pair being refused; a caller holding neither role causing
a provider request with credentials they supplied, or a tenant administrator
who is not a platform administrator causing a stripe or email provider request
(INV-SEC-043); a platform-credential probe skipping the role lookup;
`test-mpesa-connection` answering `200` instead of `403` to a caller with no
credentials and no platform role; a half-supplied
M-Pesa pair reaching Safaricom; a bare request, an unknown `environment` or a
string `is_sandbox` reaching the production host; provider text in a response;
an SMS sent for a malformed body or a falsy/non-string `invitation_id`, an
untracked send not reporting `tracked: false`, an unsuccessful send or failed
tracking write reported as success, or a simulated send recorded as
indistinguishable from a delivered one; a validation `400` (or any
body-dependent response) answered before the `401`; an M-Pesa probe that is
not the `GET` token request; `is_sandbox` overriding an explicit `environment`; a role-lookup
outage answered `403`, `200` or skipped instead of `503`, including by
`test-sms-connection` or `test-whatsapp-connection`; `send-invitation-sms`
proceeding without an `X-Idempotency-Key`, or admitting the anon key or a tenant
user JWT; a non-string `consumer_key`/`consumer_secret` reaching Safaricom; a
whitespace-only credential counted as supplied; `MPESA_ENVIRONMENT` selecting
the host; a truthy non-boolean `success` (`"false"`, `1`) recorded as `sms_sent`
or answered `200`; a padded `tenant_id`/`invitation_id` used untrimmed in a
query; a null role count answered other than `503`;
`test-email-connection` answering a non-platform caller other than `403`; a
wildcard, look-alike or non-echoed allowlisted CORS origin.

**Why:** these entrypoints spend platform credentials and billable SMS credit.
A default that reaches production, a truthy-string flag, or a silently
untracked send each let a caller trigger an effect they cannot observe or
reason about.

**Enforced by:** `supabase/functions/test-email-connection/handler_test.ts`,
`supabase/functions/test-mpesa-connection/handler_test.ts`,
`supabase/functions/test-sms-connection/handler_test.ts`,
`supabase/functions/test-whatsapp-connection/handler_test.ts` and
`supabase/functions/send-invitation-sms/handler_test.ts` (behavioural, run
through `scripts/test-edge-functions.sh` by gate `[12]`) and, for the 503 outage rule across
all five connection-test functions,
`supabase/functions/_shared/connection-test-guards_test.ts` and
`supabase/functions/_shared/connection-test-results_test.ts`.

### INV-SEC-039 — A platform role MUST be a tenant-less, organization-less grant

**Applies to:** edge

**Normative:** An Edge function that admits a caller as `platform_admin` or
`super_admin` (the provider connection-test functions' platform-credential
paths) MUST count only `user_roles` rows whose `tenant_id` AND `organization_id`
(the former `school_id`, renamed by migration 20260504000001) are both NULL. A
tenant- or school-scoped row carrying a platform-looking label is ordinary
tenant authority and MUST NOT confer platform authority. A failed or null
lookup is an outage, never an admission, and every connection-test handler
(stripe, mpesa, sms, email, whatsapp) MUST answer it 503. The tenant-level
WhatsApp probe (`test-whatsapp-connection`, submitted credentials) MUST count
only `user_roles` rows with the caller's `tenant_id` AND a NULL
`organization_id`: a school-scoped `admin`/`school_admin`/`principal` row never
authorises it. A resolved read error on its role lookup MUST answer 503; only a
verdict answers 403. A caller holding both a tenant-less platform row and
scoped rows is a platform administrator: the tenant-less row is sufficient and
scoped rows neither add to nor subtract from it.

**Falsified by:** `isPlatformAdmin` returning true for a user whose only
`platform_admin`/`super_admin` row has a non-null `tenant_id` or
`organization_id`, a query filtering `user_roles` on the nonexistent `school_id` column,
the tenant WhatsApp probe admitting a caller whose only admin row is
school-scoped, a platform-role outage answered with anything but 503, or a
tenant-less platform row ignored because the caller also holds scoped rows.

**Why:** A tenant administrator can create roles inside their own tenant; if the
label alone admitted platform authority, any tenant admin could mint it and use
the platform's Stripe, M-Pesa, SMS, email and WhatsApp credentials. RBAC.md
requires platform operations to carry an explicit closed scope class and says a
tenant-scoped grant is never broad authority.

**Enforced by:** `supabase/functions/_shared/connection-test-guards_test.ts` (its stub rejects filters
on columns `user_roles` lacks; the 503 outage is pinned for all five handlers),
`supabase/functions/_shared/test-connection-auth_test.ts`,
`supabase/functions/test-email-connection/handler_test.ts`,
`supabase/functions/test-mpesa-connection/handler_test.ts` and
`supabase/functions/test-whatsapp-connection/tenant-probe_test.ts`.

### INV-SEC-040 — Connection-test callers MUST hold an active account in an active tenant

**Applies to:** edge

**Normative:** `verifyUser` in `_shared/test-connection-auth.ts` MUST, after the
token verifies, reject a caller whose profile is missing, has `archived_at` set,
has a non-null, non-string status, or has a status that is locked, suspended, archived or
disabled after trim and case-folding, and a caller whose tenant is missing or inactive
(`is_active = false` or a decommissioned, suspended, cancelled or terminated
status), with 401. A `tenant_id` that is neither `null` nor a non-blank string
is malformed account data and MUST be refused with 401, never read as "no
tenant". A resolved read error, and a token-resolution outage (a thrown auth
call, a network failure or a 5xx from the auth server, per `authFailureStatus`
in `_shared/edge-principal.ts`), MUST answer 503; only a confirmed rejection
answers 401. A profile with no tenant (`null`) is admitted only when it holds
the tenant-less platform grant of INV-SEC-039, otherwise 403. `verifyUser`
returns the `tenantId` it read, and no handler re-reads the profile.

**Falsified by:** a suspended user or a user of a suspended tenant obtaining a
`{ userId, tenantId }` from `verifyUser` before their JWT expires, an
empty-string `tenant_id` admitted as a tenant-less platform caller, an auth
server outage answered 401, or a handler that re-reads `profiles` with a
filter of its own.

**Why:** edge-principal (INV-SEC-012) closed this for other Edge functions; the
five connection-test functions authenticated the token alone and so kept
probing providers after the account or tenant had been disabled.

**Enforced by:** `supabase/functions/_shared/connection-test-guards_test.ts` and
`supabase/functions/test-whatsapp-connection/profile-schema_test.ts` (every
`profiles` column the gate names is an applied column; the handler reads none).

### INV-SEC-041 — Connection-test endpoints MUST be rate-limited per caller

**Applies to:** edge

**Normative:** Each provider connection-test function (stripe, mpesa, sms,
email, whatsapp) MUST spend a durable per-caller, per-function rate-limit ticket
(`_shared/connection-test-rate-limit.ts`) after authentication and before any
provider probe. The limit is 10 requests per caller per function per 15
minutes (900 000 ms window). A caller whose quota is exhausted, or whose
counter slot is contended (`busy`), MUST receive 429 with `Retry-After: 900`
and the body `{"error":"Too many requests"}`; a counter outage MUST receive 503
with `{"error":"Rate limit unavailable"}`, never an admission.
Raising the limit or the window requires editing this clause.

**Falsified by:** a connection-test function that reaches its provider `fetch`
without a rate-limit decision, or one that proceeds when the counter fails.

**Why:** these endpoints make outbound calls with platform or caller-supplied
provider credentials; without a limit any authenticated user can use them to
brute-force credentials or exhaust provider quotas.

**Enforced by:** `supabase/functions/_shared/connection-test-guards_test.ts`
(pins `CONNECTION_TEST_LIMIT` = 10 and `CONNECTION_TEST_WINDOW_MS` = 900 000).
The accepted limit of 10 per 15 minutes per user per function is a settings-page
rate (CTO ruling); it is not a security boundary against a distributed attacker.

### INV-SEC-042 — Connection-test refusals MUST come from one closed table and one response constructor

**Applies to:** edge

**Normative:** Every refusal that `verifyUser` or a connection-test handler
authorization gate returns (missing authorization, invalid token, authentication service
unavailable, inactive account, inactive organisation, account or tenant status outage, no tenant,
forbidden, authorization-check unavailable) MUST be a member of `CONNECTION_TEST_REFUSALS` in
`_shared/connection-test-responses.ts`, each with one fixed status and error
text. Every non-preflight JSON response of the five handlers and of the shared
rate-limit and role-outage guards MUST be built by `connectionTestJson`, so
status, body, `Content-Type` and CORS headers have one construction site. A
handler MUST NOT construct a `Response` other than the `OPTIONS` preflight, and
`verifyUser` MUST NOT hold refusal text or a refusal status of its own. A
failure thrown outside the provider request (`verifyUser`, the rate limiter or a
role lookup) is never a connection-test result: it MUST be the `503`
authorization-unavailable refusal for a role-lookup outage and otherwise a
generic `500` with exactly `{"success":false,"error":"Connection test failed"}`
(no `message` field), in `test-stripe-connection` and `test-mpesa-connection`
as in the other three handlers; a caller-supplied M-Pesa key or secret that is not printable
ASCII is refused `400` before any role lookup (INV-SEC-038), never this `500`
and never a probe; only a failure of the
Stripe request itself answers `200` with `configured: true`.

**Falsified by:** a handler that hardcodes a refusal status or text, a
`verifyUser` branch that returns a string not in the table, a handler catch
path that drops `Content-Type` or the CORS headers, or two refusals whose text
or status were swapped without a spec failing.

**Why:** rounds 9 to 11 each found another refusal body that no spec pinned;
a closed table pinned literally per branch and per handler removes the class.

**Enforced by:** `supabase/functions/_shared/connection-test-guards_test.ts`
(per-branch and per-handler exact status, body and headers; source-grammar
checks that no handler or guard builds a response of its own) and
`supabase/functions/_shared/connection-test-results_test.ts` (the exact 200
result bodies of all five handlers) and
`supabase/functions/test-stripe-connection/failure-response_test.ts` (the exact
failed-Stripe-request body).

### INV-SEC-043 — Caller-supplied provider credentials MUST be probed only for a tenant or platform administrator

**Applies to:** all five connection-test Edge Functions. `test-mpesa-connection`,
`test-sms-connection` and `test-whatsapp-connection` accept caller-supplied
credentials and apply the tenant-or-platform rule below. `test-stripe-connection`
and `test-email-connection` accept none and gate on a platform role only
(INV-SEC-038 item 1): they ignore any credential in the body, and a tenant
administrator who is not a platform administrator receives `403` from them.

**Normative:** When a request supplies provider credentials of its own, the
handler MUST, after authentication and the rate-limit ticket and before any
provider request, admit only (a) a caller holding a tenant-less platform grant
(INV-SEC-039) or (b) a caller whose own tenant (the `tenantId` returned by
`verifyUser`) carries a tenant-wide `user_roles` row (`organization_id` NULL) with
role `admin`, `school_admin` or `principal`. Every other active tenant member
MUST receive 403 `Forbidden`. A school-scoped row never qualifies. A resolved
read error MUST answer 503 with the authorization-unavailable body. The role
set lives once, in `_shared/connection-test-tenant-admin.ts`.

**Falsified by:** a teacher, student, parent or other non-admin tenant member
causing an outbound provider request with credentials they supplied, a
school-scoped admin row admitted, or a tenant-role read error answered 403 or
200.

**Why:** an endpoint that validates arbitrary provider credentials for any
active tenant member is a credential-validation oracle that runs from the
platform's network identity and consumes the per-user quota of a settings page
the member has no authority over.

**Enforced by:** `supabase/functions/_shared/connection-test-guards_test.ts`,
`supabase/functions/test-mpesa-connection/handler_test.ts` and
`supabase/functions/test-whatsapp-connection/tenant-probe_test.ts`. The
two-role cases (a non-admin with own credentials receives `403` and no provider
request; a tenant administrator with own credentials is probed) cover mpesa, sms
and whatsapp, and the tenant-administrator-with-body-credentials `403` cases
cover stripe and email, all in
`supabase/functions/_shared/connection-test-guards_test.ts`.

### INV-SEC-044 — In `test-sms-connection` a SUBMITTED credential set MUST name exactly one provider (the platform path, with no submitted credentials, probes each configured provider); connection tests MUST NOT let a credential steer a provider URL

**Applies to:** the Edge Function `test-sms-connection`; its URL-encoding
obligation also covers `test-whatsapp-connection`.

**Normative:** The body MAY supply Africa's Talking credentials (`api_key`,
optionally `username`) or Twilio credentials (`account_sid` AND `auth_token`
together), never both providers in one request. A `username` without an
`api_key`, exactly one of `account_sid` and `auth_token`, a body carrying both
an `api_key` and an `account_sid`, an `account_sid` that is not a Twilio SID
(`AC` followed by 32 lowercase hexadecimal digits), or any non-string
credential MUST be answered 400 before any role lookup or provider request, for
every caller. A credential field that is present with the value JSON `null`
(or any non-string) is invalid (400), as in `INV-SEC-038` for M-Pesa, so
`{"api_key":"k","account_sid":null}` is a 400; only an absent field is not
supplied, and a blank string counts as not supplied. The
"exactly one set" rule governs caller-submitted credentials only: when the
body supplies none and the caller holds the platform grant, the handler MAY
probe every platform-configured provider (Africa's Talking and Infobip, the
only providers with platform environment keys) in one request. Submitted credentials MUST
NOT be combined with a platform value, and the platform credentials MUST be
used only when the body supplies none and the caller holds the tenant-less
platform grant. The probe MUST percent-encode the `username` and `account_sid`
it places in a provider URL. `test-whatsapp-connection` MUST refuse with 400,
before any role lookup or provider request, a `phone_number_id` that is not
all ASCII digits (`^\d+$`), and MUST NOT rely on percent-encoding alone
because `encodeURIComponent("..")` returns `..`.

**Falsified by:** a half-supplied pair completed from a platform key or
username, a lone `account_sid` or `auth_token` accepted, a `username` without
an `api_key` accepted, a non-string credential accepted, a body with both an
`api_key` and an `account_sid` probed, a present `null` credential skipped or
probed as not supplied instead of answered 400, an `account_sid` that is not
`AC` plus 32 lowercase hex digits (for example `..`) accepted, a 400 answered
only after a role lookup or provider request, a `username` or `account_sid`
containing `&`, `#`, `/` or `?` altering the provider request, or a WhatsApp
`phone_number_id` such as `..`, `1/x`, `12a` or `%2e%2e` accepted (loosening
the digits-only rule).

**Why:** a mixed credential set tests nothing the operator typed and spends the
platform key on a caller's behalf; an unencoded identifier lets a caller steer
the request path and query.

**Enforced by:** `supabase/functions/test-sms-connection/credentials_test.ts`,
`supabase/functions/test-sms-connection/probe_test.ts` and
`supabase/functions/_shared/connection-test-guards_test.ts`.


### INV-SEC-045 — Client telemetry MUST NOT carry visual or personal data

**Applies to:** the Flutter Sentry channel (`apps/flutter/lib`), which renders
student, guardian and staff data. It is the only client-side telemetry channel
this clause gates. Any other surface (portal, marketing, native platform SDKs)
MUST get its own clause and gate before it enables crash, error or performance
telemetry; this clause does not cover it.

**Normative:**

1. No visual data. Telemetry MUST NOT attach screenshots or view hierarchies
   and MUST NOT enable provider default-PII collection. Hint attachments are
   cleared in `beforeSend`, and the envelope scrub removes every item that is
   not an `event` or a `transaction` (scope attachments included).
2. Allow-list, not deny-list. Every error event passes `scrubSentryEvent`
   (`beforeSend`) and every transaction passes `scrubSentryTransaction`
   (`beforeSendTransaction`, which keeps the `SentryTransaction` type). The
   scrub builds a new event; anything not named is absent.
3. What survives: a user id that is a UUID (lower-cased; any other value means
   no user) with a UUID tenant id and roles from the closed `APP_ROLES`
   vocabulary; tags whose key and value are on closed lists; the `trace`, `os`,
   `app`, `runtimes` and `device` contexts rebuilt field by field, with every
   string value checked against the shape the SDK writes (no space-separated
   free text and no `@`, so an e-mail address or a name is dropped) and an
   `extras` context of fixed keys with closed or bounded values; route-safe
   transaction names with unknown segments replaced by `:id`; exception types,
   modules, mechanism types, frames (no variables or paths), thread ids and
   debug images (no paths) in identifier or hex shape; breadcrumb category,
   level, type and time from closed lists; and `release`, `dist`,
   `environment`, `platform` and `type` in their SDK shape.
4. What never survives: request, server name, message, exception values,
   culprit, `fingerprint`, `modules`, `logger`, event `extra`, thread names,
   debug-image paths, `culture`, `flutter_error_details`, and for a transaction
   its child spans, tracer data and trace-context data.
5. Envelope header. The SDK writes it after `beforeSend*`, so
   `ScrubbingTransport` (installed by `EnvelopeScrubIntegration`, which runs
   after the SDK has built its transport) rebuilds it from the same allow-list
   and drops an envelope it cannot scrub.
6. Fail closed. If the pre-send filter throws, the event is dropped and the
   error type is logged; clearing the hint attachments is inside that guard.
   Native sessions, app-hang and watchdog-termination tracking, thread
   attachment, failed-request capture, replay and profiling MUST be off: the
   native ones send without passing a Dart hook. A malformed DSN MUST NOT stop
   the app: start-up resolves to `disabledInitFailed`, logs the error type and
   runs the app; the service is marked initialised just before the app runner
   so start-up errors and user context are not lost. Native scope sync, native crash handling and native
   breadcrumbs MUST stay disabled, because those events never pass a Dart
   hook; the start-up log for an enabled Sentry says native crashes are not
   reported. In release builds, log output of the capture helpers and global
   error handlers carries the exception type only; debug and profile builds
   keep the full output for developers. `captureMessage` and `addBreadcrumb` accept
   no message text or breadcrumb data.
   SDK debug logging prints raw exception text, so `options.debug` MUST be
   false in a release build whatever `SENTRY_ENVIRONMENT` says. The global
   error handlers MUST be installed before critical initialisation, so an
   early framework error is logged by type only. A throwing `onActive` hook
   MUST NOT stop the app, and the app runner runs at most once.
   `enableAutoPerformanceTracing` and `enableUserInteractionTracing` stay ON
   by design: their transactions pass the transaction scrub (route-safe name,
   no spans) and the envelope scrub; they are not a native channel.
7. Navigation auto-transactions MUST stay disabled. A `SentryNavigatorObserver`
   is constructed only in `sentry_bootstrap.dart`.
8. A missing DSN MUST resolve to an explicit state: disabled in debug builds;
   in release builds a distinct state (`disabledMissingDsnRelease`) whose
   message is passed to the start-up log sink. The default sink is
   `debugPrint`, so the clause guarantees the state and the message passed to
   the sink (asserted through an injected sink). Fleet-level visibility of a
   release build without a DSN is a release-profile gate, not this clause.

**Limit:** a free-form name that has an identifier shape (an exception type or
a function name, a device `model` of up to three words) is kept; the scrub
cannot tell it from a code identifier.

**Falsified by:** any of the following leaving the device, in an event, a
transaction, an envelope header, an attachment or, in a release build, the
device log (debug and profile builds keep full developer output): a
screenshot, a view hierarchy or any attachment; a user email, name, username,
IP, geo or segment, or a user id that is not a UUID; a context string value
that is not in its SDK shape (a `brand`, `app_name`, `origin`, runtime or OS
text carrying a name or an e-mail address); a request URL, exception or
message text, device name, thread name, `logger`, `modules`, `fingerprint`,
stack-frame variables or paths, or debug-image paths; a span, span
description, tracer data or `extra`; a server name; a tag or extra value
outside its closed set; a raw transaction name, release or environment in an
envelope header. Also: `attachScreenshot`, `attachViewHierarchy` or
`sendDefaultPii` assigned anything but a literal `false` in `apps/flutter/lib`;
a pre-send failure that sends the event; a native channel
(`enableScopeSync`, `enableNdkScopeSync`, `enableNativeCrashHandling`,
`enableAutoNativeBreadcrumbs`, `enableAutoSessionTracking`,
`enableAppHangTracking`, `enableWatchdogTerminationTracking`) enabled; thread
attachment, failed-request capture, replay or profiling enabled; a throwing
hint clear that sends the event; a malformed DSN that aborts start-up;
navigation auto-transactions enabled; `options.debug` true in a release
build; global error handlers installed after critical initialisation; a
tracing transaction that bypasses the transaction or envelope scrub;
`beforeSend` / `beforeSendTransaction` or the envelope scrub not installed by
the init path; a release build without a DSN reaching the same state as debug,
or its message not reaching the sink; and `sentryAllowedRoles` differing from
the backend `APP_ROLES`.

**Why:** Screens show child records, so a screenshot, a view tree, an
attachment or any personal string in a label slot, sent to a third party,
discloses them. Missing configuration must not hide a blind fleet, and a
scrub that checks keys but not values, or that the SDK silently replaces, only
looks safe.

**Enforced by:** `apps/flutter/test/core/monitoring/sentry_privacy_test.dart`
(scrub, options, init wiring, DSN states, navigation observer),
`apps/flutter/test/core/monitoring/sentry_scrub_labels_test.dart` (native
channels, breadcrumb hook, stack-trace allow-list, label fields, transactions,
envelope header, log output),
`apps/flutter/test/core/monitoring/sentry_scrub_fields_test.dart` (fields the
event scrub used to copy through unchanged),
`apps/flutter/test/core/monitoring/sentry_telemetry_hardening_test.dart`
(context string values, attachments, the real SDK ordering for error events,
header fields, id form, backend role parity),
`apps/flutter/test/core/monitoring/sentry_startup_hardening_test.dart`
(native-path and risky options, malformed DSN, start-up ordering, hint
fail-closed),
`apps/flutter/test/core/monitoring/sentry_service_test.dart` (uninitialised
service),
`apps/flutter/test/core/monitoring/sentry_call_sites_test.dart` (what the app
call sites put on the wire),
`apps/flutter/test/core/monitoring/error_handlers_test.dart` (global error
handler log output; run again under `--dart-define=dart.vm.product=true` by the
CI step "Test release-mode telemetry defaults" in
`.github/workflows/flutter-ci.yml`, which carries the release-DSN assertion),
`apps/flutter/test/core/router/router_navigation_breadcrumbs_test.dart` (the
app router mounts the Sentry navigation observer, breadcrumbs only),
`apps/flutter/test/core/offline/sync_queue_corrupt_salvage_test.dart` (sync
queue capture carries the exception type only) and the Semgrep rules
`brightpath-no-flutter-telemetry-leak-options` and
`brightpath-no-raw-sentry-navigator-observer` (fixtures and mutation proofs in
`scripts/test_brightpath_semgrep_rules.py`).


### INV-SEC-062 — An onboarding one-time code MUST be persisted only as a keyed digest

**Applies to:** backend (onboarding OTP challenges in `verification_codes`)

**Normative:** A one-time code issued by the onboarding OTP flow MUST be stored
only as a keyed digest under the server-held key. The raw code MUST exist only
in the delivered message, and verification MUST compare digests. A digest that
is unkeyed, or that is replaced by the code itself, MUST NOT be stored.

**Falsified by:** a `verification_codes` write from the onboarding OTP path whose
`code` column holds the emailed six-digit value; a verify path that compares a
submitted code with a stored plaintext value.

**Why:** A six-digit code has a 10^6 search space. A plaintext row in a database
read gives the reader a live code for the whole expiry window. An unkeyed hash
is reversed in one pass, so the key is what keeps a read-only leak from being
directly usable.

**Enforced by:** `backend/src/onboarding/onboarding-otp-consume-storage.spec.ts` and `backend/src/onboarding/onboarding-otp.service.spec.ts` and `backend/src/auth/auth-verification-code-digest.spec.ts` and `backend/src/auth/auth-verification.service.spec.ts` and `backend/src/misc/misc-auth-otp-code-digest.spec.ts` and `backend/src/misc/misc-auth-otp-challenge.service.spec.ts`

### INV-SEC-065 — A secret-shaped variable MUST NOT carry a public build prefix

**Applies to:** workflows, portal and marketing sources, and the committed env
examples (Feature 80 FR-007, US-80.2)

**Normative:** A variable whose name is secret-shaped (secret, private,
password, token, encryption, service-role, signing, credential, or a `_KEY`
that is not an anon, publishable or public key) MUST NOT be named with a public
build prefix (`VITE_`, `NEXT_PUBLIC_`, `EXPO_PUBLIC_`), because the bundler
compiles such values into browser artifacts. Only the closed allowlist of
publishable client keys is exempt. The scan MUST hold a floor for every scanned
root and require every named example file; a missing root, a missing example or
a name count under the floor MUST fail rather than report a smaller clean scan.

**Falsified by:** `VITE_STORAGE_ENCRYPTION_KEY` (or any `NEXT_PUBLIC_*_SECRET`)
appearing in a workflow, client source or env example while the gate passes; a
renamed `apps/marketing/src` or deleted `.env.vercel.example` reducing the
population without a failure.

**Why:** A secret placed behind a public prefix is published to every visitor
of the client surface. Feature 80 found no check that scanned names at all, so
nothing could fail on a key that a build had already shipped.

**Enforced by:** gate `[75]` — `scripts/check-public-secret-prefix.mjs`, with its per-root floor proofs in the gate's row test and the rule proofs in `scripts/feature-80-supply-chain.test.mjs` (gate `[80]`); also the dependency-audit job of `.github/workflows/security.yml`.

### INV-SEC-066 — A client build with server-secret canaries MUST leak no canary into any artifact or log

**Applies to:** every client surface build (portal/PWA, marketing; Android and
iOS when a native profile is enabled) (Feature 80 FR-010, US-80.2)

**Normative:** Each client surface MUST be built with a fresh random canary in
every server-secret variable named by the committed env examples, and its
deployable artifact and build log MUST be scanned for each canary raw, base64,
hex and URL-encoded; every file is read, a large one in overlapping chunks,
none skipped for size. Any occurrence MUST fail. A failed build, a missing or
near-empty artifact, an empty log, a removed secret-name source, a canary
shorter than the minimum or a name count under the floor MUST fail; canaries
MUST NOT be written to disk or printed by the scanner.

**Falsified by:** a bundler `define` that inlines `process.env` passing the
scan; a build that exits non-zero, or an artifact directory that is missing,
being reported as "no canary found".

**Why:** The bundler's prefix rule is the only thing keeping server secrets out
of client bundles, and a single misconfigured `define` or logged environment
defeats it. Only a build that is actually given the secrets can prove they do
not escape.

**Enforced by:** gate `[76]` — `scripts/secret-canary-scan.mjs` in its `build` mode, with its proofs in the gate's row test and `scripts/feature-80-supply-chain.test.mjs` (gate `[80]`); also the dependency-audit job of `.github/workflows/security.yml`.

### INV-SEC-067 — A supply-chain exception MUST be registered, owned, compensated and expire to failure

**Applies to:** dependency, secret, static-analysis, container and
infrastructure scanner gates, the register `security/supply-chain-exceptions.json`
and every other place an advisory can be muted (Feature 80 FR-011, FR-012,
US-80.3)

**Normative:** The register MUST be the only exception channel. Every exception
MUST name a finding, an owner, compensating evidence and an expiry, and an
exception that is incomplete or past its expiry MUST fail the gate. An advisory
muted outside the register (for example `pnpm.auditConfig.ignoreGhsas` or
`ignoreCves` in `package.json`) MUST fail unless a live register entry with the
same finding id covers it. The workspace production dependency audit MUST gate
at HIGH. Scanner evidence MUST fail on a missing scanner target, a scanner exit
other than a completed scan, a malformed report, a zero scanned population, an
unrecognised severity, or a finding at or above the threshold that no live
exception covers. No scanner step may end in a concealed success.

For GHSA-2756-j7rr-9464, the published unzipper 0.12.4 remediation MUST NOT be
treated as proof of extraction containment: direct unzipper module access
(including extraction subpaths) in application source MUST remain forbidden.
Spreadsheet consumers use the in-memory ExcelJS Workbook API. Any future
extract-to-disk boundary requires a separate containment review and tests.

**Falsified by:** an exception whose `expires_at` has passed while the gate
passes; a GHSA in `pnpm.auditConfig.ignoreGhsas` with no register entry while
the audit passes; `pnpm audit` failing to reach the registry and the step
reading the empty output as clean; a `"severity": "high"` advisory ranked below
the threshold because its case was not normalised.

**Why:** A permanent ignore list and a critical-only threshold let known HIGH
advisories ship indefinitely with no owner and no end date, and a scanner that
read nothing printed the same success as a clean one.

**Enforced by:** gate `[77]` — `scripts/check-supply-chain-exceptions.mjs` over a fresh `pnpm audit --prod --json`, with its row tests and `scripts/feature-80-supply-chain.test.mjs` (gate `[80]`); also the workspace production audit step of `.github/workflows/security.yml`. The `brightpath-no-direct-unzipper` rule in `.claude/semgrep/brightpath-invariants.yml` runs through gate `[8]`, with alias/subpath proofs in `scripts/unzipper-reachability.test.mjs` at gate `[77]`.

### INV-SEC-068 — Every deployable surface MUST produce a CycloneDX 1.5 SBOM bound to its committed lockfile

**Applies to:** backend, portal/PWA and marketing (Android and iOS when a
native profile exists) (Feature 80 FR-022, O-80-6)

**Normative:** Each deployable surface MUST produce a CycloneDX 1.5 JSON SBOM
from its committed lockfile alone (never from an installed `node_modules`
tree) by an exact pinned generator that reads that lockfile format: the npm
lockfile surface (backend, `backend/package-lock.json`) with the exact pinned
`@cyclonedx/cyclonedx-npm` in `--package-lock-only --omit dev` mode, and the
pnpm workspace surfaces (portal, marketing, `pnpm-lock.yaml`) with the exact
pinned pnpm release's `pnpm sbom --lockfile-only --prod`, whose tarball MUST
match the recorded sha512 integrity before it runs. Each SBOM is stamped with
its lockfile's sha256. Verification MUST fail when an SBOM is missing, is not
CycloneDX 1.5, has zero components, claims a lockfile digest different from
the committed lockfile, omits a package that every production install of the
surface contains according to the committed lockfile, or lists a component the
surface's production dependency graph in that lockfile cannot reach; and MUST
fail when fewer than the floor of surfaces is produced. The SBOM digest MUST be
recorded in the build provenance record.

**Falsified by:** a surface dropped from the SBOM run with the run still
passing; an SBOM generated before a lockfile change being accepted after it; a
generator range instead of an exact version; an SBOM produced by suppressing
generator errors whose component list omits or invents packages relative to
the committed lockfile while verification passes; a generator tarball whose
integrity differs from the recorded value being run.

**Why:** No SBOM generator existed in the repository, so a release could not
say which components it shipped, and a stale SBOM was indistinguishable from a
current one. The first generator, `@cyclonedx/cyclonedx-npm`, reads an npm
tree through `npm ls` and failed (ELSPROBLEMS) on the pnpm workspace layout,
so a format-and-digest check alone could not tell a correct SBOM from a
partial one.

**Enforced by:** gate `[79]` — `scripts/sbom.mjs` in its `all` mode with the lockfile closure check in `scripts/sbom-lockfile-closure.mjs`, with its row test `scripts/feature-80-fr-022-sbom.test.mjs` and `scripts/feature-80-supply-chain.test.mjs` (gate `[80]`); also the dependency-audit job of `.github/workflows/security.yml`.

### INV-SEC-069 — A provenance record MUST bind exact artifact digests to protected-branch source

**Applies to:** every deployable client artifact and its provenance record
(Feature 80 FR-013, FR-014, US-80.4)

**Normative:** A build provenance record MUST bind the git tree hash and the
operation-catalogue digest, the lockfile, generated-client and configuration
digests, the toolchain, and an artifact digest over every file's path and
content for each surface, together with each surface's SBOM digest. Recording
MUST refuse a branch other than `main` or `dev`, a HEAD that is not an ancestor
of that branch, a record with zero artifacts and an artifact surface without an
SBOM digest. Verification MUST reject an artifact whose digest differs from the
recorded one even when its file names are identical, an unrecorded surface and
an unproven ancestry. Until ADR-007 is accepted the record is unsigned evidence
and MUST NOT be called signed.

**Falsified by:** a rebuilt artifact with the same file names passing
verification; a record written from a feature branch; a record with no
artifact or no SBOM digest being accepted.

**Why:** Matching file names say nothing about the bytes that were tested; only
a content digest bound to reviewed protected-branch source stops a rebuilt or
wrong-branch artifact from being promoted.

**Enforced by:** gate `[80]` — `scripts/feature-80-supply-chain.test.mjs` exercising `scripts/build-provenance.mjs` (digest, wrong-branch and unrecorded-surface rejection); gate `[79]` — its row test proves `record` refuses zero artifacts and a surface without an SBOM digest; the record-and-verify run is the provenance step of the dependency-audit job in `.github/workflows/security.yml`, which runs on `main`.


### INV-SEC-070 — The native surface MUST NOT embed a web runtime or browser storage, and shared themes MUST NOT touch credentials

**Applies to:** apps/flutter, apps/portal, packages/shared (design tokens and themes)

**Normative:** `apps/flutter` MUST NOT import or depend on a WebView, Capacitor,
Cordova or Electron package, and MUST NOT use a browser storage API (`dart:html`,
`package:web`, `universal_html`, `window.localStorage` / `sessionStorage` /
`indexedDB`, `document.cookie`). Portal web storage MUST NOT address a key owned
by a native secure-storage adapter; that closed key list is extended in the same
change that adds a native key. Shared design tokens and themes MUST import no
storage, auth, session or credential module, and a seeded credential canary MUST
never appear in a token or theme artifact.

**Falsified by:** a WebView/Capacitor/Cordova/Electron import or pubspec
dependency in `apps/flutter`, a browser storage call in Flutter code, a portal
`localStorage`/`sessionStorage` access to a native-owned key, or a token/theme
output that contains a seeded credential.

**Why:** feature 41 (FR-011, US-41.6) moved both surfaces onto shared semantic
tokens. A shared theme layer is the easiest place for a web runtime or a
credential read to cross into the native app unnoticed.

**Enforced by:** Semgrep `brightpath-no-flutter-webview-import`,
`brightpath-no-flutter-webview-dependency`,
`brightpath-no-browser-storage-in-flutter`,
`brightpath-no-native-storage-key-in-portal` (`.claude/semgrep/brightpath-invariants.yml`,
ratchet gate `[8]`); `apps/portal/src/theme/FR-011.semantic-tokens.test.ts`;
`apps/flutter/test/core/theme/us_41_6_theme_test.dart`.
### INV-SEC-071 — Container and IaC scans MUST prove a non-empty tracked population and fail closed

**Applies to:** every git-tracked Dockerfile/Containerfile, docker compose file
and GitHub workflow YAML (Feature 80 FR-012, US-80.3)

**Normative:** Every tracked Dockerfile/Containerfile MUST be evaluated by the
pinned Trivy release (0.77.0, SHA-256 pinned in CI, embedded checks via
`--skip-check-update` and a fresh gate-owned `--cache-dir`, never a previously
downloaded check bundle) with a non-zero check count, and every tracked compose
file and workflow YAML MUST be evaluated by the BP-IAC rules (C001 privileged,
C002 docker socket mount, C003 host namespace, C004 `cap_add` ALL/SYS_ADMIN,
W001 a run line ending in `|| true`/`|| :`/`|| exit 0`, W002
`continue-on-error: true`, W003 a `pull_request_target` checkout of the PR
head). The gate MUST fail on a removed expected target, a zero population, a
missing/unparsable/empty report, a non-zero or uncaptured scanner exit, a
tracked Dockerfile absent from the report, an unknown severity, an uncovered
HIGH/CRITICAL finding, or an expired/incomplete exception in
`security/supply-chain-exceptions.json`. Finding ids are file-scoped:
`trivy:<ID>:<path>`, `bp-iac:<RULE>:<path>`.

**Falsified by:** a scan that passes with zero evaluated files; a HIGH finding
in one Dockerfile covered by an exception registered for a different file; a
scanner crash reported as a pass.

**Why:** A scanner that silently evaluates nothing, or whose exit status is
discarded, reports green on exactly the images and workflows it never saw.
The version pins the embedded checks, parser/report schema and severity
vocabulary together; a pin change requires a recorded no-weakening comparison
against the prior findings. See `docs/evidence/trivy-pin-077-20261208/README.md`.

**Enforced by:** gate `[81]` — `scripts/ci-local-gates.sh` runs the pinned Trivy and `scripts/check-container-iac-scan.mjs`, with the test floor on `scripts/feature-80-fr-012-container-iac-scan.test.mjs`; the `container-iac-scan` job in `.github/workflows/security.yml`.

### INV-SEC-087 — A container MUST run unprivileged and publish only on loopback unless a recorded exception says why

**Applies to:** every git-tracked Dockerfile/Containerfile and every tracked
docker compose file (product, staging, monitoring and tooling images alike)

**Normative:** The final stage of every tracked Dockerfile MUST set a `USER`
that is not root (a named unprivileged image user or a numeric uid), and the
image MUST hand that user only the directories the process actually writes
(logs, upload fallbacks, a regenerated runtime-config file, temp/pid paths);
everything else stays root-owned. An image that genuinely needs root for its job
MUST say so in a comment in the Dockerfile naming the risk and the compensating
control, and MUST carry a live, file-scoped `trivy:DS-0002:<path>` entry in
`security/supply-chain-exceptions.json`. A compose service MUST NOT be
privileged or mount a Docker socket in a product stack, and every published
port MUST bind `127.0.0.1` unless it is the stack's declared public entry
point. Services in the self-hosted stack MUST set
`security_opt: [no-new-privileges:true]` unless the service records in the
compose file why it does not.

**Falsified by:** a tracked Dockerfile whose final stage has no `USER` or sets
`USER root` without a recorded exception (Trivy DS-0002); a compose port written
as `"3000:80"` (all interfaces) on a service that is not the public entry point;
a `privileged: true` service or a `docker.sock` bind in a product compose file.

**Why:** The container-hardening review (Trivy DS-0002 plus hadolint) found the
portal nginx image, the development backend image and all four GE tooling images
running as root, the root production compose publishing the app on every
interface with floating `latest` image tags, and the local CI runner running as
root with the VM's docker.sock mounted and no note beside the Dockerfile. A
root process turns any remote-code bug into full control of the container's
filesystem, and an all-interfaces port bypasses the reverse proxy.

**Enforced by:** gate `[81]` — Trivy DS-0002 on the tracked Dockerfiles and the
BP-IAC C001/C002 rules on the compose files, via
`scripts/check-container-iac-scan.mjs`; `scripts/sec-ops-hardening.test.mjs`
for loopback binding of the monitoring and data services in
`docker-compose.yml`, `docker-compose.production.yml` and
`monitoring/docker-compose.yaml` (that test still admits the production `app`
service on all interfaces). The `deploy/selfhost/` compose models (including
staging/practice and all optional profiles) are additionally checked by
`scripts/security-build-posture.py
--network --selftest` through `deploy/selfhost/tests/regression.sh all` (gate
`[71]`). That proof renders Compose without environment interpolation or
env-file resolution, adapts both Caddy configurations with the pinned image,
checks DB/edge isolation and proxy administration, and rejects hostile models.
It is repository-only evidence, not a cloud firewall or live ingress proof.
The `no-new-privileges` rule is not yet mechanically checked by this proof.

### INV-SEC-117 — Every string interpolated into a system email HTML body MUST be HTML-escaped, whatever its origin today

**Applies to:** backend system email body builders that assemble HTML with
template literals (`backend/src/onboarding/invitation-email.template.ts` and
any template of the same shape)

**Normative:** Every string value interpolated into an HTML email body — text
nodes and attribute values (including `href` URLs) — MUST pass through
`escapeHtml` (or an auto-escaping renderer) at the point of interpolation. A
value MUST NOT be left raw because its current source is configuration or a
server-built URL; only numbers formatted by code and compile-time constants may
be interpolated unescaped.

**Falsified by:** a template unit test that passes `<a href=//evil.test>x</a>`
or `"><script>` in any string parameter and finds that markup verbatim in the
rendered body.

**Why:** IFE-36 (C04 H1): the invitation email escaped displayName, role and
email but interpolated `schoolName` (three sites) and `invitationUrl` (`href`)
raw. Today both come from `SCHOOL_NAME`/server code, but switching to
`tenant.name` would turn the raw value into stored HTML injection in mail sent
from our domain.

**Enforced by:** `backend/src/onboarding/invitation-email.template.spec.ts`
(IFE-36 cases, including the every-parameter marker test), and
`backend/src/communication/email/system-email/resolvers/b60-review-resume-link-escaping.spec.ts`
(B60-R5 URL attribute breakout and name-escaping controls).

### INV-SEC-120 — A buffered provider GET MUST have an absolute budget covering DNS through body completion

**Applies to:** the shared pinned provider GET transport, its tenant gateway
status-query callers, and the import worker's guarded download.

**Normative:** A buffered GET MUST start its absolute deadline before resolving
DNS and MUST settle no later than its declared timeout; a call with no declared
timeout MUST use 10,000 ms. A caller MAY set an earlier deadline, never a later
one. Periodic response bytes MUST NOT extend the budget. On expiry an existing
request MUST be destroyed, and a DNS answer arriving after expiry MUST NOT open
a socket. Completion or failure MUST clear the deadline timer. Destination
vetting, pinned address selection, redirect refusal and body-size bounds remain
mandatory independently of this budget (INV-SEC-081/098).

**Falsified by:** an MTN/Airtel tenant gateway still pending or not destroyed at
8,000 ms while sending a byte each second; DNS opening a socket after that
deadline; an undeclared timeout allowing a call beyond 10,000 ms; or a timer
left after a finite reply or refusal.

**Why:** B60-R3 reproduced an inactivity-only timeout in both status-query
siblings of the import worker. CTO-EGRESS-CONNTEST-BUDGET-001 assigns the
declared timeout (or 10,000 ms when absent) as the absolute budget. Enforcing
this at the shared GET boundary prevents the next caller from omitting it.

**Enforced by:** `backend/src/finance/b60-review-provider-query-deadline.spec.ts`
(real MTN/Airtel query paths), `backend/src/finance/provider-egress-budget.spec.ts`
(exact declared/default deadline, DNS and late-socket refusal),
`backend/src/common/provider-egress-deadline.helper.spec.ts` (all terminal-path
timer cleanup), and `backend/src/queues/processors/import.processor.egress.spec.ts`
(30-second import budget and destination-vetting preservation).

### INV-SEC-119 — A ceremony that checks a typed contact MUST use one canonical contact for every lookup, create and digest check

**Applies to:** backend identity ceremonies that accept a caller-typed contact
(email or phone) and both match it against a stored contact digest and look up
or create a provider subject for it (`backend/src/auth/web-ceremonies/`, today
`invitation-setup.helper.ts`)

**Normative:** Within one ceremony the typed contact MUST be normalised once by
the same function the stored digest was built with, and that canonical value
MUST be the only value bound into every provider/identity lookup, provider
create and profile write. A raw caller-typed variant (case, surrounding
whitespace, or a Unicode character the normaliser folds to the canonical
address) MUST NOT reach a lookup, so a variant the digest accepts as the
invited contact is never treated as a different contact further on. A variant
the normaliser does not fold to the canonical value (a homoglyph) MUST be
refused before any lookup.

**Falsified by:** a typed contact that matches the stored digest but whose
provider lookup misses the existing subject for the canonical address (the
setup step then answers unavailable or tries a second create), or any lookup
query bound with the un-normalised typed value.

**Why:** C17 AUTH-011: the setup step matched the invitation digest on the
trimmed, lower-cased contact but looked up `auth.users` with the raw typed
string, so a KELVIN SIGN (or padded) variant passed the digest and then missed
the invitee's existing subject.

**Enforced by:** `backend/src/auth/web-ceremonies/invitation-setup.attack.spec.ts`
(case/whitespace and Unicode case-fold variants resolve to the existing subject;
a homoglyph is refused before any lookup).

### INV-SEC-122 — A principal-population predicate MUST recognise every stored role label the route guard admits as a member role

**Applies to:** `backend/src/auth/mfa-required-principal.helper.ts` and any predicate that decides a security population (MFA-required, step-up, elevation) from live `user_roles` labels while `RolesGuard` admits those labels through `normalizeRole` / `ROLE_ALIASES`.

**Normative:** A population predicate MUST classify a stored label exactly as the route guard would admit it: a label that `normalizeRole` folds into a member role (an alias, any case, surrounding whitespace) MUST be a member. The predicate MAY only be stricter than the route guard, never looser, and MUST NOT use rank.

**Falsified by:** a role label that `RolesGuard` admits to a role-granting or security-settings route (role-grant, deprovision, role-context, tenant security settings, session settings, login-attempt reset, API-key revoke) for which `principalRequiresMfa` returns false, e.g. a `headmaster` row admitted as `principal` to `POST /user-roles` without mandatory MFA.

**Why:** AUTH-067 (cloud wave C20, H3): the MFA population matched exact labels only, while `RolesGuard` admitted `headmaster`, `headmistress` and `head_teacher` as `principal` (a `USER_ADMIN_ROLES` member), so such a row could grant roles or switch `require_mfa` off password-only.

**Enforced by:** `backend/src/auth/auth-067-mfa-population-census.spec.ts` (census over the `@Roles` of every role-granting and security-settings handler, expanded through every alias `normalizeRole` folds into each role).


## INV-VERIFY — the integrity of the checks themselves

> This domain is the self-improving half of the loop. A defect here does not
> break the product; it breaks the loop's ability to see that the product is
> broken, which is worse.

### INV-VERIFY-001 — A gate MUST be proven able to fail

**Applies to:** every gate and every regression test

**Normative:** Every gate
and every regression test MUST be mutation-proven: break the thing it guards,
watch it fail, restore, watch it pass. A check is guilty until a mutation proves
it can fail.

**Falsified by:** a gate whose enforcement branch has never been
exercised.

**Why:** seen 13+ times — including three checks that had never run
at all.

**Enforced by:** gate `[86]` — `scripts/check-gate-mutation-proofs.mjs` reads the
gate battery and applies the clause's own falsifier ("a gate whose enforcement
branch has never been exercised") to every checker that can prove itself with
`--selftest`: the FIRST invocation of such a checker must be its mutation proof
(a proof that runs after the plain run has already certified the tree proves the
detector on a tree that passed), and no invocation may discard its exit status
(`|| true`, `|| :`, `| tee`), because a masked failure still reaches
"GATES: ALL PASS". It found six gates running mutation-provable checkers with no
proof at all — `[16]`, `[30]`, `[35]`, `[36]`, `[37]`, `[65]` — including gate
`[16]`, whose own comment already claimed the scanner "selftests itself before it
certifies"; all six now run the proof first. The checker's `--selftest` proves
each shape is rejected and that a downstream gate reusing an already-proven
checker, a checker with no mutation suite, and a documentation line naming a
checker are not findings; its floors (80 gate blocks, 80 invocations, 30 mutation
proofs) make a reflowed gate script fail instead of scanning nothing. Inline shell
gates with no self-testable checker, and the human break/restore step for them,
remain the process obligation of the VERIFY step.

### INV-VERIFY-002 — A tree-walking check MUST assert it scanned something

**Applies to:** every gate

**Normative:** A `find`/`grep`/`walk` over a missing
or renamed tree returns nothing, and nothing found reads as nothing wrong. Every
tree-walking gate MUST assert a non-empty floor of files or blocks scanned.

**Falsified by:** deleting or renaming the target tree, breaking the discovery
glob/parser, or reducing the expected corpus below its floor while the check
still exits successfully with zero findings.

**Why:** Many shell and filesystem APIs treat an empty match as a successful
empty result. Without an independent floor, a broken scanner and a perfectly
clean repository are observationally identical.

**Enforced by:** `scripts/check-gate-floors.mjs` (gate `[35]`); gate `[17]`
also pins the complete migration-file floor (the `MINIMUM_MIGRATION_*` and
`MINIMUM_PORTABLE_MIGRATION_TESTS` constants in that script are the single
source of the numbers) and independent R124 finance
PGlite, focused production-helper, and full-schema production-call-graph
real-PostgreSQL test floors, including the ADR-005 BFF session transition,
privilege, epoch-fencing and event-atomicity cases, and the bpa_transport
custody-ledger real-PostgreSQL proof step with its own
`BPA_TRANSPORT_POSTGRES_TEST_FLOOR`, through
`scripts/run-migration-regression-gate.sh`.

### INV-VERIFY-003 — A test MUST be able to fail

**Applies to:** backend, portal

**Normative:** A test block whose assertions are
absent, tautological, or reachable only inside a loop or branch the test never
proved runs, passes whatever the product does. The counts MUST ratchet down and
MUST NOT increase. Environment fixtures (`document.body`, an RTL `container`)
are not assertion subjects.

**Falsified by:** removing or inverting the product behaviour without making the
test fail; an assertion on a literal, mock return, or environment fixture; or an
assertion reached only through an iteration/branch whose non-vacuity the test
never proves.

**Why:** `expect(container).toBeTruthy()` scored as
coverage; 1,373 portal bodies sat behind a reported count of 159.

**Enforced by:** gates `[11]`, `[34]`, `[34b]`

### INV-VERIFY-004 — A test MUST NOT mock the module under test

**Applies to:** apps/portal

**Normative:** A suite MUST NOT `vi.mock` the module
it claims to exercise. The mock replaces the subject, so the assertions describe
the mock and the product is never run.

**Falsified by:** a suite resolving its declared subject to a `vi.mock`, manual
mock, alias substitute, or factory double rather than executing the first-party
module whose behaviour the test title claims.

**Why:** Mocking the subject lets a test assert exactly the values its own mock
returns. It remains green when the real module is missing, broken, or no longer
exports the claimed behaviour.

**Enforced by:** gate `[33]`

### INV-VERIFY-005 — A test MUST reference the product it claims to test

**Applies to:** every surface

**Normative:** A suite that imports nothing but its test framework and asserts
on literals it just wrote covers nothing. At least one executable path in the
suite MUST reach first-party product code or read the repository artifact the
suite names as its subject. A mocked module, a type-only import, and test-only
fixtures/helpers with no product dependency do not satisfy that requirement.
Alias and relative imports MUST be resolved before classification; moving test
plumbing outside a directory literally named `tests` cannot turn it into
product code. Generated coverage loaders that import the product corpus are
valid because their subject is module loading, not their final sentinel
assertion.

**Falsified by:** a Flutter `testWidgets` block importing only
`flutter_test` and asserting `true`; a portal suite importing only a mocked
first-party client; or a test of `src/lib/test-helpers/**` whose target has no
runtime product dependency.

**Why:** Hundreds of tests had names matching production behaviour but never
reached production code. Discovery and assertion counts therefore overstated
the verified surface while product regressions could not affect the result.

**Enforced by:** `scripts/check-portal-orphan-tests.mjs` (gate `[36]`) walks
the Portal unit, Portal Playwright, marketing, backend, and Flutter test corpora
with per-surface non-vacuity floors and positive/negative classifier selftests.

### INV-VERIFY-006 — Central verification MUST be bound to one exact source tree

**Applies to:** every central verification leg and artifact build

**Normative:**
Central verification MUST start with zero active working-tree writers, capture
the complete source identity for every input the leg can read, finish with zero
active writers and the same source identity, and emit a receipt bound to that
exact source. A passing child process on a tree that changed while the process
ran MUST NOT certify the before-tree, the after-tree, or the round.

**Falsified by:** a verification or build launched while a writer is active; a pre/post
source fingerprint mismatch; or a reported pass with no receipt that binds the
result to the exact source it read.

**Why:** R121's reported central battery ran
on a moving tree. Its originally reported test totals are historical
observations, not conformance evidence for commit `be7589d0b`; an independent
snapshot recheck also makes gate `[39]` fail at that commit.

**Enforced by:**
`scripts/canonical-backend-verification.mjs` and gate `[28]` bind the backend
receipt; `scripts/quick-verify.test.mjs` proves the tracked compatibility
entry point delegates without masking to the authoritative local graph;
`scripts/masterpiece/test_control_plane.py` at gate `[48]` proves the
control plane binds the frozen tree fingerprint, writer lock, runner exit,
result artifacts, and qualification context for every central leg before a
round may advance.

### INV-VERIFY-007 — Verification workflows MUST be wired and fail closed

**Applies to:** .github/workflows

**Normative:** A workflow whose command,
trigger or bundle gate is absent is not a check. Every blocking command,
including security scanners and artifact-budget probes, MUST propagate its
failure; missing or malformed measurement inputs MUST fail closed; and an
aggregate status job MUST require every job it presents as blocking. A workflow
file that cannot parse never runs at all.
A blocking step MUST also report its own failure. Under GitHub's `bash -e` a
`$?` read after a failing command is dead, so a capture MUST be written
`rc=0; out=$(cmd) || rc=$?`.
One disclosed exception: `pr-spec-contract.yml` is the trust root, pinned by an
owner-reviewed digest, and still holds a dead `rc=$?` read. It runs under
`set -uo pipefail`, so the step still exits non-zero and fails closed but loses
its failure output. `scripts/workflow-exit-capture.test.mjs` names it in
`TRUST_ROOT_EXCEPTIONS` and must drop it with the next owner-reviewed digest
update.
The Flutter application analysis gate MUST enforce the `VERIFICATION.md` F1
criterion: zero errors, warnings, and information diagnostics. Severity flags,
shell wrappers, and conditional execution MUST NOT turn any of these findings
or an analyzer crash into success; a genuinely clean analysis MUST pass.

**Falsified by:** an invalid workflow; a required command absent, filtered,
conditional, failure-masked, or allowed to continue; a malformed or missing
input reported green; an aggregate success job that can run without a
declared blocking dependency succeeding; or a failing step that exits without
printing which proof failed and its output.

**Why:** the branch-protection workflow requested
`administration: read`, which is not a grantable permission, so the file was
invalid and the job never ran.

**Enforced by:** gates `[24]` and `[30]`; workflow wiring and failure
propagation are exercised by `scripts/test-security-workflow-guards.py`,
`scripts/test-schema-validation-guards.py`,
`scripts/test_code_quality_subgates.py`, and
`scripts/code-quality-subgates.py`. The comprehensive bundle, audit, and
aggregate failure paths are executed by
`scripts/test-verification-workflow-guards.py` at gate `[30]`.
Flutter analysis severity and exit propagation across Flutter CI, Android CI,
iOS CI, and the local mirror are exercised by
`scripts/test-flutter-workflow-guards.sh` at gate `[22]`.
Dead `$?` captures across every workflow are rejected by
`scripts/workflow-exit-capture.test.mjs` (workflow-guard-tests).

### INV-VERIFY-008 — The local gate script MUST actually mirror CI

**Applies to:** scripts/ci-local-gates.sh

**Normative:** Every surface's repository-local, blocking CI suite MUST be
required by the local mirror for the exact current source. The mirror MAY run a
suite inline or require a fail-closed exact-source receipt produced by the
documented immediately preceding command; a static guard over workflow YAML or
an implementation-only test of the receipt verifier is not a substitute.
Browser suites that serve generated output MUST first build that output from
the current source; a previously existing build directory is not evidence.
Distinct blocking static domains MUST remain distinct in the mirror: a
production bundle is not a substitute for a zero-warning ESLint command (and
must not be assumed to run it), while a debt-ratcheted typecheck must execute
the actual project rather than an empty solution configuration.
Live-service suites that require production credentials remain independently
blocking in their owning workflow and are not misrepresented as
repository-local verification. A general browser lane MAY retain those cases
as skips only when each exact test identity, expected category, NOT VERIFIED
reason, and annotation origin are fail-closed in its machine-readable report.
A production-only offline case MAY be allocated the same way only when a
separate local gate rebuilds with PWA generation enabled and requires the
offline proof.

**Falsified by:** a blocking repository-local CI suite absent from the mirror;
a stale receipt or build directory accepted as current; a static workflow guard
substituted for the suite it inspects; a package command that compiles or tests
zero product files; or an unexplained live-service skip represented as local
verification.

**Why:** the script called itself a local mirror and never ran Flutter at all;
196 broken Flutter tests and an exit-1 analyze sat in the tree behind 39 green
gates. The edge Deno suite had the same hole before it. R124 then found the same
false-green path for delegated portal work: the local gate checked Vitest
discovery but never executed a single portal test. Marketing also started the
last `.next` directory on disk unless verification rebuilt it first.

**Enforced by:** gates `[12]`, `[17]`, `[21]`, `[28]`, `[32]`, and `[40]`;
gate `[32]` builds with `NODE_ENV=production`, pins the fresh local preview
origin, runs the full 135-test Chromium inventory with zero retries, and
validates every exact identity, outcome category, and allowed skip annotation
through `scripts/portal-e2e-manifest.mjs`,
`scripts/verify-portal-security-report.mjs`, and their mutation suite. The
test count is pinned by the `EXPECTED_E2E_TESTS` rows of
`scripts/portal-e2e-manifest.mjs`, which
`scripts/r122-verification-wiring.test.mjs` requires to number exactly 135. Gate
`[40]` independently owns the PWA-enabled offline case.

### INV-VERIFY-009 — Generated artefacts MUST be regenerated inside verification

**Applies to:** backend, Flutter, generated Dart SDKs, and release builds

**Normative:** Generated clients and Dart parts that live in `node_modules` or
ignored source paths never regenerate on a warm tree. Generation MUST be an
explicit, fail-closed pre-step owned by every verification or release command
that consumes them, never left solely to `postinstall`, an npm lifecycle hook,
a prior checkout, or a non-fatal workflow step. The verifier's behavioral
proof MUST fail if that explicit pre-step is removed or reordered after its
consumer.

**Falsified by:** a consumer running before generation, generator failure being
ignored, a warm-tree or ignored artifact satisfying the check without current
source provenance, or removing or reordering the explicit generation step
without making the workflow guard fail.

**Why:** the suite
and the tsc gate validated against a schema that no longer existed, hiding a
service upserting on a compound unique the schema had dropped. Flutter CI,
release workflows, the local Android builder, and the audit graph likewise
consumed ignored Drift/Freezed/Riverpod output without proving it came from the
current source, while four workflows explicitly swallowed generator failure.

**Enforced by:** gates `[22]`, `[27]`, `[28]`, and `[40]`, including
`scripts/test-flutter-workflow-guards.sh`,
`scripts/r122-verification-wiring.test.mjs`, and
`scripts/canonical-backend-verification.mjs`.

### INV-VERIFY-010 — Evidence MUST live inside the mount that reads it

**Applies to:** every check that reads files

**Normative:** A check reading
files outside the mount its CI runs in degrades silently. It MUST either vendor
the evidence inside the mount with a freshness gate or make its absence a hard
failure. An `existsSync()` fallback MUST NOT turn the missing evidence into a
pass.

**Falsified by:** the owning CI mount omitting a required evidence path while
the check skips or falls back successfully; or a vendored copy differing from
its canonical source without a blocking freshness failure.

**Why:** a cascade-drift
test parsed `supabase/migrations`, absent from the backend-only Docker mount, so
it saw 1 of 149 migrations and stayed green.

**Enforced by:** gate `[31]`
vendors the DDL and gates its freshness through `scripts/vendor-applied-ddl.mjs`;
the coverage sweep derives its checkout from its own location and binds planned
source bytes, proved by `scripts/masterpiece/test_coverage_contract.py` under its
module floor; backend spec assertions that read
repository files outside `backend/` run at repository level, with no existence
fallback, as `scripts/cross-repo-contracts/*.test.mjs` under exact floors in gate
`[83]`, or as `backend/src/**/*.repo-contract.test.ts` run on the host by the
repo-contract Jest configuration executed at gate
`[84]`; gate `[85]` runs `scripts/scan-mount-fallback-evidence.mjs`, which fails
any directory-walking check that answers an absent evidence root with a silent
empty return instead of a hard failure (an `existsSync()` fallback must not turn
missing evidence into a pass) and, in this change, made the four live instances
fatal — the cross-repo payroll contract test's `files()`, the operation
catalogue's edge-function scan, the session-custody store scan's `walk()` and
the custody-claim registry's `acceptedIds()`.

### INV-VERIFY-011 — A parser MUST NOT assume house style

**Applies to:** every gate that parses source or DDL

**Normative:** Qualifiers
and formatting variants MUST be optional in the pattern, and the parser MUST
assert non-vacuity: every guarded name or exclusion alternative must **resolve**
in the parsed corpus (an ignored generated output may resolve through its
checked-in generator declaration).
Semantic identity MUST come from syntax rather than naming conventions: Prisma
receiver aliases and free functions, Nest `@Controller()` decorators in
non-`*.controller.ts` files (for DTO, response-shape, and line-cap gates alike),
generated-file path boundaries, and the final
top-level checkout segment in an edited absolute path MUST remain visible.

**Falsified by:** a formatting, qualifier, alias, filename, receiver, generated
path, or checkout-path variant that preserves program semantics but disappears
from the check; or an exclusion or guard name that resolves to no parsed source
while the parser reports success.

**Why:** every regex required a literal `public.` prefix; unqualified DDL made
22 REFERENCES and 20 ADD COLUMNs vanish, and three tenant annotations were then
derived from their absence.

**Enforced by:** `scripts/check-gate-floors.mjs` (gate `[35]`) covers global
non-vacuity; parser-specific positive/negative and mutation canaries run through
`.claude/semgrep/brightpath-invariants.yml` (gate `[8]`),
`.claude/hooks/checkout-path.test.mjs` (gate `[18]`),
`scripts/test-flutter-workflow-guards.sh` (gate `[22]`),
`scripts/check-applied-schema-deps.mjs` (gate `[43]`; both the whole-chain and
`--prod-ledger` modes carry positive/negative canaries per OWNER-2026-11-08-LOCAL),
`scripts/check-controller-dto-bindings.mjs` (gate `[46]`), and
`scripts/scan-unapplied-schema-deps.mjs` (gate `[52]`).

### INV-VERIFY-012 — A test asserting an absence MUST prove presence was possible

**Applies to:** every surface

**Normative:** A test that asserts something is
absent MUST first prove the source could have shown it present. Otherwise the
test passes because the mechanism is broken. DOM accessibility tests MUST scan
the root that actually contains a portalled dialog; a mocked backend must prove
that the production subject consumed the mock; and a negative source assertion
MUST have a paired positive canary for the parser or query mechanism.

**Falsified by:** breaking the query, mock injection, portal root, or parser so
the prohibited value could never be observed while the absence assertion still
passes; or removing the positive canary without failing the verifier.

**Why:** two specs asserted
`tenant_id` was absent from three tables that have had the column since an
applied March migration — the tests defended a wrong fix.

**Enforced by:** gate `[21]` executes portal behavioral tests; gate `[43]`
requires real Jest titles and references for pending-schema fixtures; parser
positive/negative canaries named by INV-VERIFY-011 enforce the mechanical half.

### INV-VERIFY-013 — A fix MUST address the class, not the instance

**Applies to:** every finding

**Normative:** On finding a defect, derive its
general form, search for that form across every surface, and fix all of it. When
an existing fix is found, derive the bug's general form and grep for it — never
assume the fix generalised. The sweep MUST include semantic variants, including
money parsed through assignment aliases or cost/rate names, tenant-calendar
days produced in dialogs as well as pages, Prisma delegates reached through
aliases, and guards located outside conventional filenames. A generic local
name such as `value`, `val`, or `cleaned` does not erase the semantic identity
provided by a money-focused component or module.

**Falsified by:** fixing only the reported line while the same semantic defect
remains in another in-scope surface, alias, filename, component, migration, or
call path; or an over-specific detector failing a known equivalent mutation.

**Why:** the role-rank bug was fixed in three
separate rounds because each pass covered only the reported instances. This
clause is why SPECIFY exists.

**Enforced by:** the Semgrep mutation suite at gate `[8]`, the controller/DTO
semantic parser at gate `[46]`, and the round's clause-bound mutation manifest;
cross-surface completeness remains a process obligation of the FIX step.

### INV-VERIFY-014 — A delegated lane whose runner was blocked is unverified

**Applies to:** the loop's own orchestration

**Normative:** Per-finding mutation
proofs say nothing about the suite. Work from a delegated agent MUST NOT be
committed until the **full** suite for that surface has been run centrally. An
agent reporting that its own runner was blocked, sandboxed or killed makes its
entire lane unverified, however good its individual proofs look.

A sharded central suite MUST retain each process's complete raw output and
aggregate every exit status and test count. Failure details from an earlier
shard MUST remain available after later shards complete; a combined trailing
excerpt is not retained evidence. Missing or interrupted shard output MUST NOT
become a clean result.

A backend integration proof that requires a runner-owned external service MUST
have two non-vacuous modes: under the canonical no-application-environment
profile it MUST execute a fail-closed admission case that proves the service
URL cannot be inherited or silently defaulted; under its owning integration
gate it MUST execute the complete behavioral inventory against a freshly
provisioned service. It MUST NOT skip, connect to an ambient database, or make
the external behavioral cases appear to have run in the canonical profile.

**Falsified by:** accepting a delegated lane before its complete central suite;
treating a blocked or killed child as green; discarding an earlier failed
shard's output behind a later successful shard's trailing log; inheriting an ambient service URL
in the canonical profile; skipping the admission case; or claiming external
behaviour ran without the freshly provisioned owning integration gate.

**Why:** a lane
mutation-proved ~30 real findings and shipped 196 failing tests and an analyzer
regression that made every auth test fake inert.

**Enforced by:** gate `[40]`
for Flutter, `[12]` for edge, `[21]` for the portal and marketing web surfaces,
including `scripts/portal-shard-runner.test.mjs` for actual shard execution and
raw-output retention,
gate `[17]` for the complete migration semantic suite (including its mandatory
real-PostgreSQL predicate, production-helper, and production writer-call-graph
proofs), and the canonical receipt (gate `[28]`) for the backend, including
backend integration admission specs. Gates `[17]`, `[20]`, and `[48]` also pin
the semantic migration inventory, portal/loop-graph regressions, and every
declared fix-wave suite. Gate `[48]` refuses qualification unless the centrally
recorded battery for every delegated lane is bound to the frozen source and
complete.

### INV-VERIFY-015 — A stalled or killed run is never a clean round

**Applies to:** the loop

**Normative:** A round reports zero findings only when
every detection angle **completed**. A run that stalled, hit a limit, or was
killed is a false zero and MUST be re-run in full.

**Falsified by:** any planned task missing a terminal bound artifact; unequal
assigned and reviewed inventories; `limit_hit: true`; a timeout, kill, quota,
partial JSON, process failure, or moved source being recorded as a zero result
or reusable resume marker.

**Why:** three false zeros
have been rejected on this basis.

**Enforced by:** gate `[20]` requires the
loop-graph regression suite: detector artifacts are bound to an
orchestrator-computed scoped source-path manifest and file count, and a
limit-hit or partial-review verdict cannot certify a clean scope. Gate `[48]`
also requires every fix-wave child to exit successfully and publish a strict,
plan-bound result that classifies every finding exactly once; the live
`run-round.sh` receipt must reproduce the assigned inventory exactly, report
equal assigned/reviewed counts, and declare `limit_hit: false`. Nonempty prose,
partial JSON, partial review, and limit-hit output are not resume markers. For
exhaustive file coverage specifically,
`coverage_contract.py` makes the 197-chunk plan, strict result shape, source
fingerprint, child status and final exact-completion check mandatory in
`coverage-sweep.sh` and `triage.py`.

### INV-VERIFY-016 — Mutation stubs MUST NOT survive in source

**Applies to:** backend, portal

**Normative:** The mutation-proof protocol edits
source. No mutation stub MUST remain after the proof completes or aborts.

**Falsified by:** a mutation sentinel, intentionally broken branch, temporary
replacement, `.mutant`, reject file, or protocol marker remaining in tracked
product source after restoration.

**Why:** Mutation evidence deliberately makes the product wrong. A crashed or
misordered restoration can ship that proof mutation as the implementation,
turning a strong verification technique into a production regression.

**Enforced by:** gate `[10]`

### INV-VERIFY-017 — Test discovery MUST cover every test file

**Applies to:** every surface

**Normative:** The runner's discovery globs MUST match every test file in the
tree. A package-script invocation MUST be resolved through its executable
script chain to the actual test runner before its files are considered
collected; the name of an npm script is not execution evidence. A test the
runner never collects is indistinguishable from a passing one.

**Falsified by:** a test file outside the runner's globs; accepting
`npm run test:cov` after its package script is replaced with `true`; or treating
a Node wrapper as Jest evidence without proving that it spawns the installed
Jest binary.

**Why:** Test counts and green output cover only what the runner discovered. A
misnamed, relocated, or script-disconnected test file contributes no evidence
even though it remains visible in review and looks protected.

**Enforced by:** gate `[21]` for portal discovery and the package-script,
wrapper, and negative reachability proofs in
`scripts/check-spec-traceability.mjs` (gate `[41]`).

### INV-VERIFY-018 — Git hooks MUST be installed and non-bypassable

**Applies to:** .husky

**Normative:** The repository MUST bind Git to the tracked `.husky` hook path,
and every required hook MUST be tracked and executable in both the worktree and
index. Repository commands and approved command prefixes MUST NOT disable hooks
through `--no-verify`/`-n`, `HUSKY=0`, `core.hooksPath`, `--config-env`, or an
equivalent wrapper.

**Falsified by:** Git resolving hooks outside the tracked `.husky` directory; a
required hook missing, untracked, non-executable, or index/worktree-divergent;
or an allowed command or wrapper capable of disabling the hook path or bypassing
verification.

**Why:** A correct hook file is inert when Git is not configured to run it, and
a convenient bypass in an approved command turns a required local control into
an optional convention.

**Enforced by:** gate `[13]` and the dangerous-Bash semantic suite at gate
`[17]`.

### INV-VERIFY-019 — No ignore rule may hide files inside a source tree

**Applies to:** repo root

**Normative:** A `.gitignore` pattern MUST NOT match
paths inside a source tree. A bare pattern silently excludes real source from
review, from the gates that walk it, and from the deploy. Generated Dart inputs
MUST be ignored only at generator-bound paths, and the local mirror MUST run the
corresponding generators before analyzing or compiling their consumers.

**Falsified by:** `git check-ignore` matching an in-scope source path; a broad
pattern hiding a newly added source subtree; generated Dart ignored outside an
explicit generator-bound path; or a consumer running without current generation.

**Why:** Ignored source is absent from review, tree-walking gates, commits, and
deployment while the local working copy may still make the application appear
healthy. That creates a systematic false green rather than one missed file.

**Enforced by:** gates `[14]`, `[14a]`, `[14b]`, `[27]`, and `[40]`.

### INV-VERIFY-020 — Semantic regression suites MUST run

**Applies to:** migrations, safety rails, service worker, loop graph, Flutter CI,
and the masterpiece runner

**Normative:** The complete migration semantic-suite inventory, the
dangerous-bash safety rails, the offline service-worker policy suite, the
loop-graph orchestrator suite, the Flutter workflow trigger/failure-propagation
guards, and the deploy-smoke, security, schema-validation, and Semgrep mutation
guard suites MUST all run in the local mirror. Ratcheted test floors MUST be
raised when new proofs are added so that later deletion cannot silently reduce
the enforced contract.

**Falsified by:** removing, renaming, filtering, or failure-masking any declared
semantic suite without making the local mirror fail; or adding a proof while
leaving the owning floor low enough that its later deletion remains green.

**Why:** These checks protect behaviours that compilation and ordinary unit
tests do not observe. Several existed in the tree but were never invoked, so
their assertions provided no protection despite looking complete in review.

**Enforced by:** gates `[17]`, `[18]`, `[19]`, `[20]`, `[22]`, and `[48]`.

### INV-VERIFY-021 — The auth-bypass e2e spec MUST still assert

**Applies to:** e2e

**Normative:** The auth-bypass end-to-end spec MUST retain live assertions. An
authenticated session-expiry spec MUST invalidate a real authenticated session,
and the marketing anti-framing contract MUST require `DENY` or the exact CSP
`frame-ancestors 'none'` directive. A security spec softened to a smoke test or
an inert fabricated token still reports green while proving nothing about the
boundary it was written for.

**Falsified by:** deleting or neutralizing the live unauthorized assertion,
using a fabricated token that never establishes then expires a real session,
making form discovery or submission optional, or accepting a weaker
anti-framing value while the E2E suite remains green.

**Why:** The authentication probe once continued when no response existed, and
later browser assertions tolerated missing form controls. Both reported pass
without sending the request whose boundary they claimed to protect.

**Enforced by:** gates `[21]` and `[32]`.

### INV-VERIFY-022 — Every gate MUST cite the clause it enforces

**Applies to:** scripts/ci-local-gates.sh, this file

**Normative:** Every gate
MUST declare the clause it exists to protect, and every clause MUST resolve its
`Enforced by:` reference. A gate with no clause cannot be reviewed; a clause
with no gate is visible debt, and the count of `UNENFORCED` clauses MUST NOT
increase.

**Falsified by:** adding a gate number or workflow-only enforcement script that
no clause cites; deleting or renumbering a live clause; citing a nonexistent or
unwired check; downgrading a mechanically enforced clause; or adding a new
`UNENFORCED` clause that replenishes frozen debt.

**Why:** Before this bidirectional check, dozens of sensible gates accumulated
without a reviewable guarantee and prose invariants repeatedly failed despite
being documented. Traceability makes both quiet gate weakening and unenforced
specification growth visible.

**Enforced by:** `scripts/check-spec-traceability.mjs` (gate `[41]`)

### INV-VERIFY-023 — A test MUST NOT re-implement the behaviour it verifies

**Applies to:** every surface

**Normative:** A test double MUST NOT contain a
second implementation of the subject's logic. When the mock computes the answer,
the assertions describe the mock, and the real implementation can diverge from
it — or never be called at all — without a single test turning red. The
decidable contract has two rules, enforced on every surface:

1. **The subject is never the double.** Within one test file, a `jest.mock` /
   `vi.mock` / `doMock` factory that does not call `importActual` MUST NOT stub
   the module the file also imports as its subject: the default export of a
   default-imported first-party module, or `default:` of a namespace-imported
   one. Bare package specifiers, named collaborator imports, and
   `importActual`-spreading factories are ordinary dependency isolation.
2. **An invocation double never computes the answer.** A test double for a
   function-invocation transport — an `invoke` member, including one installed
   through `mockImplementation` — MUST NOT branch on the request payload it is
   answering: an `if`, ternary or `switch` whose condition reads a `body`,
   `payload`, `items`, `rows`, `records`, `ids`-style field of the double's own
   argument reproduces a decision the subject owns. Routing on the invoked
   function NAME, and a query-shaped fake that branches on the table or
   statement it is asked for, are transport behaviour and stay legitimate.

**Falsified by:** a suite whose `vi.mock`/`jest.mock` factory replaces the
module or page it imports as the subject; an `invoke` double that derives
`duplicates`, `valid` or `errors` from `options.body` and hands the result to
the assertions; a fixture asserting a field the real endpoint never returns
because the double invented it.

**Why:** R120 — the
bulk-import suite re-implemented `bulk-import-validate` inside its own `invoke`
mock and asserted a `duplicates` field the deployed function does not return.
Round 117 found the same shape in an RBAC suite.

**Enforced by:** `scripts/check-test-double-reimplementation.mjs` (gate `[90]`).
Rule 1 is gate `[33]`'s self-mock rule with the population its own note
assumed but did not scan — backend, `supabase/functions` and portal. Gate
`[33]`'s scanner recognises `vi.mock` only, so this check reuses its static
import parser and discovers both `jest.mock` and `vi.mock` factories; the
selftest pins each runner.
Rule 2 covers the R120 shape inside a transport double: a name-plus-branching
heuristic over every mock member was rejected as noise (825 UI stubs share an
export name with the module they stub), while `invoke` doubles that branch on
the payload are the exact specimen and number 28. Both rules are selftested and
each surface asserts its own test-file floor.

### INV-VERIFY-024 — A source-text assertion is not a behavioural proof

**Applies to:** every surface, and especially supabase/functions

**Normative:**
Where a subject is invokable, its regression test MUST invoke it and observe its
effects. A test that reads the subject's SOURCE and asserts on the text it
contains proves only that a line exists — it catches a DELETED guard and misses
a NEUTERED one, which is the likelier regression because it is what a careless
refactor produces. Where a handler is not invokable, the fix is to make it
invokable (export it, inject its boundaries), not to settle for text.

**Falsified by:** `Deno.readTextFile(new URL("./index.ts"` or `source.includes(`
standing as the ONLY assertion for a behaviour the subject can be made to
perform.

**Why:** R120 — the Airtel and MTN whole-unit money guards were fixed
correctly, but their handler-level proofs were text assertions over unexported
`serve(async (req) => …)` closures. Neutering the guard
(`if (wholeUnitRejection)` -> `if (false && wholeUnitRejection)`) left all 13
tests green; the guard was disabled and nothing noticed. The sweep that followed
found 132 source-reading test files in supabase/functions alone. **Note:**
disk-enumeration tests that assert a CLASS holds across every sibling ("no
provider initiator may contain `Math.round(amount)`") are legitimate and
valuable — they stop a newly added sibling shipping without the guard. This
clause forbids text as the ONLY proof, not text as an additional one.

**Enforced by:** `scripts/check-behavioural-proofs.mjs` and
`scripts/check-cross-surface-source-proofs.mjs` (gate `[44]`). Both ratchets
bind debt identities to their surface and exact source location, enforce
independent corpus floors, and mutation-prove the source-only trigger. Live
dependency-seamed pending-schema responses for the reminder handlers are
invoked by `supabase/functions/_shared/pending-schema-handler_test.ts`.

### INV-VERIFY-025 — A test double MUST preserve the consumed dependency contract

**Applies to:** every surface

**Normative:** A dependency test double MUST provide every member, value kind,
and callable contract the exercised subject branch consumes and MUST NOT invent
a member absent from the production dependency. It may omit members that branch
cannot observe, but an incomplete or over-permissive double MUST NOT throw an
unhandled exception, make an impossible production call appear valid, divert
execution away from the intended branch, or let an assertion pass without
exercising the subject's real dependency interaction.

**Falsified by:** a retry branch calling
`query.refetch()` while the mocked query result omits `refetch`; a mock
returning a value of a different kind from the real dependency so the subject
exits before the asserted interaction; or a mocked API barrel publishing a
method that its production module does not export.

**Why:** R122 — ParentHome's error-state
test clicked its real retry control, but the upcoming-events and unread-message
query doubles omitted `refetch`. The full portal run raised an unhandled
`refetchUpcoming is not a function` exception, so the suite was not a clean
verification even though its direct assertions passed.

**Enforced by:** the wired repository-wide PROCESS control in
`.claude/agents/verification-gatekeeper.md`.

**Regression evidence:**
`apps/portal/src/tests/pages/parent/parent-children-error-states.test.tsx`
clicks the real retry control and asserts each consumed refetch interaction;
`apps/portal/src/tests/components/owner/billing/TaxConfigurationCard.test.tsx`
preserves the native disabled-button contract; and
`apps/portal/src/tests/pages/admin/EventManagement.test.tsx` preserves the
one-argument `useUpcomingEvents(limit)` contract. The finance hook instance
imports the real barrel before overriding members in
`apps/portal/src/tests/hooks/usePayments.test.ts`, and broken production linkage
is independently fatal under INV-STRUCT-009. These instance proofs do not
pretend to be a class-wide scanner.

### INV-VERIFY-026 — A clean-sweep transition MUST be derived, frozen, and exclusive

**Applies to:** the masterpiece audit loop and its delegated repair lanes

**Normative:** A recovery round MUST be reduced from one durable receipt for
every declared lane and one disposition for every content-addressed candidate;
missing, duplicate, stale, unbound, or owner-action items MUST block completion.
Lane receipts MUST bind every tracked audit input except the exact mutable
loop-control outputs (`scripts/masterpiece/state.json`, its `.bak`, and
`scripts/masterpiece/audited_files.json`). Those paths MAY change only through
documented atomic loop/control transitions without invalidating in-flight source
evidence; authoritative state and ledger identities, digests, known-open state,
and transitions MUST be validated independently, and all tracked control outputs
MUST be committed before the final claim. Changing any other tracked file MUST
invalidate the lane reconciliation. A completed recovery reconciliation is
immutable historical evidence. Later repair commits MUST NOT rewrite or rebind it to bytes it never
verified. Instead, every subsequent audit-input change up to the frozen anchor
MUST be covered by a contiguous source-transition chain: each transition binds
its exact predecessor and successor commits/fingerprints, the complete
changed-path manifest, its finding/spec disposition inventory, passing central
verification, and non-vacuous power-mutation evidence. Qualification MUST
validate the recovery at its original commit and every transition through the
current anchor; it MUST reject a gap, fork, stale endpoint, or a transition that
merely copies historical logs. Requiring the current tree to remain
byte-identical to the recovery commit when a valid transition chain exists is
also non-conformant, because it makes any later legitimate fix impossible to
qualify. An audit ledger may be bootstrapped only from a complete reachable-file
partition whose individual task assignments contain at most 40 files and whose
digest-bound task artifacts each contain exactly zero findings. The bootstrap
MUST reject malformed task/result schemas, non-integral counters, an invalid
round, or dispatch aggregates that do not exactly describe the terminal task
matrix. Live validation and historical bootstrap replay MUST validate coverage
against the same exact assigned semantic review-unit IDs, including byte
ranges; historical replay MUST NOT regress to whole-file paths after segmented
artifacts have been admitted. Run-plan and dispatch matrix identity MUST preserve the same validated
contiguous manifest order (`c1` through `cN`); replay MUST NOT apply a second
lexical ordering that moves `c10` before `c2` and makes an unchanged valid
matrix disagree with itself. It MUST publish content-addressed bootstrap
provenance that remains
bound to the explicitly intended Git checkout and canonical ledger output. A
later replay MUST rederive the exact matrix from the bootstrap commit's tracked
angle manifest, not from mutable live-tree bytes or a self-consistent dispatch.
Production partition creation, partition-plan validation, dispatch validation,
and anchor freeze MUST receive the explicit intended repository root and accept
only `<root>/scripts/masterpiece/reachable_files.json` and
`<root>/scripts/masterpiece/angles/manifest.json`; even byte-identical external
or alternate-checkout copies MUST fail. They MUST reject before detector fan-out
unless canonical state is a regular file with identical mode, blob, and bytes in
`HEAD`, the index, and the working tree. Historical replay MUST verify the
checked-out canonical inventory, angle manifest, and every angle brief byte
against their commit-derived source bindings before parsing them, so local
clean/smudge filters cannot change the reconstructed contract. It MUST remove
only its exact detached worktree, MUST treat any inspection/removal failure as a
validation failure (including when `git worktree add` registered a target before
returning nonzero), and MUST NOT silently substitute a global prune. When replay
and cleanup both fail, the diagnostic MUST preserve both failures.
The caller-selected hostile self-review ref MUST resolve to the same commit as
the tracked manifest's declared `pinned_ref`; historical replay MUST derive that
choice from the tracked manifest. The writer's pre-commit output is not yet
replayable provenance. Its first bootstrap-shaped Git publication MUST be an
immediate child of the audited source commit that changes only the canonical
ledger. No later commit may touch that schema-v1 ledger, and the publication
blob, index blob, current `HEAD` blob, and working ledger MUST remain
byte-identical with the same regular-file mode/type. This first-publication
binding is the immutable authority for every otherwise external bootstrap
choice, including ignored generated-input digests.
The audited map MUST remain exactly the map derived from that zero dispatch,
including every path, digest, round, sweep owner, source fingerprint, and
dispatch digest. Bootstrap schema v1 defines no persistent coverage-advancement
receipt: under this schema the audited map is permanently the replay-derived
bootstrap map. Legacy finding-round learning MAY update detector-learning state
after exact bounded-dispatch validation, but MUST NOT add, replace, or remove
persistent audited entries; no alternate writer may synthesize or populate a
provenance-free or forged v2 ledger. Before publication, an observational status
command MAY render the exact empty legacy-migration marker as `0%` with explicit
`PREBOOTSTRAP_NO_EVIDENCE` provenance; that marker MUST NOT satisfy coverage,
learning, freeze, qualification, advancement, or final validation. If that
bootstrap changes the tracked ledger, the ledger MUST be committed and a fresh
clean-source partition MUST complete before anchor freeze; the pre-bootstrap
dispatch MUST NOT be reused after its HEAD binding becomes stale. Before a zero
can count, the loop MUST freeze a round-number-independent prompt and task
matrix (including bounded hostile self-review) plus every immutable audit-input
digest, then compare every repeat to that exact question and source; only the
separately validated atomic state/ledger outputs may differ. Central
verification MUST execute under an exclusive lock and bind its clean pre/post
source, dispatch, matrix, anchor, verification plan, logs, required non-empty
artifacts, and power mutations. Any unresolved `known_open` entry blocks
qualification. Advancing the round and publishing its next plan MUST be an
atomic state replacement; handwritten legacy qualification JSON MUST NOT advance
any counter or record a ledger CLOSE. Freeze, activation, qualification, advancement,
and final validation MUST each replay the canonical published ledger and require
its exact reachable set/digests and full audit-input fingerprint to match the
current canonical source. They MUST also prove the current commit differs from
the immutable bootstrap source only in the three declared mutable control
outputs, so a committed mode/type-only or content change to any other tracked
input cannot preserve apparent coverage. Anchor-mode runner preflight MUST make
the same root-bound committed-state, ledger, and current-coverage checks before
launching a detector.

**Supersession (INV-VERIFY-053):** the exact-repeat qualification, streak and
zero-anchor mechanics in this clause govern only historical receipts. They MUST
NOT advance any convergence claim. Convergence is governed by INV-VERIFY-053 and
INV-VERIFY-056.

**Versioned coverage generations (ledger schema v3):** A later authorized source
change MUST invalidate current qualification without deleting historical zero
or repeat proofs. Schema-v2/bootstrap-v1 ledger publication remains immutable
under the legacy rules above. A schema-v3 successor MAY name a new complete
zero-bootstrap generation only through the canonical renewal producer. It MUST
name its exact immediately preceding ledger publication commit and raw ledger
digest, increment generation exactly once, and preserve the complete first-parent
publication chain. Every generation MUST independently replay the actual
historical source, canonical bounded matrix, complete zero artifacts and all
existing bootstrap predicates; prior audited entries MUST NOT be copied as
current evidence. Each generation's publication MUST be an immediate child of
its own audited source and change only the canonical ledger. Gaps, forks,
reordered generations, missing prior evidence, mode/type substitution, forged
predecessors and unpublished afterimages MUST fail closed.

Before a replacement source enters fresh qualification, the canonical fresh
generation transition MUST preserve the exact prior committed state and its
anchor/repeat references by immutable commit and content digest, replay every
claimed prior qualification, reset only current qualification and the cycle and Tier A
state of affected modules, retain known-open findings and other state, and record the reason and
exact predecessor ledger. That transition MUST be published as an immediate
state-only child of its pinned prior state commit. A read-only deterministic
derivation MAY recognize the exact afterimage after a lost acknowledgement;
divergent bytes or modes remain reconciliation-required. The primary graph MUST
retain writer exclusion, source/control fences and actual publication ownership.
Neither invalidation nor renewal grants product approval or qualifies a zero.
Current coverage MUST match the latest fully replayed generation's source;
historical generations remain historical. After ledger publication, the fresh
clean-source dispatch required before anchor freeze MUST run on the resulting
HEAD. Qualified repeats MUST remain confined to one unchanged generation,
question and source.

Additional falsifiers: replacing a predecessor ledger digest while retaining a
self-consistent new zero proof; skipping a generation or state-only transition;
accepting a changed-mode source under old coverage; silently resetting qualified
repeats without replayable prior state; accepting an unpublished renewal; or
accepting arbitrary changed control bytes as lost-acknowledgement recovery.

**Falsified by:** setting `completed_lanes: 51`
from dispatch count while one lane has no receipt; accepting two decisions for
one candidate and none for another; bootstrapping a path-only audit list;
assigning 41 files to one bounded task; bootstrapping the digest ledger from a
complete task artifact that reports a finding, hides findings in a non-canonical
field, uses boolean/float counters, or contradicts its completed-task inventory;
replaying a segmented task artifact against whole-file paths instead of its
assigned review-unit IDs;
seeding the canonical ledger from another Git checkout; rehashing a fabricated
matrix that was not derived from the committed angle manifest; supplying an
external/subset reachable inventory; parsing smudge-transformed historical
manifest or brief bytes; accepting a replay whose exact worktree cleanup failed;
launching a bounded or anchor sweep with uncommitted canonical state; forging an
audited entry to the current digest after its source changed; rebinding the
hostile self-review to a later commit; accepting an unpublished or later
replacement ledger (or a staged/mode-changed copy of it) instead of its first
ledger-only Git publication; accepting a later non-control commit solely because
its bytes hash the same despite a mode/type change; letting `loop.py
learn` populate or mutate a missing, provenance-free, or bootstrap-derived
ledger from a calibrated nonzero or unbounded round; changing the common prompt or
matrix between R123 and R124; lexically re-sorting an already canonical
`c1`…`c10` task list during fingerprint replay; running gates after the detector releases exclusivity
without reacquiring the global lock; accepting a zero with an open owner action
or a stale artifact; incrementing the round before its qualification receipt
revalidates; rebinding an R122 receipt to a later tree; rejecting every later
repair solely because it changed the R122 tree; or accepting a roll-forward
transition with no exact predecessor, changed-path inventory, current
verification, or mutation proof.

**Why:** R122 dispatched 51 repair lanes for
469 candidates but retained only candidate inputs and aggregate prose—no
machine-reducible per-item results. The existing qualification receipt had no
supported writer, the runner released its lock before central verification, the
audit ledger was still a legacy path array, declared tasks exceeded the 40-file
budget, and repeat prompts embedded the changing round/streak. Those independent
gaps could manufacture both `51/51` and two apparent clean sweeps without
proving either. R123 then legitimately repaired 205 tracked files after the R122
recovery commit, but `validate_reconciliation(..., root)` required the final
tree's non-control fingerprint to equal R122 exactly. That made the historical
receipt stale by design and left only two dishonest escape hatches: rewrite old
evidence or stop fixing findings. A contiguous verified roll-forward preserves
both historical truth and forward progress.

**Enforced by:** the control plane's
zero-finding ledger-bootstrap guard, first-publication and historical-origin validators, and
contiguous-transition validator, with their mutation proofs in
`scripts/masterpiece/test_control_plane.py` (gate `[48]`),
`scripts/masterpiece/run-round.test.mjs`, and the fail-closed archived-workflow
reducer `scripts/masterpiece/recover-clause-workflow.mjs` with its
mutation-sensitive proof `scripts/masterpiece/recover-clause-workflow.test.mjs`
(gate `[48]`).

### INV-VERIFY-027 — A complete audit anchor MUST preserve every declared angle and recovered finding

**Applies to:** the masterpiece detector matrix, frozen anchor, and R122
recovery

**Normative:** A complete detector matrix MUST be expanded from the
exact tracked angle manifest. Every declared angle MUST retain its own non-empty
tracked brief and independently source-bound include scope, and each include
pattern MUST resolve to source before that angle is split into contiguous
runner-compatible tasks of at most 40 files. Explicitly reachable ignored
generated runtime inputs MUST be hashed into that source binding rather than
silently omitted. Blueprint review execution and current-source replay MUST
use that same complete denominator: unchanged admitted generated bytes MUST
validate, while changed or missing bytes MUST invalidate the review.
Executable and compiled source, including generated source,
MUST receive semantic ownership regardless of a filename-based generated,
credential or secret selector. A generator-freshness receipt alone does not
prove implementation conformance. Classification MUST distinguish source that
handles secrets from source containing detected secret material: the former
remains reviewable, while the latter blocks admission without disclosing its
payload or silently excluding executable code. Actual environment/key/data
files remain non-disclosed, including an environment filename disguised with a
source extension. Confidentiality detection is a fail-closed admission control,
not proof that a pattern scanner recognizes every possible secret.
Historical matrix replay MUST reconstruct non-Git runtime inputs from the exact
dispatch-pinned captured source segments, verify their complete ordered byte
coverage and source digests, and permit no override of Git-owned source. It
MUST NOT read current generated bytes or rerun a generator as historical proof.
An unowned reachable input MUST fail partition planning before detector fan-out,
not wait for ledger or anchor publication to expose the missing coverage.
The scheduler MUST launch every task in the hash-bound expanded run plan,
including all later shards of each declared lens. The number of original
angle declarations MUST NOT cap the number of executed review tasks.
Before the CODE-CONVERGED receipt is written, corpus maintenance MAY preview the proposed working
tree including Git-reported deletions and non-ignored additions without staging
the engineer's changes. This preview is not a qualifying source snapshot;
explicitly reachable deleted paths MUST still fail, and qualification MUST
continue to require a clean, committed, exactly bound corpus.
Intentional overlap between angles MUST be preserved. The
sweep union MUST cover the complete reachable inventory plus all tracked
database migrations, CI workflows, repository scripts, shared-contract packages,
and Flutter native release configuration; the pinned hostile self-review MUST
remain a separate, bounded task set. Any frozen anchor and the CODE-CONVERGED receipt MUST bind the
expanded matrix, including manifest, brief, resolved-scope, mandatory-surface,
and task bindings. The committed reachable-file manifest MUST be an exact,
canonically ordered match for a non-writing recomputation of the current
production import graph. A newly reachable path, a no-longer-reachable path, a
duplicate, or reordered entry MUST fail the gate until deterministic generation
publishes the exact current denominator.

A killed or prompt-only detector transcript MUST NOT count as coverage or a
completed task. Every terminal finding emitted before interruption MUST instead
be content-addressed and receive a durable disposition. For the R122 takeover,
the reducer MUST adjudicate all 66 findings recovered from the 21 terminal
outputs in the 70-output directory-fleet archive, in addition to the 469 lane
candidates; neither candidate set is evidence that the detection sweep itself
completed.

**Falsified by:** chunking `reachable_files.json` under one angle
brief while discarding the other declared briefs/scopes; omitting migrations,
workflows, scripts, packages, or native release files; accepting a 41-file task;
changing an angle brief or scope after freeze; adding a production import without
refreshing `reachable_files.json`; retaining an orphan or duplicate manifest path;
treating a prompt echo as a completed sweep; or reducing R122 after dropping one
recovered fleet finding.

**Why:** The first R122 partition implementation applied the c1 money brief to
reachable-file chunks and silently discarded c2–c9 semantics. Several mandatory
non-runtime release and enforcement surfaces were absent. Separately, the
interrupted directory fleet left 70 transcripts: 49 prompt-only/failed outputs
and 21 terminal outputs containing 66 candidate findings. The lane importer
covered the distinct 469-candidate lane set, so treating that set as exhaustive
would lose real detector output and could manufacture a clean recovery.

**Enforced by:** the live `scripts/masterpiece/reachability.py --check`, whose
denominator is the git source inventory (`git ls-files --cached --others
--exclude-standard`: every tracked file counts, git-ignored untracked files do
not, and an inventory failure aborts instead of widening the set), its
omission/extra/non-writing proofs in `scripts/masterpiece/test_reachability.py`,
`scripts/masterpiece/test_control_plane.py`, and
`scripts/masterpiece/run-round.test.mjs` (gate `[48]`).

### INV-VERIFY-028 — Detector fan-out MUST be resource-bounded

**Applies to:** the masterpiece detector runner

**Normative:** The runner MUST
impose a positive finite ceiling on concurrently active detector children before
it launches a complete bounded matrix. The ceiling MUST default to no more than
four and MUST reject an operator override above sixteen; every child must still
reach a recorded terminal status. A launch stagger is not a concurrency limit
because long-running children remain active when later children start.

**Falsified by:** launching the complete pending task list before waiting for
any child; accepting zero, a non-number, or an arbitrarily large concurrency
override; or losing a child result while advancing between bounded batches.

**Why:** R122's archived directory fleet launched seventy detector processes but
retained only twenty-one terminal outputs; forty-nine were prompt-only or
failed. Repeating unbounded fan-out on the expanded <=40-file anchor matrix can
exhaust memory, process, and service limits and manufacture another
INDETERMINATE run instead of measuring the source.

**Enforced by:** the
behavioral concurrency and invalid-limit cases in
`scripts/masterpiece/run-round.test.mjs` (gate `[48]`).

### INV-VERIFY-029 — Async tests MUST wait for a cause with a real deadline

**Applies to:** asynchronous tests on every surface

**Normative:** A test that
waits for observable asynchronous state MUST poll the causal condition until
either it is satisfied or a monotonic elapsed-time deadline expires. It MUST NOT
substitute a fixed number of scheduler turns for a timeout. Purposeful
unconditional event-queue drains are permitted when no causal condition is being
awaited.

**Falsified by:** `for (i < 20 && controller.isLoading)` around
`Future.delayed(Duration.zero)`; increasing the turn count after a full-suite
flake; or changing the delay duration while retaining an iteration bound.

**Why:** R122 — conversation queue hydration passed repeatedly in isolation but
failed after 2,881 tests in the integrated Flutter suite because its Drift and
Riverpod work had only twenty zero-duration scheduler turns to finish. The same
load-dependent wait appeared throughout the controller regression suite.

**Enforced by:** `scripts/check-flutter-async-test-waits.mjs` (gate `[50]`)

### INV-VERIFY-030 — Masterpiece verification MUST execute the canonical battery in policy order

**Applies to:** recovery transitions and exact-repeat qualification

**Normative:** A masterpiece verification plan MUST contain, in this exact
order, `docker info`, the canonical backend `run`, its immediately following
`check`, and the local CI mirror with both `CI=1` and `SEMGREP_REQUIRED=1`.
It MUST preserve the canonical backend JSON receipt and log as required,
non-empty artifacts. Caller-selected commands or a green-only subset MUST NOT
substitute for this battery. Every central and mutation log MUST begin with a
fresh execution-context digest, its exact role, and its exact argv; one evidence
path MUST NOT satisfy two declared executions.

**Falsified by:** omitting Docker viability, running `check` after another
command has overwritten its receipt, dropping semgrep enforcement, accepting a
plan containing only `/usr/bin/true`, or copying one passing log into another
receipt slot.

**Why:** A structurally non-empty verification plan proved nothing about the
repository's required battery, while unscoped logs could be copied between
rounds and roles.

**Enforced by:** the command-order, missing-artifact, copied-log, and
execution-context mutation cases in
`scripts/masterpiece/test_control_plane.py` (gate `[48]`).

### INV-VERIFY-031 — A historical source anomaly MUST be corrected explicitly and derivably

**Applies to:** immutable reconciliation evidence whose declared source
fingerprint disagrees with its exact Git commit

**Normative:** Historical evidence MUST NOT be rewritten, silently weakened, or
treated as current. A source-fingerprint anomaly may advance only through a
separate content-addressed correction receipt that binds the immutable
reconciliation, its declared commit/fingerprint, the manifest and fingerprint
derived from that exact commit, and one uniform declared source across every
lane receipt. Historical replay MUST still validate all candidate decisions,
evidence files, and changed-file bytes at that commit. A correction MUST be
rejected when the declared and derived identities already agree.

**Falsified by:** editing the R122 aggregate, substituting the current HEAD,
accepting a hand-entered replacement hash, correcting only some lanes, or
skipping changed-file digest validation because the aggregate fingerprint is
anomalous.

**Why:** The immutable R122 receipts uniformly name commit `aeca1ced…` and
fingerprint `5e556b…`, while that commit's exact non-control manifest derives
`413311…`. The anomaly is historical fact; it is neither permission to erase
the receipts nor evidence for an unverified tree.

**Enforced by:** the origin-correction and historical-worktree mutation cases
in `scripts/masterpiece/test_control_plane.py` (gate `[48]`).

### INV-VERIFY-032 — Takeover candidate disposition MUST be source-exact

**Applies to:** the R123/R124 repair transition inventory

**Normative:** The takeover candidate inventory MUST be deterministically
re-derived from every entry in the R123 candidate index and every terminal
candidate preserved by the R124 clause-workflow recovery. Source identifiers
that are unsafe as evidence filenames MUST be mapped to deterministic safe
identifiers without dropping their original identity. The transition MUST bind
that exact content-addressed inventory and carry exactly one terminal FIXED,
FIXED_NOT_LIVE, or REFUTED disposition for every candidate. FIXED_NOT_LIVE
MUST bind a repository repair and its still-required external owner action. A
caller-provided non-empty subset is not a complete inventory.

**Falsified by:** adjudicating 10 of 1,043 R123 candidates, omitting one
terminal R124 candidate, rejecting `c1:1` instead of safely mapping it, or
adding an unbound disposition after hashing the source files.

**Why:** A self-consistent subset can satisfy counts and hashes while silently
discarding the large historical backlog it claims to close.

**Enforced by:** the candidate omission, reordering, unsafe-ID, and stale-source
mutations in
`scripts/masterpiece/test_control_plane.py` (gate `[48]`).

### INV-VERIFY-033 — Zero evidence MUST remain durable through final convergence

**Applies to:** fresh anchor freeze, repeat qualification, advancement, and
final masterpiece status

**Normative:** Under INV-VERIFY-053, a zero-finding fresh sweep is a learning
checkpoint, not a countable repeat, and no zero-finding sweep starts an
exact-repeat streak. Where a frozen anchor or durable readiness receipt is still
produced, it MUST be derived from a complete, bounded `fresh_sweep` whose every
task result contains exactly zero findings. The runner MUST derive a separate
anchor-readiness receipt from its mode, bounded matrix, recovery state,
retired-angle state, clean and unmoved source, zero-writer attestation, and
complete task inventory. Freeze and durable validation MUST require
`qualification.eligible: false`, `anchor_eligible: true`,
`anchor_preconditions_met: true`, and empty `anchor_reasons`; a caller-written or
stale readiness claim MUST fail closed. Any retained anchor MUST preserve
content-addressed copies of its dispatch, common prompt, and every task artifact.
Each recorded receipt MUST preserve copies of its command logs and required
artifacts rather than hash mutable live paths. Before claiming any convergence,
the control plane MUST replay every earlier receipt, its contextual logs, copied
artifacts, zero task results, and reconciliation evidence, and bind each of them
to the commit it verified. The CODE-CONVERGED receipt (INV-VERIFY-053) is the only
convergence artifact. It MUST be derived from the ledger and a Tier A receipt for
one commit H, never from a count of zero receipts.

**Falsified by:** freezing an anchor with one finding, treating its fresh sweep
as a countable repeat, accepting forged anchor-readiness booleans, deleting the
fresh dispatch after freeze, overwriting the backend receipt during repeat two,
checking only that repeat one's `_qualification.json` hash still exists, or
printing `consecutive_zero_rounds: 2` without replaying both evidence roots.

**Why:** A digest of a mutable artifact is not durable evidence, and a state
counter cannot prove the evidence it summarizes still exists or still validates.

**Enforced by:** the anchor/qualification deletion, copied-log, stale-artifact,
and final-history mutations in
`scripts/masterpiece/test_control_plane.py` (gate `[48]`).

### INV-VERIFY-034 — Control transitions MUST preserve executable semantics and supported state

**Applies to:** atomic harness writes and masterpiece state lifecycle

**Normative:** Atomic byte replacement MUST preserve an existing target's Unix
mode, including executable bits, across mutation and restoration. Legacy or
unsupported next-round modes MUST be normalized only through the supported
atomic `prepare-fresh` transition. The runner MUST reject an unknown/legacy mode
and a `next_round_plan.status` of `COMPLETE` before launching any detector.
Anchor activation MUST consume its planned
fresh round (including an immediate successor) rather than rewind to the prior
state round, and advancement MUST consume only the exact READY repeat plan.

**Falsified by:** replacing an executable test target with mode `0600`, treating
a permission error as a successful red mutation, hand-editing
`clause_complete_sweep`, launching an unknown-mode or third `COMPLETE` sweep,
activating an R124 anchor as R123, or advancing a COMPLETE/replayed plan again.

**Why:** Temporary-file defaults can change what a mutation test executes, and
the legacy unsupported plan created a deadlock that the runner could neither
execute nor repair through a documented command.

**Enforced by:** the executable-mode and supported state-transition mutations in
`scripts/masterpiece/test_control_plane.py` and the before-fan-out cases in
`scripts/masterpiece/run-round.test.mjs` (gate `[48]`).

### INV-VERIFY-035 — Deployment smoke evidence MUST bind the exact deployed surface

**Applies to:** portal production and staging deployment workflows

**Normative:** A deployment workflow MUST pass the exact URL emitted by its own
deployment step into a blocking reusable smoke workflow. The target MUST be an
exact HTTPS `*.vercel.app` origin with no credentials, alternate port, path,
query, or fragment, and the smoke MUST identify the portal by both its root
shell and manifest. A notification failure MUST NOT suppress the smoke, and a
staging deployment MUST NOT claim the production alias.

**Falsified by:** probing a fixed alias or an attacker URL containing
`.vercel.app` only in its path; invoking an empty test selector; accepting a
backend or marketing response as the portal; or skipping smoke because an
unrelated notification job failed.

**Why:** A green deploy job says only that bytes were uploaded. Without an
exact output-bound target and surface identity, a later probe can certify an old
alias or a different BrightPath application.

**Enforced by:** `scripts/validate-vercel-deployment-url.py` and the workflow,
surface-identity, and malicious-URL proofs in
`scripts/test-deploy-smoke-workflows.py`.

### INV-VERIFY-036 — Performance budgets MUST remain blocking assertions

**Applies to:** the portal Lighthouse workflow

**Normative:** A completed Lighthouse collection MUST be followed by both the
declared resource-budget assertion and the declared category-threshold
assertion. Collection MUST produce at least one saved Lighthouse result using
the pinned CLI's `lhr-<timestamp>.json` contract before either assertion runs.
Failure to produce a result, start either assertion, parse valid configuration,
or obtain a zero assertion result MUST fail the workflow; an action's ignored
assertion exit status MUST NOT turn a missing audit or violated budget into
success.

**Falsified by:** removing either assertion command; accepting an absent or
empty `.lighthouseci` result set; returning zero after a child exits nonzero; or
changing the workflow so collection runs but the fail-closed assertion wrapper
does not.

**Why:** Performance and accessibility budgets are promises only when their
verdict reaches the required check. Collection artifacts alone do not enforce a
threshold.

**Enforced by:** `scripts/run-lighthouse-assertions.mjs` and the wiring,
non-empty collection, success, and child-failure proofs in
`scripts/lighthouse-ci.test.mjs`.

### INV-VERIFY-037 — A successful backend build MUST be a complete deployable artifact

**Applies to:** every production NestJS build entry point

**Normative:** A backend build that exits successfully MUST emit a non-empty
JavaScript module for every production TypeScript module and MUST resolve every
literal relative dependency in the emitted CommonJS graph. The verification
MUST scan a non-trivial source corpus and MUST run as part of the build itself;
the presence of an entry-point file alone is not sufficient evidence.

**Falsified by:** deleting one emitted dependency while retaining
`dist/main.js`; accepting a partial incremental or interrupted emission because
the compiler exited zero; breaking a relative require edge; shrinking the
source scan to zero; or invoking the artifact verifier only in a workflow that
other build consumers bypass.

**Why:** An OpenAPI export reached `node dist/main` after a successful Nest
build but failed because `dist/app.module.js` required an absent Prisma module.
Checking only `dist/main.js` certified the same unusable artifact.

**Enforced by:** the missing-output, broken-edge, corpus-floor, and build
entry-point proofs in `scripts/backend-build-artifact.test.mjs`, and gate `[6]`.
For PREFLIGHT G2.2, gate `[66]` additionally runs the removed-route,
duplicate-binding and orphan-row rejection proofs in
`scripts/backend-build-catalogue.test.mjs` and the exact-byte retained receipt
proof in `scripts/backend-build-receipt.test.mjs`.
The tested retention command retains production output under the worktree git
directory with commit, artifact inventory digest, catalogue digest
and counts, and refuses output whose catalogue digest is not that of the
`backend/operation-catalogue.json` committed at HEAD (stale build output).
Gate `[6]` MUST run `scripts/retain-backend-build-receipt.mjs --selftest`, then
`node scripts/retain-backend-build-receipt.mjs . --require-clean` only after a
successful production build. Strict acceptance MUST refuse staged, unstaged
or non-ignored untracked inputs before writing any retained receipt. The
receipt MUST bind HEAD, its tree, the index, tracked diff and input status to
the exact artifact inventory and catalogue bytes. Publication MUST stage the
copy privately, verify the copied inventory and catalogue bytes, recheck source
state after copying, and only then atomically publish the complete retained
directory. A failed copy or validation MUST leave no successful receipt.
Before accepting retained evidence, gate `[6]` MUST run
`node scripts/retain-backend-build-receipt.mjs . --check --require-clean`.
This read-only check MUST validate the retained bytes and their digests against
the receipt and the current HEAD, tree, index, tracked diff and input status;
an older HEAD MUST be rejected even when its tree and catalogue are unchanged.
The default engineering
mode MAY retain dirty inputs but MUST label them as dirty, never clean-commit
provenance. Dirty-input and stale-catalogue rejections MUST emit no success
receipt and MUST NOT overwrite any prior retained evidence. These behaviours
and failed-build/failed-retention propagation are exercised by
`scripts/backend-build-receipt.test.mjs` in gate `[6]` as well as gate `[66]`.
This engineering receipt confers no release approval and does not
override INV-AUTHZ-028.

### INV-VERIFY-038 — Ratchet maintenance MUST only tighten reviewed debt

**Applies to:** every gate or detector with a baseline-maintenance mode

**Normative:** A maintenance command MUST read and validate an existing
reviewed baseline before considering a write. It MUST reject a higher debt
counter, growth in any independent counter, a new or increased reviewed debt
identity, and an identity replacement even when another identity disappeared.
Only a strict component-wise or identity-subset improvement MAY replace a
baseline. Equality MUST be a byte-for-byte no-op. A missing or malformed
baseline MUST require a separately reviewed bootstrap and MUST NOT be silently
seeded by maintenance mode. A maintenance operation that updates paired scalar
and identity baselines, or any other multi-file baseline, MUST publish the
strict improvement as one rollback-safe transition. Publication MUST hold a
sorted exclusive lock for every baseline path and compare the live bytes to the
validated snapshot immediately before replacement, so a stale concurrent
maintenance process cannot widen a newer shrink. Failure of any later write
MUST restore an earlier file only when the failing process still owns the lock
and the file still carries the bytes that process published; rollback MUST NOT
overwrite a concurrent change. Proposal/bootstrap commands MUST remain
read-only. Every maintenance or proposal entry point, including helpers whose
write mode is not spelled `--update`, MUST be registered with either the common
fail-closed transition implementation or a blocking specialized hostile proof.

**Falsified by:** running a maintenance command on a newly introduced finding
and observing exit zero plus a widened baseline; letting one improved counter
pay for another counter's growth; replacing an old fingerprint with a new one
at the same total; creating a missing baseline; or changing a baseline's bytes
or modification time on an equal scan; leaving the first file of a paired
transition changed after the second write fails; or allowing a proposal command
to create or modify a reviewed baseline; letting two processes both validate
against debt 10 and allowing stale debt 8 to replace a newer debt-7 shrink; or
letting rollback clobber bytes published by another lock owner.

**Why:** R124 found the OpenAPI response-schema maintenance path writing the
current omission set before it loaded or compared the reviewed set. The same
write-first shape existed across multiple ratchets, allowing the command meant
to lock in progress to bless a regression.

**Enforced by:** gate `[57]`,
`scripts/check-ratchet-maintenance-policy.mjs`, the shared transition in
`scripts/shrink-only-ratchet.mjs`, its hostile proof in
`scripts/shrink-only-ratchet.test.mjs`, the equivalent locked/CAS Python
transition exercised by the Semgrep hostile regression, the read-only
bootstrap/proposal proof in `scripts/ratchet-bootstrap-proposals.test.mjs`, and
the specialized maintenance proofs in
`scripts/check-openapi-response-schemas.test.mjs`,
`scripts/portal-typecheck-baseline.test.mjs`, and
`scripts/tests/semgrep-gates-regression.sh`. The registry covers all 23 current
maintenance and proposal entry points and fails closed when a new entry point
has no executed proof.

### INV-VERIFY-039 — Quota detection MUST distinguish provider diagnostics from detector content

**Applies to:** the masterpiece detector runner

**Normative:** A detector run MUST be classified as provider-quota-blocked only
when its child log contains a recognized quota/rate-limit diagnostic emitted as
a CLI error line with an explicit `ERROR:` or `Error:` prefix. Quota-like words
inside detector JSON, quoted source evidence, ordinary prose, or lowercase
structured fields such as `error:` MUST NOT halt dispatch after the artifact has
been validated. The detector MUST retain the valid artifact and continue the
matrix in those cases.

**Falsified by:** a valid detector output containing
`error: "Too many requests..."` causing `BLOCKED_QUOTA`, or a source quotation
containing “Quota exceeded” causing the remaining matrix to be withheld.

**Why:** R124's edge-function detector emitted a legitimate source/evidence
line with a lowercase `error:` field and “Too many requests” text. The
case-insensitive signature misclassified that content as a provider outage,
stalled the sweep at c64, and left the remaining 317 tasks unmeasured.

**Enforced by:** the false-positive and true-diagnostic cases in
`scripts/masterpiece/run-round.test.mjs` (gate `[48]`).

### INV-VERIFY-040 — Calibration verifier commands preserve one prompt argument

**Applies to:** the calibration command emitted by `scripts/masterpiece/loop.py`

**Normative:** A generated ready-to-run verifier command MUST pass the verifier
brief and sampled findings to Codex as one positional prompt argument,
regardless of apostrophes, quotes, newlines, or other shell-significant text in
the brief or sample. The command builder MUST use a quoting or encoding
strategy covered by an executable regression test; shell interpolation that can
split or truncate the prompt is non-conforming.

**Falsified by:** the brief's `auditor's` text causing the generated command to
terminate its outer quoted argument and Codex receiving an unexpected or
truncated prompt during R124 calibration.

**Why:** Calibration could not be run from its emitted command without manual
repair, stalling the self-improving loop at the verification handoff.

**Enforced by:** `scripts/masterpiece/test_loop_learning.py` (gate `[48]`).

### INV-VERIFY-041 — Mutable audit-ledger writes MUST NOT invalidate source evidence

**Applies to:** the masterpiece runner, control plane, and learning ledger

**Normative:** Source-bound audit evidence MUST hash and compare the tracked
product and harness inputs that were assigned to the sweep, while excluding only
the exact mutable loop-control outputs (`scripts/masterpiece/state.json`, its
`.bak`, and `scripts/masterpiece/audited_files.json`). Calibration, learning,
and control transitions MAY rewrite those ledger paths without changing the
source fingerprint or effective cleanliness of an in-flight round. Any other
tracked or untracked path change MUST remain visible and make the run stale or
ineligible. Frozen assigned inputs MUST never be silently excluded unless they
are one of those exact ledger paths. Revalidating an in-flight dispatch after a
permitted state write MUST derive dispatch-time control facts from the exact
`state.json` blob in the content-addressed source commit, keep the index bound
to that blob, and separately prove that the live regular state file equals the
caller's retained input and differs only by the deterministic seed plus at most
one replayable, dispatch-bound calibration receipt and its derived remedies.
That receipt MUST bind and revalidate the exact sample and independent-verdict
bytes. On every handoff, the sample MUST be rebuilt from the retained,
validated dispatch findings and deterministic seed and compared in full;
matching a caller-updated sample digest alone is insufficient. A schema-v4
collector MUST consume the result objects retained and
validated by the control plane; it MUST NOT reopen task artifacts in an
unhashed post-validation read.

**Falsified by:** a calibration write to `state.json` making a complete dispatch
stale; accepting a changed round, harness setting, prior seed/history entry,
sample, verdict, or staged state blob as calibration bookkeeping; accepting a
sample with substituted findings and an updated digest without rebuilding it;
reopening a validated task result and consuming substituted bytes; or a source snapshot
that ignores an unrelated product edit because it shares a directory with the
ledger.

**Why:** Calibration necessarily records its sample and seed in the tracked
ledger. Treating that bookkeeping as audited product drift invalidated the
completed source-bound dispatch before calibration ingest, causing the loop to
stall at every handoff.

**Enforced by:** the end-to-end schema-v4 calibrate → ingest → learn,
state/product-tamper, retained-result, and mutable-ledger mutation proof in
`scripts/masterpiece/test_loop_learning.py`, the source snapshot and partition
matrix checks in `scripts/masterpiece/test_control_plane.py`, and the runner
source-binding tests in `scripts/masterpiece/run-round.test.mjs` (gate `[48]`).

### INV-VERIFY-042 — Calibration refutations MUST retain known cause classes

**Applies to:** the refutation diagnosis in `scripts/masterpiece/loop.py`

**Normative:** When an independent calibration explanation contains explicit
production-reachability, effective-guard, or applied-schema-enforcement
evidence, `diagnose_refutations` MUST classify it as the corresponding known
cause (`no-production-reachability`, `guarded-elsewhere`, or
`wrong-model-or-column`) rather than discarding the lesson as `other`. Phrase
matching MUST cover the evidence vocabulary used by the verifier and remain
covered by executable regression tests; genuinely novel explanations may still
remain `other` until a new cause is specified.

**Falsified by:** a refutation that says a component is “not routed”, a global
filter returns HTTP 409, or an applied unique index exists being recorded as
`other`, leaving the self-improving brief without the remedy that the evidence
supports.

**Why:** R124 calibration produced seven `other` refutations whose quoted
evidence directly identified existing reachability, guard, and schema causes.
Because the classifier missed those phrases, the loop appended no remedy and
would repeat the same false-positive bias on the next sweep.

**Enforced by:** the representative-cause regression in
`scripts/masterpiece/test_loop_learning.py` (gate `[48]`).

### INV-VERIFY-043 — Delegated prompts MUST be admissible before fan-out

**Applies to:** every masterpiece audit or transition dispatcher that generates
prompts for delegated child processes

**Normative:** Before creating an attempt/result namespace or launching any
child, a dispatcher MUST deterministically render and admit the complete prompt
for every pending task. Each rendered prompt MUST satisfy a positive fixed
character ceiling and UTF-8 byte ceiling that are strictly below the downstream
provider's accepted input limit. A bounded partition MUST preserve source
boundaries and exact order while satisfying both its semantic item-count limit
and the rendered-prompt limit; it MUST bind the limit, exact character/byte
counts, and prompt digest so validation can independently rederive them. Every
source candidate MUST occur exactly once. If even one candidate cannot fit, the
entire partition or dispatch MUST refuse before partial publication or fan-out.
Every required child result MUST also be locally decidable from that child's
bound payload. Mutually exclusive source states MUST have distinct result
values: an affirmative live defect MUST NOT share a disposition with an
apparently repaired item that still needs proof, an unresolved inspection, or a
spec gap. Those nonterminal states MUST remain explicit and fail closed at the
appropriate downstream boundary. Cross-task obligations derived from collected
results — such as complete fixed-path manifest union, allocation of those fixed
paths to proof groups, or result deduplication — MUST be derived after the
complete result set by a central, independently reviewable stage; independent
children MUST NOT be asked to coordinate an unstated result-derived global
partition. This does not prohibit the bounded source-candidate partition
required above before fan-out.
It MUST NOT truncate evidence, omit a candidate, hide an oversized workload
behind an unbounded file read, or treat an input-limit rejection as a completed
task.

Before executing even a version probe, a resuming dispatcher MUST admit the
complete caller-pinned results and attempts namespace, including when no
results exist. Every retained attempt MUST belong to a current slice and have
only producer-defined regular-file leaves. Published receipts MUST have a
valid closed schema, source/tool/dispatcher bindings and matching retained
input/output bytes. A successful receipt requires its exact matching published
result. Failed receipts and recognizable receipt-less interruption residue
MUST remain resumable as non-success evidence, without requiring failed streams
to parse as valid results or deleting them. Unknown leaves, malformed published
receipts, stale bindings and namespace substitutions MUST refuse before paid
fan-out. Admission MUST recheck the retained namespace after validation.

**Falsified by:** partitioning only by forty candidates when one rendered slice
is 5,878,127 characters and the provider accepts at most 1,048,576; discovering
an oversized later slice only after earlier children have started; retrying the
same inadmissible index; or replacing the embedded payload with a path while
leaving the delegated inspection workload unbounded. It is also falsified by
using one `CONFIRMED` value for both a live wrong outcome and missing mutation-
proof design, then refusing every `CONFIRMED` row downstream; or by asking each
independent slice to make its fixed-path union equal a multi-slice manifest that
the slice does not receive or own.

**Why:** The first exact-final-head R123/R124 discovery run passed its count and
concurrency preflights but one child was rejected before inspection because its
prompt was more than five times the provider limit. Five additional slices were
also deterministically too large. Count-only batching therefore left a formally
complete index that could never produce a complete result set, recreating the
same stalled-loop shape that the bounded dispatcher was meant to prevent.
The next reseal stayed under its transport limit but exposed the semantic form
of the same liveness defect: 1,252 of 1,339 nominal confirmations explicitly
cited missing proof or recipe work, all 55 result files were disposition-
homogeneous, and no child produced a fixed row. The prompt had collapsed live
source truth and proof readiness into one blocking value while assigning each
slice a 6,128-path global-union obligation. Byte-size admission alone is
therefore insufficient; the delegated decision must also be answerable and
globally composable.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires an exact rendered-envelope
inventory, pre-fan-out admission proof, and hostile boundary/omission mutations
for every new or repaired delegated dispatcher before its evidence may close a
round.

### INV-VERIFY-044 — Sealed evidence publication MUST be atomic no-clobber

**Applies to:** every immutable, new-only artifact promoted into a shared or
resumable namespace by an audit adjudication builder/dispatcher or by the
control-plane import, anchor, reconciliation, or qualification boundary. This
includes shared JSON, text, byte, and directory writers and slice, index,
proof-set, ledger, receipt, roll-forward, and result publication.

**Exact exclusion:** the three mutable control outputs
`scripts/masterpiece/state.json`, `scripts/masterpiece/state.json.bak`, and
`scripts/masterpiece/audited_files.json` retain the locked, validated atomic-
replacement contract in `INV-VERIFY-026` and `INV-VERIFY-041`. No other path is
excluded by analogy. Private staging/attempt artifacts and files created inside
a namespace whose ownership was already atomically claimed under the exact
workflow lock are not separate shared-path promotions; the namespace's commit
point remains subject to this clause.

**Normative:** A publisher MUST strictly validate an artifact while it is still
private, then publish it exactly once with a same-filesystem atomic no-replace
operation. This rule applies to the shared JSON, text, byte, and directory
primitives as well as every higher-level slice, index, proof-set, ledger,
receipt, roll-forward, and result publisher.
Publication MUST fail if the destination exists at the linearization point,
even when an earlier existence check observed it missing; the publisher MUST
preserve the competing bytes and MUST NOT report the artifact complete. Resume
MAY reuse only a destination that independently validates against its exact
source, schema, and workflow bindings. Every later validation, replay, or
resumable consumer MUST preserve the literal published root and leaf identities:
it MUST require real regular files/directories before whole-path resolution and
reject a symlink or special node at the wrapper, result, or relative evidence
component. A directory consumer MUST rederive the exact recursive names, entry
types, and regular-file bytes from the sealed artifact bindings and reject every
missing or additional entry, including an otherwise invisible empty directory.
A check followed by an overwriting rename is not atomic no-clobber, and identical
content is not permission to overwrite an existing evidence path. Collision
cleanup MUST remove only the publisher's private artifact; it MUST NOT delete or
mutate the competing destination. Path canonicalization MUST resolve the
destination parent without dereferencing the final component: a regular file,
directory, symlink, or dangling symlink at that component is an existing
competing destination and MUST be preserved. Private directory validation MUST
bind the exact recursive entry set, entry types, and regular-file bytes; empty or
nested directories MUST NOT be invisible to the tree manifest. Its expected tree
MUST be derived from the intended artifact bindings, not by snapshotting the
already-populated staging tree and declaring whatever was found to be expected.

**Falsified by:** checking `destination.exists()` and then calling
`os.replace(last_message, destination)`, or using that same sequence in shared
`write_new`, `write_text_new`, or `write_bytes_new` helpers; a concurrent writer
can create the destination between those operations and have its evidence
silently replaced while the publisher returns success. It is also falsified by
replacing an empty competing directory or deleting a non-empty competing
directory from a collision exception handler, or by calling `Path.resolve()` on
the final destination and writing through a dangling symlink to its absent
target. It is also falsified by hashing only regular files and therefore
publishing an injected empty directory that the expected tree never declared,
or by capturing the entire staged tree after an undeclared file/directory was
inserted and then comparing that self-snapshot to itself. Replay is falsified by
moving a valid evidence tree and replacing its published root with a symlink,
accepting a valid result through a symlink leaf, or reducing a directory to a
resolved-file set that ignores an extra empty directory. The exact control
exclusion is falsified when `prepare-fresh` accepts an arbitrary JSON path and
replaces it without proving that it is the intended checkout's canonical
`scripts/masterpiece/state.json`.

**Why:** The exact-final-head dispatcher promised that existing results were
never overwritten, but its publication path and all three shared evidence
writers used that check-then-replace sequence, while directory publishers could
replace an empty collision or delete a non-empty one during cleanup. Hostile
races therefore made evidence ownership and resume history ambiguous across
every artifact class.

**Enforced by:** `scripts/masterpiece/test_control_plane.py` (gate `[48]`) for
the repository control-plane boundaries; and `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires deterministic competing-
publisher races for shared JSON, text, and byte writers, delegated-result
promotion, and file, empty/non-empty directory, symlink, and dangling-symlink
collisions before accepting any versioned external or newly repaired evidence
publisher.

### INV-VERIFY-045 — Proof recipes MUST follow complete accounting and independent review

**Applies to:** every discovery-to-proof transition, proof-declaration builder,
proof-plan builder, resume path, and compatibility adapter

**Normative:** Discovery may report source facts and proposed dispositions, but
MUST NOT author an executable proof recipe. Proof recipe authoring may begin
only after one central stage has validated and exactly accounted for the
complete discovery result set, candidate inventory, and transition changed-path
manifest. Every recipe author identity MUST be disjoint from every author and
reviewer identity that produced or reviewed discovery for its covered
candidates. Before a proof plan becomes executable, a reviewer identity
disjoint from both sets MUST separately accept every exact proof group while
binding its complete membership, source facts, changed paths, test contract,
role recipes, and author-draft digest. The sealed declarations and every later
consumer MUST rederive those group digests and the central accounting. A legacy,
direct, resume, or compatibility entry point MUST delegate through this same
sequence and MUST NOT turn a discovery-authored recipe directly into an
executable plan.

**Falsified by:** asking a discovery child to supply runnable mutation commands;
publishing an author template before all discovery results and manifest paths
are centrally accounted; accepting a proof author or reviewer used in discovery;
reviewing an aggregate digest without one attestation for each exact group; or
letting an all-direct compatibility command build executable declarations from
recipes embedded in discovery.

**Why:** The R124 transition-protocol review found that repaired findings used a
post-accounting author/reviewer route while direct fixed findings could retain
discovery-authored recipes and enter the proof plan through a compatibility
builder. That bypass defeated the claimed identity separation and made review
strength depend on a discovery disposition.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires full-accounting order,
identity-set separation, exact per-group digest attestations, and hostile
compatibility-bypass proofs before accepting transition proof declarations.

### INV-VERIFY-046 — Proof execution MUST bind the process and the asserted test result

**Applies to:** every mutation-proof plan, runner, role receipt, and proof-set
consumer

**Normative:** A reviewed proof role MUST bind the exact executable file bytes
and file identity that the child process actually executes, plus the exact
loader-visible dependency and toolchain closure that command can consume. The
binding MUST include mutable or ignored framework/runtime inputs; this clause
does not require a fresh or hermetic installation. The role MUST also bind its
literal argv, working directory, runtime version, and one fixed allowlisted
environment. The executor MUST launch with that environment rather than merely
record or compare it while inheriting ambient variables. Executable or
loader-visible closure substitution after review or between admission and
process creation MUST refuse. Every supported test framework MUST emit a strict
machine-readable report that identifies exactly one selected, executed test and
whose file, full test identity, status, aggregate counts, and process exit
agree. A RED role MUST additionally contain a structured
assertion-class failure at the exact reviewed assertion file and line. Marker
text, a suite-level status, an unstructured stack substring, compilation,
collection, setup, timeout, infrastructure failure, or failure at another
assertion MUST NOT satisfy RED.

Reporter paths MUST resolve against the independently admitted execution root
and the framework's explicitly reviewed relative-path base. A matching suffix
under a different checkout does not identify the reviewed file. Reported cwd,
error messages, snippets and later caller frames MUST NOT establish authority
for a contradictory origin. Class evidence MUST use facts the pinned producer
actually emits; fabricated schema fields or assertion words inside an ordinary
runtime error are not conformance evidence. A producer that discards required
class/origin facts requires a stronger reviewed reporting contract, not relaxed
admission criteria.

Flutter proof execution MUST derive its package directory from the exact
reviewed test and a real in-repository pubspec, while retaining the repository
root as the source/evidence authority. The attestation MUST bind this separate
process cwd, the canonical package-relative command, full describe-qualified
test identity and package loader configuration. The selected native test must
match that complete identity. Native loading-test visibility is taken from its
paired testDone event, not a fabricated testStart field. RED requires the
producer's boolean isFailure=true and the exact assertion origin parsed from
the separate stackTrace after only explicitly supported framework prefixes;
error text or a later caller cannot supply that origin. Unsupported runtime
or stack shapes remain unqualified rather than being guessed into acceptance.

Flutter's package configuration MUST be selected from the process directory
upward using the first `.dart_tool/package_config.json`, without treating a
pubspec as a search boundary. Selection stops at the admitted repository root:
external ancestor fallback refuses. Bind the selected file, its sibling
`package_graph.json`, lower candidate absences and real directory identities.
Re-selection after capture and before execution MUST detect a nearer config.

Private Flutter execution MUST follow
`docs/architecture/specs/FLUTTER_PROOF_WORKSPACE_SPEC.md`. Configuration
projection alone is not an execution seal or proof qualification; source,
SDK, generated-state and final-consumer integration remain necessary.

The canonical proof process contract is exit `0` for GREEN and exit `1` for
assertion RED. Configurable framework failure exits MUST be fixed to `1` by the
reviewed command (including Jest's `--testFailureExitCode=1`). Negative signal
statuses, shell signal encodings, other nonzero codes and non-integer statuses
MUST refuse even when a report already contains a matching assertion failure.
Exit `1` alone is insufficient: the report must still prove a completed,
non-interrupted assertion result under all requirements above.

Vitest proof reporting and exact reviewed identity MUST follow
`docs/architecture/specs/VITEST_PROOF_REPORT_SPEC.md`. A native format that
discards unhandled errors, completion reason or structured assertion facts
MUST NOT substitute for that evidence. Reporter-only implementation does not
satisfy this clause until canonical argv, loader closure and strict consumers
are integrated and verified.

This is a finite integrity boundary, not a hermetic-build claim. The admitted
TCB includes the operating system/runtime and the absence of a coordinated
same-UID writer during the child's loader window. The closure MUST be
independently attested before review and recomputed immediately before process
creation and after child exit, so persistent pre-execution, post-review, or
post-execution substitution is still detected.

Loader closure MUST traverse every reachable symlink target within an explicit
admitted root set, retaining literal alias edges plus target identities and
bytes. A newly discovered external target is not implicitly admitted. Missing
targets, special nodes and symlink-resolution loops refuse; ordinary package
dependency cycles and shared targets are deduplicated without dropping edges.
Repository workspace targets remain covered, including ignored loader inputs.

The finite mutation-path catalogue MUST be derived from the full validated
plan's exact reviewed mechanism quotes, never from toolchain/receipt claims or
a caller-supplied source-tree exemption. Every catalogue file's bytes and stable
device/inode/type/mode/link-count/ownership remain bound. Only these exact
in-place mutation targets may omit volatile size/mtime/ctime from identity
comparison, allowing earlier groups' authorized mutation/restoration; size is
still measured during every byte capture. Every other dependency/source
identity and byte remains exact. Catalogue membership does not permit multiple
simultaneous changes: only the current group's mechanism may differ from its
committed bytes, and only by its reviewed unique old/new mutation and original
digest. Every inactive catalogue member retains its exact original bytes.
The complete role-specific closure MUST be checked after
mutation immediately before process creation and after process exit before
restoration. Restoration then requires the original bytes and retained inode;
checking only clean state before mutation and after restoration is insufficient.

**Falsified by:** hashing one runner and executing a replacement at the same
path; changing an ignored framework binary or loader-visible dependency after
review while the receipt still passes; storing a sanitized environment in the
receipt while `Popen` inherits the caller's environment; accepting free-form
PASS/FAIL markers from Jest, Deno, Flutter, or a custom runner; accepting a JSON
report with zero or two matching tests; or accepting RED from the right file at
the wrong assertion line.

**Why:** The R124 transition-protocol review found proof receipts that described
an exact runner and fixed environment without binding those values to the
spawned process, and framework paths whose marker parsing could accept a suite
or runtime failure instead of one exact assertion. Such receipts prove neither
the reviewed executable nor the claimed mutation sensitivity.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires executable/dependency-
closure swaps and ambient-environment mutations plus strict one-test structured
GREEN/RED report mutations for every supported proof runner before accepting
its receipts.

### INV-VERIFY-047 — A pinned evidence transform MUST consume one captured input

**Applies to:** every validator, normalizer, sealer, builder, adapter, and
publisher that accepts or records a SHA-256-bound evidence file

**Normative:** For each SHA-256-pinned file input, one no-follow capture MUST
establish the literal path, parent and file identity, regular-file metadata,
complete bytes, and digest. Caller-pin comparison, parsing, semantic validation,
derivation, source binding, and output construction MUST all consume those same
captured bytes and identity. A later pathname read MUST NOT supply any part of
the accepted value. If a transform deliberately recaptures at a later boundary,
it MUST require the same literal path identity and bytes and refuse any
replacement; a same-digest replacement is not the originally admitted file.
This rule applies transitively when a validator follows bindings to other
pinned evidence.

**Falsified by:** calling `sha_file(path)` and then `read_json(path)`; validating
a bound file and later deriving from a fresh path read; hashing one inode,
renaming a different valid JSON file into its name, and publishing output
derived from the replacement; or recording a source binding from bytes other
than those semantically validated.

**Why:** The R124 transition-protocol review found SHA-pinned reseal transforms
with separate validation and parsing reads. A pathname substitution between the
two could make the receipt attest file A while the derived evidence came from
file B, despite both individual operations appearing valid.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires same-digest and different-
digest path-replacement races at every SHA-pinned transform boundary and rejects
any validate-A/read-B provenance.

### INV-VERIFY-048 — Terminal evidence derivation MUST be caller-pinned and exact

**Applies to:** final-ledger builders, roll-forward-input builders, and every
terminal handoff derived from sealed evidence

**Normative:** Every authoritative file or directory consumed by a terminal
derivation MUST arrive with an independent caller-supplied content pin: a
SHA-256 for a file and an exact recursive name/type/byte digest for a directory.
The builder MUST reject a missing, malformed, stale, or internally self-derived
pin before output creation. It MUST capture inputs under INV-VERIFY-047, derive
the complete expected output solely from those captures, and run the strict
output schema and semantic validators against the exact derived value before
atomic publication. Validation MUST rederive lineage through the pinned slice
index, result set, proof set/plan, final-ledger set, reconciliation, correction,
and verification-plan inputs as applicable; an embedded self-consistent binding
is not independent evidence. A later roll-forward consumer MUST receive and
validate the same terminal handoff bindings rather than silently rehash its live
paths.

**Falsified by:** a final-ledger command with no caller digest for its slice
index or result-set tree; a roll-forward-input command that computes its own
final-ledger-set pin; replacing any input after command admission; publishing a
private ledger tree after only structural validation; or accepting a valid
verification plan from a different proof-plan lineage because its schema alone
passes.

**Why:** The R124 transition-protocol review found terminal ledger construction
accepting unpinned index/result paths and roll-forward construction self-binding
its final-ledger input. It also found that a structurally valid staged handoff
could reach publication without proving it was the exact transform of the
caller's immutable inputs.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires missing/stale pin,
input-substitution, wrong-lineage, and exact-transform mutations for final
ledgers and roll-forward inputs before accepting terminal evidence.

### INV-VERIFY-049 — Evidence-producing tool bundles MUST be externally pinned end to end

**Applies to:** every external or versioned audit-transition builder,
dispatcher, its reviewed support material, and every artifact it produces

**Normative:** Before the first transition command runs, an independently
reviewed bundle manifest MUST bind the exact regular-file identities and bytes
of `reseal_builder.py`, `dispatch_reinspection.py`, `README.md`, and the bundle's
`test_reseal_builder.py` test source. The manifest itself MUST arrive as an
explicit path plus independent caller-supplied SHA-256 on every CLI invocation.
Qualified evidence MUST invoke each bundle CLI through a bootstrap launcher
outside the bundle whose own authority is bound to the repository source
anchor. That launcher MUST capture and validate the caller-pinned manifest and
its exact member identities/bytes, then execute the selected CLI and its helper
only after their original paths have been rebound to those retained captures,
using the manifest-pinned runtime and controlled environment. The admitted TCB
excludes a coordinated same-UID writer during the interpreter's loader window;
immediate pre-launch and post-exit recapture MUST detect persistent
substitution. Direct execution of a mutable bundle member is non-qualifying;
the member's own validation remains required as defense in depth but cannot be
its own trust anchor.
Before reading audit inputs,
creating output state, or spawning a child, each CLI MUST capture and validate
that pinned manifest under INV-VERIFY-047 and validate its executing source and
helper against the manifest. Every discovery artifact, dispatch attempt/result/
outcome, review, declaration, plan, receipt, proof set, terminal result, ledger,
and roll-forward handoff MUST carry the same exact manifest binding, and every
downstream validator MUST preserve and revalidate it through the control-plane
reconciliation boundary.
Changing a bundle member requires a newly reviewed manifest and creates a new
tool-provenance lineage; a live self-derived digest is not a caller pin.

This is deliberately not a recursive self-integrity claim. The independently
held expected manifest digest and bootstrap comparison, plus the operating
system, filesystem, executable loader, and language runtime that perform the
initial open and execution, are the admitted trusted computing base. Evidence
MUST name that bootstrap/runtime context; code inside the bundle cannot by
itself prove that those foundations or its own checking instructions were not
subverted.

**Falsified by:** changing any of the four reviewed bundle files between stages
while later evidence retains the old provenance; invoking a CLI without the
manifest path and caller digest; invoking the bundle directly instead of
through the independently anchored launcher; letting a substituted CLI ignore
its self-check and mint accepted output; validating the builder but not its
dispatcher helper before work; omitting or changing the bundle binding in a
receipt, ledger, or handoff; letting control-plane reconciliation accept an
unbound handoff; or claiming that a digest calculated solely by the executing
bundle removes the bootstrap, OS, loader, or runtime trust assumption.

**Why:** The R124 transition-protocol review found that `TrustPins` bound the
legacy adapter but not the new reseal builder, dispatcher, documentation, or
hostile test source. Those files could therefore change between otherwise
content-addressed stages while every produced artifact presented unchanged tool
provenance.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` independently reviews and hashes the
bundle manifest and required members, mutation-tests every CLI and artifact
handoff, and records the admitted bootstrap/OS/runtime TCB before accepting any
evidence from that tool lineage.

### INV-VERIFY-050 — Spec-driven promotion MUST use the protected branch topology

**Applies to:** repository governance, every product or verification change,
and every release promotion

**Normative:** The canonical remote MUST retain `main` as the production branch
and `dev` as the integration branch. Every human change, including an urgent
production fix, MUST use a short-lived `feature/*` branch created from `dev` and
return through a pull request to `dev`; production promotion MUST use a `dev`
to `main` pull request, and no other head MAY target `main`. The retired
`fix/*`, `chore/*`, `release/*`, and `hotfix/*` prefixes, and every other
prefix, MUST be rejected on every base. Every main advance MUST then be
reconciled through a canonical `main` to `dev` pull request.
Automated dependency updates MAY use `dependabot/*` targeting `dev` only through
the authenticated route below. Every Dependabot ecosystem entry MUST target
`dev` and use a `monthly` interval. The four version-update entries MUST
retain the reviewed npm / GitHub Actions / Flutter pub / Dart SDK pub limits
of `1 / 0 / 1 / 0` respectively, with an aggregate open-PR cap of two, as
defined in `.github/dependabot.yml`.

Security and scanning workflows (`security.yml`, `security-scan.yml`,
`gitleaks.yml`, `nuclei-scan.yml`, `zap-scan.yml`, and `portal-coverage.yml`) MUST
trigger only on a push to `main` plus `workflow_dispatch`, with one disclosed,
closed exception: `gitleaks.yml` (job `Scan for secrets`) and `security-scan.yml`
(job `Secret & Credential Scanning`) produce contexts that ruleset 23949090
requires on every PR to `dev`, so until the owner edits that ruleset they MUST
also keep exactly `pull_request` (no filter) and `pull_request` with
`branches: [main, dev]` respectively. The exception is closed: it names those
two files and values only, and `scripts/test-verification-workflow-guards.py`
(`SCAN_PR_TRIGGER_EXCEPTIONS`) fails on a stale entry or any deviation. Both run
on the local self-hosted runner, so the 2026-09-29 Actions-minutes reason does
not apply to them. The privileged
`branch-protection-check.yml` is a governance drift verifier, not a scan: it MUST
keep its weekly `schedule` in addition to push to `main` and the default-branch
`branch_governance_verify` repository dispatch. Scan workflows MUST NOT have
`pull_request_target`, `schedule`, or non-`main` push triggers; every scan
workflow other than the two above MUST NOT have a `pull_request` trigger and
therefore none of its jobs MAY be a required status context, while the two
above MUST remain required contexts of the ruleset and of the verifier's
declared required-check sources. Every ordinary PR head MUST descend from its
current base SHA; `main` to `dev` reconciliation MAY be diverged but MUST contain
a current `main` commit absent from `dev`. There MUST NOT be a permanent branch
named `feature`.

The effective repository-plus-inherited inventory MUST contain exactly one
active branch ruleset: repository-owned `BrightPath protected branches`, with
`source_type: Repository`, source `MILTONADINA/BrightPath`, and
`current_user_can_bypass: never`. It MUST target exactly `refs/heads/main` and
`refs/heads/dev`, with no excluded refs or bypass actors. Additional active
branch rulesets and every active push ruleset, including inherited rulesets,
MUST be rejected; unrelated active tag rulesets MAY coexist. Classic branch
protection MUST be absent on both refs. The ruleset MUST require pull requests,
strict current status checks, resolved conversations, and rules
that block force pushes and deletion. The repository MUST be private, use
`main` as its default branch, and allow merge, squash, and rebase repository
merge modes. Short-lived work MUST use squash/rebase by convention; `dev` to
`main` promotion and `main` to `dev` reconciliation MUST use two-parent merge
commits preserving the exact authenticated PR base/head SHAs. Forking and private-fork workflow execution,
write-token forwarding, and secret forwarding MUST be disabled; fork PRs are
not a supported contribution route. A live governance verifier MUST use an
explicit Administration-readable credential whose identity has ruleset write
access, fail when that credential is absent or any required API read fails, and
reject a response that omits the bypass-actor field. It MUST verify repository
settings, private-fork Actions policy, the active state and canonical path of
every required workflow, and branch-graph reconciliation. That credential MUST
exist only as `BRANCH_GOVERNANCE_TOKEN` in a `branch-governance` environment
whose one custom deployment branch policy is exactly `main`; the same secret
MUST NOT exist at repository scope. The privileged verifier MUST have only
its weekly schedule, push-to-`main` and default-branch `branch_governance_verify` repository-dispatch
triggers, MUST NOT expose selectable-ref or pull-request execution, and MUST
match the reviewed normalized workflow digest. Every merged
canonical `dev` main advance MUST have exactly one subsequent
canonical `main` to `dev` reconciliation whose head contains the main-advance
merge result before another main advance may merge. For the newest advance this
MAY be an open PR bound to both current branch-head SHAs; every earlier advance
MUST have a merged reconciliation whose result remains reachable from current
`dev`. Every merged main advance and reconciliation MUST have exactly the
recorded PR base/head commits as its two Git parents. The recurrence contract
MUST admit at least two complete release/reconciliation cycles without
force-push, deletion, or bypass. Any approved maintenance transaction that
advances `main` MUST likewise be incorporated into `dev` or have exactly one
open reconciliation PR bound to both live branch heads.

Every ordinary required status context MUST be reachable on an unfiltered
`pull_request` event to both protected branches without a `types`, path, or
branch-exclusion filter, job/step conditional, dependency, failure mask,
matrix/strategy fan-out, or environment gate. The metadata-sensitive
`PR specification contract` is the sole exception to the event-type rule: it
MUST run default-root-bound on `pull_request_target` for exactly `opened`, `reopened`,
`synchronize`, and `edited`, mark the PR head status pending before validation,
and publish the final head status only after a live identity recheck. Its
automatic workflow job display name MUST be distinct from the required custom
status context, so an obsolete successful executor cannot satisfy the ruleset.
It MUST
execute only `github.workflow_sha`, the immutable current `main` commit that
supplied the privileged workflow; base and head bytes MUST remain inert API
data. Its normalized workflow MUST match one reviewed digest, every privileged
action MUST use an approved full 40-character commit SHA, and no extra
permission, step, write, head reference, `eval`, `Function`, dynamic import, or
API-loaded executable code MAY be accepted. Per-PR cancellation and a final
live PR/default-root/manifest re-read, including the exact PR `updated_at`, MUST
reject same-head edit and push interleavings. Every
ordinary workflow status MUST be source-bound to GitHub Actions App ID `15368`.
The required custom `PR specification contract` status MUST instead be source-bound
to the dedicated attestation App ID, distinct from `15368`, authenticated by the
default-root workflow. Static
GitHub Actions job display names MUST be globally unique so another job cannot
impersonate a required context. Reachability MUST be parsed from a real YAML
AST; quoted job IDs, comments, and flow mappings MUST NOT evade it. Required
job semantics MUST be exactly allowlisted (normalizing only an existing
external action's version) so `||`, `set +e`, pipeline, unpropagated-status, or
unreviewed `if !` masks cannot be introduced. The one sanctioned `||` is the
INV-VERIFY-007 capture `rc=0; out=$(cmd) || rc=$?` whose `$rc` is then
tested and fails the step; it is admitted only through the re-derived digest of each job
that carries it.
Those two jobs MUST reject job or step conditionals and `continue-on-error`
masks. Those two jobs MUST run on the declared runner variable, exactly
`${{ fromJSON(vars.BP_LINUX_RUNNER || '"ubuntu-latest"') }}`, which defaults to
GitHub-hosted `ubuntu-latest` when `BP_LINUX_RUNNER` is unset; a hard-coded
label or any other expression MUST be rejected. No secret-bearing or privileged
job may run on the shared self-hosted runner: a job that declares `environment:`,
lives in a `pull_request_target`, `workflow_run` or `issue_comment` workflow,
lives in a `deploy-*`, `backup-database`, `branch-protection-check` or
`pr-spec-contract` workflow, reads `needs.<id>.outputs` of a job whose
`outputs:` expose a secret, uses the `secrets` context other than `secrets.GITHUB_TOKEN` in any spelling
(`secrets.X`, `secrets['X']`, `toJSON(secrets)`, a bare `secrets`, a `secrets:`
block or `secrets: inherit`), or whose effective token requests any write
permission (including `id-token: write`) or `write-all` MUST declare `runs-on` as exactly
`ubuntu-latest` (GitHub-hosted `macos-latest` is also admitted); a reusable
workflow call that is privileged by any rule other than the workflow name makes
every job of the callee, transitively, privileged, and a remote callee is
rejected; the source check
rejects every other value, including `BP_LINUX_RUNNER` and matrix or expression
values. A job-level permission mapping replaces the workflow mapping, with
omitted scopes denied; an empty job mapping grants no token permissions.
Conversely, every non-privileged job that runs on `pull_request` MUST
declare `runs-on` as exactly the `BP_LINUX_RUNNER` expression above, so free
local runners serve it; only a job listed with its reason in
`HOSTED_EXEMPTIONS` in `scripts/privileged-runner-rule.mjs` (a job the
linux-arm64 runner container cannot run, or whose run there is unproven), a job guarded by
`github.event_name != 'pull_request'`, or a `macos-latest` job MAY stay
hosted, and a stale or now-privileged exemption MUST be rejected
(`localRunnerRoutingProblems`, applied by
`scripts/check-governance-bootstrap-source.mjs`); an exemption whose workflow
file has been deleted or renamed is stale too, and a `pull_request` job that
only calls a reusable workflow (`uses:`, no `runs-on`) is accepted only if every
job of the callee, transitively, is routed the same way. Full semantic allowlisting of every required job is still needed before final governance
admission.

The local runner supervisor `scripts/ops/local-actions-runner.sh` that serves
`BP_LINUX_RUNNER` MUST keep these invariants, proven by the
`Runner supervisor spec` job: the registration token MUST reach the runner
container only through its environment and MUST NOT appear in argv, logs or on
host disk; each job workdir MUST be removed after the job; a failing token mint
MUST back off (doubling, capped at 300 seconds) and leave no workdir behind;
`stop` MUST deregister stale offline `bp-local-*` runners; and the runner VM
MUST NOT expose any host share and MUST be refused when its mount table is
unreadable. Only PR runs MAY share a concurrency group on that runner; every
push, schedule or dispatch run MUST get its own group so none is dropped from
the pending slot, with one disclosed exception: `backend-deploy.yml` keeps a
per-ref group so deploys stay serialised per ref
(`scripts/workflow-concurrency-policy.test.mjs`, `EXCEPTIONS`).
Every `actions/setup-node` step in `.github/workflows/` MUST pin `node-version` to an
exact MAJOR.MINOR.PATCH, and moving the pin is a reviewed change; a floating major or
minor lets an unreviewed upstream release change required checks on every PR at once. This
covers `actions/setup-node` only: other setup toolchains (`actions/setup-java`,
`actions/setup-go`, the Flutter channel) are not yet gated and remain floating. There is
one disclosed exception: `accessibility.yml` runs a compatibility matrix on Node `20.x`
through `${{ matrix.node-version }}`
(`scripts/workflow-node-pin.test.mjs`, `ALLOWED`).
No tracked script, hook or embedded snippet may read standard input through an encoded
`readFileSync` (`readFileSync(0, 'utf8')`, `process.stdin.fd` or `/dev/stdin` with an
encoding argument); it MUST read a Buffer and decode afterwards. The encoded form takes
Node's native UTF-8 fast path, which corrupted the glibc heap on ~1 MiB pipe input on the
Linux runners (`free(): invalid next size`; 19/900 crashes against 0/660 for the Buffer
form on Node 24.21.0) and failed required checks at random
(`scripts/stdin-read-encoding.test.mjs`).

An ordinary PR head MUST NOT change any Actions workflow or the default-owned
governance/checker executables, because that would let the subject replace a
broader enforcement source. The sole `scripts/` exception is an ordinary v3 PR
whose canonical changed path is under `scripts/masterpiece/`; only graph
implementation bytes MAY change between RED and GREEN. Graph proof tests,
including `test_*.py`, MUST remain unchanged between those trees. The v3
validator MUST still bind every exact mutation byte, clause lifecycle path,
unchanged proof-test blob, command/input closure, and hosted RED/GREEN run.
For graph proof, the unchanged test MUST be one changed pre-RED
`scripts/masterpiece/test_*.py` with one exact in-file unittest ID marker.
The canonical Local gates job MUST select that case from the exact PR base/head
tree difference, execute it once at RED and GREEN, and emit one receipt binding
path, test ID, blob, base, head and failing/passing result. The v3 validator
MUST require those exact receipts in the authenticated RED/GREEN logs and bind
them to the manifest; a general graph suite is not a substitute.
This receipt does not sandbox arbitrary Python test code or replace independent
review of the immutable pre-RED proof test.
This path exception MUST NOT admit another `scripts/` path, Actions workflow,
Semgrep policy, or default-owned governance source, and MUST NOT itself claim
graph task, independent scope, completion, or publication approval.
Root-of-trust changes MUST instead use the
documented executable, issue-recorded governance maintenance transaction. Its
manifest MUST be content-addressed and bind a pinned authenticated actor, exact
GitHub-signed approved content commit and parent, attestation branch, branch CAS
snapshot, short expiry, changed paths, protected pre/post trees, canonical
ruleset, and active verifier. A second GitHub-signed attestation commit MUST be
the sole child of the content commit, change only the manifest, and be resolved
from that bound short-lived branch, so the committed manifest never requires a
circular self-commit hash. The bound open pinned-actor planning issue MUST exist
before the manifest so its number is not circular; after attestation, one new
unedited pinned-actor record comment on that issue MUST bind the exact
payload/blob/base/content/attestation identities. The tool MUST dry-run first,
recheck `main`, `dev`, and attestation-ref CAS before one non-forced ref update
to the attestation commit, restore the exact ruleset in `finally`, verify
post-state, and only then dispatch the live verifier through a default-branch
repository event. Wrong actor/signature, stale state, extra commit/file, expiry,
or restoration drift MUST fail closed.
At no point MAY that transaction execute proposed head material with the
`pull_request_target` token. The authenticated Dependabot action-reference path
below is the only ordinary-PR exception.

The canonical ruleset MUST contain exactly `pull_request`, `non_fast_forward`, `deletion`, and
`required_status_checks` rules with no undeclared rule or parameter. Pull
requests MUST allow exactly merge, squash, and rebase, dismiss stale approvals, require
resolved conversations, count contributor approvals, and disable code-owner
review, last-push approval, extra approval for unattributed changes,
review-dismissal actor restrictions, and required reviewers. Required status
checks MUST be strict, apply on ref creation, and contain only the declared
context and its expected integration identifier. A stale, filtered, unbound,
ambiguous, or solo-deadlocking context or rule MUST NOT be accepted.

Every human-authored change pull request MUST follow the allowed head/base
routes above inside the canonical repository. PR-body text MUST NOT authorize it. The fixed
head path `.github/brightpath-pr-contract.json` MUST contain one exact
`brightpath-conformance/v3` manifest with a substantive change summary and at
least one existing clause, or a clause added as complete inert head data. The
default-owned shared grammar MUST require exactly one ordered, substantive
`Applies to`, `Normative`, `Falsified by`, `Why`, and `Enforced by` field;
heading-only, duplicate, placeholder, or `UNENFORCED` clauses MUST fail.

The manifest MUST contain exactly one unique lifecycle entry for every declared
clause and no other entry. Each entry MUST bind the clause's exact `Falsified
by` observable as its acceptance criterion; a tracked architecture decision or
a substantive `N/A` reason with a canonical approver/comment reference; this PR
and authenticated changed-path boundary; the authenticated
source/proof/mutation/RED/GREEN evidence; a tracked production signal and
measurable threshold or governed `N/A`; and a tracked rollback, containment, or
forward-recovery control. Missing, duplicate, mismatched, placeholder, or
unapproved lifecycle links MUST fail closed. Every `N/A` approval comment MUST
be API-authenticated to a default-root governance approver, bind the exact
manifest Git blob, PR, clause, and link, remain unedited, and remain identical
at the final live-state recheck.

The developer MUST commit the completed spec/test state and capture RED, commit
only the implementation mutation and capture GREEN, then create one
attestation-only child commit whose tree differs from GREEN only at the
manifest. RED MUST descend from the current PR base and its pre-RED tree
difference MUST contain only the declared proof test and platform specification;
an implementation or other executable change hidden before RED MUST fail. The
manifest MUST bind the canonical repository name/ID, active
workflow ID/path/blob, exact job ID/name, step and command digest; the complete
unchanged tracked-tree closure derived from the recursive RED/GREEN Git trees,
with known workflow/script/config/baseline/lock/test inputs classified as
immutable except the exact `scripts/masterpiece/` graph implementation
mutation above; every mutation path/status and before/after Git
blob and byte SHA-256; and an aggregate mutation digest. Each run and check
suite MUST be uniquely associated through GitHub's API with the current PR
number, canonical base/head repositories and IDs, exact refs/base/head SHAs,
claimed workflow/check-suite/job IDs, GitHub Actions App ID/slug, completed
conclusion, and named-step result. RED MUST be a strict ancestor of GREEN and
must fail; GREEN must succeed. Their logs MUST contain exactly one respective
deterministic fingerprint binding clause set, immutable named-test blob, exact
acceptance-failure digest, mutation digest, exact command digest, and complete
closure digest, with no
contradictory fingerprint. The manifest and live trees MUST independently
recompute those values. An unrelated failure, wrong clause/input, changed test/command
closure, prose observation, claimed exit, placeholder/nonexistent command, or
shell mask MUST NOT count as evidence.

The `dev` to `main` promotion and `main` to `dev` reconciliation routes are
protected-branch transitions, not new implementation changes, and MUST NOT
require an impossible attestation commit directly on either protected head.
They MUST instead bind the exact live source-branch SHA, current base SHA,
canonical repository, allowed event, and pinned governance actor as both PR
author and event sender; all ordinary required checks MUST still run. The
change-level lifecycle evidence MUST remain attributable to the source
`feature/*` PR. A source-branch movement or actor/SHA mismatch MUST fail.

The only dependency-update machine route is an untouched Dependabot PR. It MUST be
authored by GitHub account `dependabot[bot]` ID `49699333`, use a canonical
`dependabot/*` head targeting `dev`, and descend from current `dev`. Every
commit MUST have exact Dependabot raw author metadata and the pinned REST
web-flow committer; GraphQL MUST report `signature.isValid` and
`wasSignedByGitHub` true, author ID `49699333`, and signer `web-flow` ID
`19864447`. Changed files MUST fit exactly one configured ecosystem allowlist.
A GitHub Actions update MAY change only an existing external step's same-action
`uses:` reference and version comments after structural YAML comparison; it
MUST NOT change triggers, permissions, jobs, steps, `run`, local actions, or
action identity. The immutable default-root validator invocation is its machine
command and MUST authenticate the active canonical workflow's latest completed
run for the exact PR/head, unique PR/repository association, GitHub Actions
check suite/App, and successful exact command-bearing job/step. All other
required CI remains mandatory. Actor, repository, route, ancestry, signature,
command, run association, or file-scope mismatch MUST fall back to the full
human manifest contract or fail; a branch name or generic bot type alone MUST
grant no exemption.

Because GitHub does not count an author's approval of their own pull request,
the ruleset MUST require zero GitHub approval reviews while fewer than two
write-capable human collaborators exist and exactly one approval once at least
two exist. Required CI and the independent masterpiece review remain mandatory
at either setting. The live verifier MUST fail closed when branch, collaborator,
or ruleset state cannot be read.

**Falsified by:** a missing `dev` remote branch; workflow triggers or release
instructions naming a nonexistent `develop`; a direct feature push to `main`;
an unprotected integration branch; a permanent catch-all `feature` branch; a
one-parent squash/rebase used for a permanent-branch transition; a second
release/reconciliation cycle that cannot pass without history rewrite; an
inherited second branch rule or active push rule; a ruleset bypass actor; an
approval count inconsistent with the live human collaborator count; a hidden
classic protection layer; an omitted bypass field; an undeclared rule or
pull-request parameter; a solo-only reviewer requirement; an inactive,
unbound, duplicated, filtered, conditional, masked, or fan-out required check;
a repository-scoped Administration token or a privileged verifier selectable
on a feature/pull-request ref;
a self-authorizing base/head checkout or mutable privileged action under
`pull_request_target`; an API read error
reported as green; an enabled but non-executable fork route; a feature-to-main
or arbitrary-to-dev pull request; an accepted `fix/*`, `chore/*`,
`release/*`, `hotfix/*`, or other non-`feature/*` human head; any non-`dev`
head accepted to `main`; a scan workflow triggered by a schedule or non-`main` push; a scan workflow
other than the two excepted above that has a pull request trigger or is required
as a PR status context; either excepted workflow whose `pull_request` trigger
differs from its listed value or has been removed while its context is still
required (a stale exception); a governance verifier that lost its weekly schedule; a Dependabot
ecosystem that is not monthly, allows more than two open PRs, or does not
target `dev`; an untracked main-advance reconciliation; a release
merged locally around required checks; a human impersonating a Dependabot branch;
or an implementation merged with a heading-only clause, body-only receipt,
unrelated/contradictory RED/GREEN claims, wrong PR/check-suite association,
changed command/input closure, unbound mutation bytes, or an unauthenticated
maintenance transaction, including a self-referential manifest that cannot be
committed before its claimed commit SHA exists.

**Why:** The R124 governance review found that GitHub exposed only `main`, while
CI and release documentation referred to a nonexistent `develop` branch and
the live protection verifier inspected only `main`. That topology could neither
perform the documented integration flow nor prove that pre-production changes
passed the same specification gates. Requiring linear history plus squash or
rebase on both permanent branches also made a second promotion/reconciliation
cycle impossible because the first promotion discarded shared commit identity.
On 2026-09-29 the owner narrowed the topology to `main`, `dev`, and short-lived
`feature/*` (plus bot `dependabot/*`): five human prefixes and a second route
into production multiplied the states the contract and verifier had to prove
without adding a capability `feature/*` → `dev` → `main` lacks. The owner also
moved every scan to pushes on `main` and slowed Dependabot to a monthly,
two-PR cadence so scheduled and per-PR scan runs stop consuming the limited
Actions budget while production-bound code is still scanned.

**Enforced by:** `scripts/workflow-concurrency-policy.test.mjs` (runner concurrency, workflow-guard-tests); `scripts/workflow-node-pin.test.mjs` (exact setup-node versions, workflow-guard-tests); `scripts/stdin-read-encoding.test.mjs` (Buffer-only stdin reads, workflow-guard-tests); `scripts/privileged-runner-rule.mjs` with `scripts/privileged-runner-rule.test.mjs` (runner placement and local-runner routing: run by `run_proof` in workflow-guard-tests and by gate `[65]` of `scripts/ci-local-gates.sh`); `scripts/check-governance-bootstrap-source.mjs` with `scripts/check-governance-bootstrap-source.test.mjs` (applies the rule to every workflow; the test runs in CI through `run_proof` in `.github/workflows/workflow-guard-tests.yml` and through `scripts/run-governance-bootstrap-proof.mjs` in `.github/workflows/gate-integrity.yml`, and locally only at gate `[65]`); `.github/workflows/branch-protection-check.yml` and the
executable missing-ref, bypass, source-binding, approval, API-failure,
exact-schema, effective-ruleset inventory, repository/fork/workflow policy,
ancestry/reconciliation, real-YAML reachability, display-name uniqueness, and
issue-upsert scenarios in
`scripts/test-verification-workflow-guards.py`; and the universal
`.github/workflows/pr-spec-contract.yml` check and behavioral contract in
`scripts/check-pr-spec-contract.mjs` with
`scripts/check-pr-spec-contract.test.mjs`; the shared clause grammar in
`scripts/spec-clause-grammar.mjs`; the sanitized REST contract fixture in
`scripts/fixtures/github-ruleset-response.json`; and the signed CAS maintenance
transaction hostile scenarios executed by
`scripts/test-verification-workflow-guards.py`, which also enforces the exact
scan-workflow trigger set and reviewed Dependabot cadence and limits with
hostile mutations.
The signed CAS transaction is implemented by `scripts/branch-governance-maintenance.mjs`.
The bootstrap additionally enforces the source contract through
`scripts/check-governance-bootstrap-source.mjs`, with hostile cases in
`scripts/check-governance-bootstrap-source.test.mjs`, and the two-cycle graph
behavior through `scripts/test-branch-graph-recurrence.py`, invoked by
`scripts/run-governance-bootstrap-proof.mjs` in the unfiltered
`.github/workflows/gate-integrity.yml` and directly by
`scripts/ci-local-gates.sh` at gate `[30]`. The runner-placement rule in
`scripts/privileged-runner-rule.mjs` is applied by
`scripts/check-governance-bootstrap-source.mjs` and proven by
`scripts/check-governance-bootstrap-source.test.mjs` and by
`scripts/privileged-runner-rule.test.mjs` (run by `run_proof` in
`.github/workflows/workflow-guard-tests.yml` and by `node_test_floor` at gate
`[65]` of `scripts/ci-local-gates.sh`), which proves the zero-job floor, the
callee `macos-latest` admission and the nesting-depth guard at its exact
boundary on both sides, the local-runner routing rule, its exemption list, that a
`pull_request` job calling a reusable workflow has the callee's jobs routed, and
the privileged side: the hosted runner list, the privileged workflow names, the
`workflow_run` and `issue_comment` triggers, secrets scanning (including the
`GITHUB_TOKEN` exemption, `secrets[`, a `secrets:` block and `if:` expressions),
OIDC and `write-all` permissions, `needs.<id>.outputs` leak propagation and an
unreadable callee; the runner supervisor
invariants in `scripts/ops/local-actions-runner.sh`, including the
`MIN_VM_RMDIR_ENTRIES=1` floor that makes `vm_rmdir` refuse a job directory the
VM cannot see, are proven by
`scripts/local-actions-runner.test.mjs` through the `Runner supervisor spec` job
in `.github/workflows/code-quality-gates.yml`. Live owner-controlled App, secret,
ruleset and branch transitions require separate observation; source checks
do not grant approval or establish production readiness.

### INV-VERIFY-051 — Semantic detector output MUST come from a sensitive, pinned execution

**Applies to:** every delegated masterpiece detector task, calibration run,
fresh anchor, repeat sweep, and qualification receipt

**Normative:** A detector result MUST be produced under one caller-pinned,
content-addressed executable/version/model/reasoning/configuration/sandbox and
closed-environment contract. The complete canonical task prompt and every
assigned source byte MUST be supplied on bound stdin in an isolated workspace;
automatic user or repository instructions and user configuration MUST be
disabled. The control plane MUST derive the whole task prompt, bind a stable
semantic digest that excludes only per-execution source/nonce bindings, and
reject inserted, deleted, or substituted instructions. Each execution MUST use
a fresh nonce, and an anchor or repeat MUST reject a copied process, result, or
nonce from any earlier run.

Before any production fan-out, the same contract MUST detect at least two
distinct blinded positive canaries for every frozen angle with 100% per-angle
and aggregate recall and at least 70% aggregate precision. Each canary MUST
contain a negative control and the exact fully rendered context envelope of the
largest production task for that angle. The contract MUST reserve calibration
headroom and deterministically refuse every task and canary whose complete
UTF-8 stdin exceeds its fixed character or byte ceiling before launching the
first child. The tracked canary plan, calibration evidence, task event stream,
stdin, argv, environment, executable pre/post identity, output schema and final
artifact MUST all be content-bound and replayed by anchor and qualification
validation.

Every structured detector-result message emitted in the real Codex JSON event
stream is durable evidence, including on a failed, killed, or interrupted
attempt. A successful final artifact MUST retain every earlier emitted finding;
otherwise that attempt is nonterminal. Any prior failed/interrupted attempt
permanently taints that round, so a later zero cannot qualify without a new
round and explicit adjudication of the retained evidence.

**Falsified by:** putting a fake `codex` earlier on `PATH`; relying on user
configuration or repository `AGENTS.md`; calibrating on two tiny fixtures while
production tasks contain hundreds of kilobytes; accepting a detector that
always returns schema-valid zero; changing an instruction between the frozen
question and task content; replaying a prior task result under a new round; or
emitting a finding before failure and then qualifying a retry that returns
zero.

**Why:** workflow audit showed that the former runner froze prompt and source
labels but not the detector binary or effective model configuration, treated
`examined` as self-attestation, and discarded semantic output from failed
attempts. A trivial executable could therefore manufacture two apparently
clean sweeps without inspecting source, while tiny canaries said nothing about
sensitivity under the real context load.

**Enforced by:** the all-zero, tiny-context, prompt-substitution, nonce-replay,
event-omission and failed-attempt behavioral tests in
`scripts/masterpiece/run-round.test.mjs` plus strict runtime, canary-plan,
dispatch, anchor, and qualification replay tests in
`scripts/masterpiece/test_control_plane.py` (gate `[48]`).

### INV-VERIFY-052 — Engineering progression MUST be phase-gated by objective evidence

**RETIRED** on 2026-11-29 by owner direction. The owner's words (2026-11-29
15:59 CST): "some months ago, there was some graph engineering set up we were
trying, ignore that.. itlls only cause coomplications, actually remove it from
this project, the only one we are working with is this one that the mission
board shows."

This clause governed the engineering-graph planner, its runtime and dashboard.
Those were removed from the repository, together with the `graph_runtime_contract`
recipe that gate `[41]` invoked. That recipe was a helper called inside gate
`[41]`, not a numbered gate of its own, so no gate number was freed and none was
renumbered. The clause has no normative content and no enforcement; its id is
never reused.

Work selection is now the CTO's roadmap (`roadmap.json`) and the mission board,
which live outside the repository. They are not a repository authority and do
not approve product requirements. The `BRIGHTPATH-GRAPH-PROOF/v1` receipt under
INV-VERIFY-050 is a separate contract and remains in force.

### INV-VERIFY-053 — Mutable learning MUST be separated from frozen convergence

**Applies to:** the masterpiece detection ledger, detection cycles, fix PRs, the
Tier A receipt, the CODE-CONVERGED receipt, and every code-convergence claim

**Normative:** Detector output is a proposal and never a verdict. A finding
enters the binding ledger only with a reproducing artifact on the reviewed
commit H: a failing test, a matching Semgrep rule under `.claude/semgrep/`, or a
deterministic script that exits non-zero. Without an artifact it remains a
HYPOTHESIS. Mutable learning MAY change any source, specification, detector
configuration, gate, threshold, tool, or document, but every such change creates
a new H, and ledger and Tier A state for the affected modules then invalidates
under INV-VERIFY-077 and MUST NOT be carried forward. The affected modules are the
module whose own files changed and every module that imports a changed file.

A module is CONVERGED at H only when all three conditions hold. (1) Tier A passes
on H in a fresh process, with a receipt bound to H and no row PENDING-GATE.
(2) The ledger satisfies the A10 integrity rules: zero open binding findings at
high or critical; zero open binding medium findings from full cycles that are not
enumerated residuals; up to three enumerated residual mediums, each with an owner
decision (the zero rule above does not apply to residual mediums); zero
unadjudicated critical-category
hypotheses; at most one redesign; and every CLOSED finding's regression test
present, unchanged since CLOSE, passing three times in fresh processes, and
revert-proven. (3) The cycle budget state is recorded: cycles run (at most M = 3
per module per release), K detector runs per cycle, detector-configuration
hashes, raw per-run counts, the union of findings, the Chapman residual, and
per-module recall. The Chapman residual is reported and never gated.

A detector run that finds nothing is not evidence that a module is clean, and no
count of such runs is a stopping condition. Convergence is never inferred from an
LLM verdict, from a green check on another commit, or from a count of repeats. K
and M move up only; the per-PR finding cap moves down only. A release is
CODE-CONVERGED when every module in its profile is CONVERGED at the same H; the
CODE-CONVERGED receipt is then the single frozen convergence artifact.
RELEASE-READY and PRODUCTION-COMPLETE add evidence and never reopen Tier A. The
honest claim is "no open binding findings under detectors with the recorded
per-module recall", never "no defects".

**Falsified by:** a HYPOTHESIS counted as a finding or as convergence evidence;
a binding finding with no artifact; a CLOSE without a hash-pinned, revert-proven
test; a changed reviewed input or module-own file that does not reset the affected
module; a
detector zero used as a stopping condition; exceeding the cycle or PR caps;
raising the per-PR cap; changing the module set or detector configuration inside
a release without a new receipt; or a CODE-CONVERGED receipt written while any
profile module is not CONVERGED at the same H.

**Why:** Four identical detector runs over one frozen module recalled 24–67% of
verified defects, so one zero is weak evidence, and a count of zeros can be
manufactured by a quieter configuration. Binding each finding to an artifact and
each closure to a revert-proven test makes convergence rest on evidence that a
sceptic can re-run.

**Enforced by:** `scripts/masterpiece/test_control_plane.py` (gate `[48]`,
to be redefined as the CODE-CONVERGED receipt) and
`scripts/check-masterpiece-lifecycle.mjs` (gate `[41]`). Gate `[66]` runs the ledger integrity derivation for INV-VERIFY-067, -069,
-073, -074 and -075, and runs `scripts/masterpiece/test_convergence_decision.py` which pins the condition (2) open-binding-medium rule. INV-VERIFY-066, -068, -071, -072, -076, -077 and -078
(and the PR-size and K-by-path part of -070, whose A5 part is gate `[94]`)
are PROCESS controls under `.claude/agents/verification-gatekeeper.md`; the Tier A
receipt is not yet a gate.

### INV-VERIFY-054 — Agent adapters MUST share one authority and decision boundary

**Applies to:** Codex, Claude Code, Cursor, their repository instructions,
plans, hooks, skills, subagents, and completion reports

**Normative:** `AGENTS.md`, `CLAUDE.md`, and the tracked Cursor rule MUST remain
thin adapters to one tool-neutral lifecycle contract and this normative
specification. No adapter, prompt, plan, or private memory MAY redefine scope,
completion, the convergence stopping condition (INV-VERIFY-053), or an
enforcement rule. An agent MAY
independently choose only a low-risk, internal, conventional, requirement-
consistent, transparently recorded, readily reversible implementation detail.
It MUST obtain the responsible engineer's decision before materially changing
product behaviour or scope, architecture or a public interface, user data or
retention, privacy, authentication or authorization, regulatory or contractual
obligations, significant cost or schedule, destructive migrations, backward
compatibility, production access, or an irreversible external action. Every
inapplicable phase, criterion, check, or control MUST be recorded `N/A` with a
specific reason and approver; every exception MUST carry scope, risk,
containment, owner, and expiry.

**Falsified by:** a Cursor-only finish rule; a Claude-only skip list; a Codex
plan that treats one clean sweep as completion; an agent guessing a retention
period or destructive migration; `N/A` with no reason; a permanent exception;
or an adapter that copies a stale private version of the lifecycle instead of
pointing at the canonical files.

**Why:** Tool-local prompts and resumed-session memory had accumulated
conflicting round counts, branches, scopes, and completion language. Switching
agents could therefore silently switch the engineering contract and restart
the same circular work under a new name.

**Enforced by:** adapter, permanent-question, decision-boundary, `N/A`, and
completion-state parity checks in `scripts/check-masterpiece-lifecycle.mjs`
with hostile cases in `scripts/check-masterpiece-lifecycle.test.mjs` (gate
`[41]`).

### INV-VERIFY-055 — Detector learning MUST NOT disclose the lifecycle answer

**Applies to:** masterpiece common prompts, semantic angle prompts, learned
failure classes, calibration remedies, historical findings, and repeat sweeps

**Normative:** A detector prompt MAY contain approved invariant clauses,
generalized failure classes, and refutation remedies learned from prior
evidence. It MUST NOT contain historical finding titles or dispositions as a
skip/exclusion list, caller-authored claims that tests or commits are green,
stale absolute checkout or branch identities, or the current round, mode,
streak, and prior outcome. Those lifecycle facts belong only in validated
receipts. The semantic question and admitted bytes MUST therefore remain
identical between anchor and repeat except for independently validated source
and execution bindings. A reintroduced defect MUST be detected and classified
again.

**Falsified by:** "already fixed—do not report" in an audit prompt; suppressing
a candidate because its title exists in history; telling a repeat detector that
only one zero remains; claiming an unexecuted suite is green; embedding a stale
host branch/path; or changing the semantic prompt when only round metadata
changes.

**Why:** The former prompt exposed fixed titles and lifecycle status to the
detector. That taught it the expected answer and could manufacture apparent
saturation by discouraging regression reports precisely when the stop test
needed an independent observation.

**Enforced by:** history, caller-claim, checkout, lifecycle-neutrality, and
stable-rendering cases in `scripts/masterpiece/test_loop_learning.py` (gate
`[48]`).

### INV-VERIFY-056 — Blueprint reconciliation MUST be complete before convergence freezes

**Applies to:** `BLUEPRINT.md`, its reconciliation ledger and machine manifest,
the CODE-CONVERGED receipt and its evidence, and
every `CODE-CONVERGED`, `RELEASE-READY`, or `PRODUCTION-COMPLETE` claim, except
the profile-qualified release claim of the single controlled, portal-only
first-school cohort, which owner direction D6 excludes (scope note below)

**Freeze redefined (INV-VERIFY-053):** The frozen convergence artifact is the
CODE-CONVERGED receipt, not a repeat anchor. Reconciliation completeness remains a
precondition of that receipt: no module MAY be CONVERGED and no CODE-CONVERGED
receipt MAY be written while any candidate, span, or review is nonterminal.

**Normative:** The exact `BLUEPRINT.md` bytes MUST be content-addressed and
partitioned deterministically at top-level chapter boundaries and, where a
chapter exceeds 48,000 bytes, at UTF-8-safe newline boundaries. The ordered
segments and the ordered spans inside each segment MUST reconstruct every byte
exactly once with no gap or overlap. Every span MUST be classified. Every
normative span MUST map to exactly one stable blueprint candidate, and every
candidate MUST map back only to its declared normative spans. Every classified
span MUST state a substantive classification rationale, and the independent
review MUST confirm the exact span digest, classification, candidate mapping,
and rationale. Treating substantive product text as `CONTEXT`, `EXAMPLE`, or a
dated sketch without that independently captured confirmation is incomplete.

Before a CODE-CONVERGED receipt may be written, every candidate MUST have a reviewed
terminal disposition. `CANDIDATE`, `CONFLICT`, an unclassified
span, a stale source/segment/span digest, an incomplete requirement-to-recovery
chain, or a missing/stale independent-review receipt MUST make the reconciliation
check false and MUST make the CODE-CONVERGED receipt fail closed; no boolean or omitted "anchor
scope" field may hide a nonterminal candidate. `SUPERSEDED` MUST identify its
content-addressed successor. `OUT_OF_SCOPE` and `N/A` MUST identify a specific
reason and a decision receipt whose signature has been verified against the
pinned authorized-owner key registry; a repository hash or claimed owner name
alone does not authenticate authority, and exclusions MUST remain convergence-
blocking until that verifier is available. `ACCEPTED` and `IMPLEMENTED` MUST
retain content-addressed targets for the stable requirement, acceptance
criteria, architecture decision, implementation boundary, independent
evidence, production signal, and recovery links; each declared identifier MUST
exist in the exact target bytes. Every content-addressed auxiliary file relied
on by validation—including the human ledger, trace targets, successor and owner
receipts, independent-review evidence, and the raw review capture—MUST be
retained with the CODE-CONVERGED receipt and supplied to self-contained replay. A digest
without its exact retained bytes is not replay evidence.
Each terminal disposition MUST state the authoritative user or operational
outcome and cite its requirement and measurable acceptance criterion (or the
approved exclusion criterion for `OUT_OF_SCOPE`/`N/A`). The independent semantic
review MUST run as a content-addressed, bounded fresh-process matrix over the
exact manifest subject. Every Blueprint span, candidate, and candidate trace
target MUST be assigned to the matrix without omission; every semantic unit
MUST carry the exact assigned bytes (or an exact, deterministically bounded
trace excerpt around every declared identifier) and its source digest. No unit
may exceed the admitted model/runner input boundary, and a model's ability to
browse a large file is not evidence that it actually reviewed every byte. Each
shard MUST bind its tool/executable identity, process nonce, canonical input,
structured result, raw event capture, and monotonic attempt records, and its
reviewer identity MUST differ from the manifest preparer. A separate captured
synthesis process MUST receive only the complete, validated shard-result
inventory and MUST challenge cross-span and cross-candidate contradictions; it
cannot repair, omit, or silently reinterpret a shard objection. The trusted
control plane—not a repository assertion or a caller-supplied set of trusted
digests—MUST reconstruct the matrix, validate all process receipts, and derive
the final approval mechanically.

The matrix MUST challenge conflicting authorities, hidden assumptions, stale
claims, falsifiability and traceability, adverse/degraded/recovery paths,
architecture and delivery-plan completeness, and the temptation to treat the
current implementation as intended behaviour. Its reviewer calibration MUST
reject at least a substantive requirement laundered as context and a terminal
candidate with a contradictory or incomplete trace, while accepting a clean
negative control through the same path. Any objection, unresolved limitation,
missing unit, failed calibration, partial/failed process, invalid synthesis, or
source movement MUST block the anchor. The machine gate proves byte coverage,
content identity, required evidence shape, independently replayed review
provenance, and reviewer/preparer separation; it MUST NOT claim that syntax or
model attestation alone proves product truth.

The canonical human ledger and machine manifest MUST bind each other's status:
the manifest records the exact ledger digest and the ledger carries exactly one
machine-readable `INCOMPLETE` or `COMPLETE` marker. Their statuses MUST agree,
and the ledger binding MUST be part of the reviewed manifest subject and frozen
source evidence.

The mutable learning phase MAY retain an explicitly `INCOMPLETE` manifest so
that reconciliation can proceed honestly; structural validation MUST still
enforce current source identity, deterministic reconstruction, and schema
integrity. Such a manifest is never anchor-eligible. The exact complete manifest
and independent-review evidence MUST be copied into CODE-CONVERGED receipt evidence and
revalidated for every repeat. Byte coverage by a general detector is not a
substitute for requirement extraction and reviewed disposition.

Scope under recorded owner direction D6 of 2026-10-07 (recorded in
`docs/product/DELIVERY_PLAN.md`): D6 narrows this clause, and the Applies-to
line above records the exclusion. The complete reconciliation and
global semantic review required here MUST gate code convergence, general
availability and every release beyond the single controlled, portal-only
first-school cohort. This clause does not gate that cohort's release claim,
which `BP-DONE-AC-001` and the D6 record govern instead: an independently
reviewed, owner-approved semantic disposition of every requirement row its
profile enables, with every `PENDING` applicability cell in that subset
settled (whether the subset includes the control prerequisites those rows
depend on is open: `OWNER-DOC-001` question 4). This scope note MUST NOT relax
CODE-CONVERGED receipt
validation or any falsifier of this clause; it creates no release state and
approves no profile.

**Falsified by:** freezing while the human ledger says reconciliation is
incomplete; accepting a stale blueprint hash; assigning the blueprint to an
unrelated catch-all audit lens and treating `findings: []` as disposition proof;
omitting bytes between adjacent segments or spans; labeling all bytes context
without reviewed rationales; allowing any `CANDIDATE` or `CONFLICT`; accepting
an arbitrary string or missing file as a traceability link; accepting a self-
authored, unbounded, partial, uncaptured, uncalibrated, untrusted, or limitation-
bearing review receipt; accepting a matrix with a missing or duplicate unit or
a synthesis that suppresses a shard objection; accepting an exclusion decision
without pinned-key signature verification; letting the
human ledger say `INCOMPLETE` while the manifest says `COMPLETE`; or replaying
an anchor that does not retain the exact reconciliation evidence and referenced
file bytes it relied on.

**Why:** The R124 governance audit found that corpus partitioning genuinely
covered the blueprint's bytes, but no deterministic control checked the
blueprint's openly incomplete ledger. Anchor readiness considered only mode,
cleanliness, writers, tree movement, and task termination, while zero meant only
that detector artifacts returned empty finding arrays. The loop could therefore
converge perfectly to an incomplete specification.

**Enforced by:** `scripts/masterpiece/blueprint_reconciliation.py` and hostile
mutation coverage in `scripts/masterpiece/test_blueprint_reconciliation.py`
(gate `[41]`), plus anchor-readiness, freeze, durable-anchor-evidence, and repeat
validation in `scripts/masterpiece/control_plane.py` with integration coverage
in `scripts/masterpiece/test_control_plane.py` (gate `[48]`).

### INV-VERIFY-057 — Repository test execution MUST be locked and least-privilege

**Applies to:** executable verification recipes, local/CI Edge Function test
entry points, dependency resolution, test environment and test target selection

**Normative:** Repository tests are executable repository code and MUST NOT be
given ambient application secrets or unrestricted host filesystem, network,
write, subprocess, FFI or system access merely to make a suite pass. Every
canonical Edge Function test path MUST use `scripts/test-edge-functions.sh`.
That runner MUST pin the exact Deno version, verify the frozen root `deno.lock`,
start with an empty environment, expose only the named test variables
(exactly `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`RESEND_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `CRON_SECRET`,
`BACKEND_URL`, `ENCRYPTION_KEY`, `SENDGRID_API_KEY`, `WHATSAPP_ACCESS_TOKEN`,
`WHATSAPP_PHONE_NUMBER_ID`, `SUPABASE_PUBLISHABLE_KEY`, `MPESA_CONSUMER_KEY`,
`MPESA_CONSUMER_SECRET`, `MPESA_ENVIRONMENT`, `AFRICASTALKING_API_KEY`,
`AFRICASTALKING_USERNAME`, `INFOBIP_API_KEY`, `INFOBIP_BASE_URL`, `TMPDIR`
and `ENVIRONMENT`, pinned by
`scripts/test-edge-functions.test.mjs`; adding a name requires amending this
clause) and
read-only repository roots proven necessary, deny permission prompts, accept
only real paths beneath `supabase/functions`, and grant no runtime network,
subprocess, FFI or system permission. Test writes MAY target only the runner's
fresh, privately owned temporary test directory, removed on exit; repository,
ambient temporary-directory and other host writes remain prohibited. Every CI
installer executing this runner MUST select the same exact `.deno-version`,
not a moving major/minor range. Remote module resolution is
admitted only through lockfile integrity. A recorded type-resolution defect may
justify `--no-check` temporarily; it cannot justify `--no-lock`, `--allow-all`
or access unrelated to the test.

The seven names `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
`SUPABASE_PUBLISHABLE_KEY`, `AFRICASTALKING_API_KEY`, `AFRICASTALKING_USERNAME`,
`INFOBIP_API_KEY` and `INFOBIP_BASE_URL` are admitted only because the code
named here reads each of them with `Deno.env.get`: `test-whatsapp-connection`
reads the two `WHATSAPP_*` names, `test-sms-connection` reads the two
`AFRICASTALKING_*` and the two `INFOBIP_*` names, and `verifyUser`
(`_shared/test-connection-auth.ts`) reads `SUPABASE_PUBLISHABLE_KEY`
(INV-SEC-039 to INV-SEC-044). A read of an ungranted name throws
a permission error rather than returning undefined. The grant is of the name
alone: the runner's environment starts empty, no real value reaches a test, and
the specs set and delete stub values in-process. A name no tested code path
reads MUST NOT be added.

An exact single-test proof may use the same runner's fixed
`--junit-exact <literal-test-name> <test-file>` interface. The runner MUST escape
the name as one anchored literal selector, require one regular in-scope file,
and retain the same frozen lock, empty application environment and permission
envelope. Caller-selected reporters, regexes, configuration or permission flags
are not admitted. A successful runner exit alone is not a single-test proof:
the proof consumer MUST reject zero/multiple results, wrong test/file/assertion,
infrastructure errors and incoherent machine-report counts under INV-VERIFY-049.
The wrapper fixes `NO_COLOR=1`. For a RED Deno JUnit proof only, the consumer may
admit the exact diagnostic `error: Test failed` followed by one newline, provided
the exit status is exactly 1 and the full JUnit report independently proves the
one reviewed assertion failure. It MUST retain those stderr bytes in evidence;
no stripping, substring matching, extra diagnostics or GREEN stderr is allowed.

**Falsified by:** a canonical `deno test --allow-all` or `--no-lock` recipe;
test code reading a developer/CI secret from the ambient environment; accepting
a flag, traversal or symlink that escapes `supabase/functions`; a mutable Deno
major/minor selector; lockfile mutation during verification; or a suite that
requires network/run/FFI/system permission or writes outside the owned test
directory without a new reviewed clause
and isolated evidence boundary.

**Why:** The former canonical command combined `--allow-all` with `--no-lock`.
Any test byte could therefore read and exfiltrate host secrets, alter the
workspace, spawn processes and resolve dependency drift while still producing
the evidence on which a clean sweep depended.

**Enforced by:** `scripts/test-edge-functions.sh`, hostile wrapper coverage in
`scripts/test-edge-functions.test.mjs`, and its exclusive use by Edge Function
steps in `scripts/ci-local-gates.sh` and
`.github/workflows/code-quality-gates.yml` (gate `[12]`).

### INV-VERIFY-058 — Audit reachability MUST distinguish impact from activation

**Applies to:** detector findings, candidate dispositions, and zero-sweep claims

**Normative:** Every finding MUST record both `current_impact_reachability`
and `activation_reachability` with evidence. The first identifies execution
under the active profile or the boundary containing it; the second identifies
execution when a claimed or intended profile admits the shipped implementation.
A release guard, disabled profile, kill switch, or global deny MAY contain
current impact but MUST NOT serve as proof that the implementation behind it
conforms. Dormant admitted code remains subject to review until independently
verified, removed from the shipped artifact, or explicitly excluded by an
authorized scope decision. A zero sweep MUST review both axes for the full
assignment. Missing evidence makes coverage incomplete rather than clean.

**Falsified by:** accepting a finding that omits either reachability field;
or dismissing a demonstrated defect solely because a temporary release guard
currently prevents users from reaching it.

**Why:** A fully disabled application can contain defects while providing no
evidence that its intended user journeys work. Counting that containment as
conformance would allow clean sweeps to certify defective dormant code.

**Enforced by:** required nonempty finding fields in the detector schema and
artifact validator in `scripts/masterpiece/control_plane.py`, missing-field
rejection in `scripts/masterpiece/run-round.test.mjs`, and the shared
two-axis review instructions tested in `scripts/masterpiece/test_loop_learning.py`
(gate `[48]`).

**Limits:** These checks enforce recording and review instructions; the
truth of the reachability evidence requires semantic review under
`docs/architecture/MASTERPIECE_WORKFLOW.md`.

### INV-VERIFY-066 — A finding MUST bind only through a reproducing artifact

**Applies to:** the masterpiece detection ledger, detector output, and fix PRs

**Normative:** A detector proposal becomes a binding finding only when a
reproducing artifact exists on the reviewed commit H: a failing test, a Semgrep
rule match under `.claude/semgrep/`, or a deterministic script that exits
non-zero. The ledger entry MUST record the artifact path and hash. A proposal
without an artifact is a HYPOTHESIS with no binding severity. Detector agreement,
model confidence, or a reviewer's ACCEPT MUST NOT substitute for the artifact.

**Falsified by:** a binding finding with no artifact path or hash; a reviewer's
ACCEPT recorded as the artifact; a finding recorded from prose alone.

**Why:** Detector recall is measured at about one half per run and its precision
varies by module, prompt and model. Only a re-runnable artifact decides without
trusting the detector.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires every binding finding to cite its reproducing
artifact (failing test, Semgrep match or non-zero script) with path and hash on
commit H before it enters the ledger. The ledger schema does not yet record an
artifact hash, so no mechanical check counts this clause.

### INV-VERIFY-067 — Critical-category hypotheses MUST block their module until adjudicated

**Applies to:** HYPOTHESIS entries whose claimed category is tenant isolation,
money, auth or session, or official-record integrity

**Normative:** A HYPOTHESIS in one of those four categories MUST block
convergence of its module until either an artifact binds it, or a refutation
receipt contains a reproducing non-failure (a test or script that exercises the
claimed path and passes) and that refutation is confirmed by a second detector
family or a human. The receipt field `unadjudicated_critical_category_hypotheses`
MUST be zero for every CONVERGED module. Other hypotheses MUST be adjudicated, or
expire with a recorded reason, within five fix PRs on that module.

**Falsified by:** a critical-category hypothesis left open while its module is
marked CONVERGED; a refutation with no passing exercise of the claimed path; a
refutation confirmed only by the detector that proposed the hypothesis; a
hypothesis that expires without a reason.

**Why:** These four categories are where a silent miss costs tenant data, money
or official records. A parked hypothesis is a silent miss.

**Enforced by:** gate `[66]` (`scripts/masterpiece/ledger_integrity.py`, `scripts/masterpiece/test_ledger_integrity.py`): the
`unadjudicated_critical_category_hypotheses` count must be zero, and no HYPOTHESIS entry on a categorical path (or rated critical) may remain open, whatever the count says. The second-family
refutation confirmation is PROCESS under `.claude/agents/verification-gatekeeper.md`.

### INV-VERIFY-068 — Severity MUST be categorical and derived from the artifact

**Applies to:** the ledger severity of every binding finding

**Normative:** Severity MUST be fixed by the category of the artifact's rule or
test family, using this closed rubric. Critical: cross-tenant read or write,
money mis-stated or duplicated, auth or session bypass, credential leak. High:
within-tenant authorization gaps, data loss or unaudited mutation of official
records, wire-contract breaks, unchecked writes that leave money, auth or
entitlement state inconsistent, soft-delete cascades touching retained history,
and missing durable idempotency where the contract declares it applicable.
Medium: functional incorrectness, missing bounds or pagination, status-machine
holes on non-official records, date/time type misuse, transaction-boundary gaps,
and N+1 on a critical journey. Low: style, naming, non-SLO performance, logging.
Categorical paths are not subject to reviewer opinion. A finding whose category
is tenant isolation, money, auth or session, or official-record integrity is
critical or high as the rubric above states; no reviewer rating, second-family
confirmation or other evidence lowers it. A finding outside those four
categories that is rated below high on a change touching tenant predicates,
money fields, auth or session code, or an official-record write path MUST carry
second-family confirmation of the downgrade. The rubric is closed; adding to the
high list requires a change to this clause. The ledger `category` field uses the closed
vocabulary `tenant-isolation`, `money`, `auth-session`, `official-record` and
`general`; any other value fails ledger integrity, and an entry in one of the
first four categories rated below high also fails it.

**Falsified by:** a reviewer-rated severity that differs from the family's
category without second-family confirmation; a tenant, money, auth or
official-record finding rated below high by any means, with or without
second-family confirmation; a high-category item moved to medium by prose.

**Why:** Reviewers rated one critical defect as low. A severity chosen by prose
lets the blocking set shrink without evidence.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires each binding finding's severity to be derived from its
category under the closed rubric and rejects any tenant, money, auth or session,
or official-record finding rated below high. The category-to-family derivation has
no mechanical check and is not counted. Behavioral regression specs for the
official-record enrolment audits and the DELETE status predicate (completed,
withdrawn and transferred history is never soft-deleted):
`backend/src/enrollments/enrollment-create-audit.spec.ts`,
`backend/src/enrollments/enrollment-mutations-history.spec.ts` and
`backend/src/enrollments/enrollment-official-record-audit.spec.ts`.

### INV-VERIFY-069 — Full detection cycles MUST be capped, with residuals reported and not gated

**Applies to:** detection cycles, their budget state, and the residual estimate

**Normative:** A module receives at most M = 3 full detection cycles per release,
each of K = 4 fresh-process detector runs under one content-addressed detector
configuration. The receipt MUST record cycles run, K per cycle, configuration
hashes, raw per-run counts, the union of findings, the Chapman capture-recapture
residual, and per-module recall. Once the cap is reached only diff-scoped runs
under INV-VERIFY-070 may run. The residual `N̂ − union` MUST be reported and MUST
NOT be a gate, because the detector runs share training data and prompts so
their independence assumption fails. K and M MAY move up only, with a new receipt.

**Falsified by:** a fourth full cycle on one module in one release; a cycle run
without its raw per-run counts; gating on the Chapman residual; lowering M or K
to pass; or reporting recall for a module as if it applied to another module.

**Why:** Capture-recapture gave 14–25 against 21 verified defects in the pilot. A
cap bounds the work, and the recorded raw counts let a sceptic see a suspiciously
quiet run.

**Enforced by:** gate `[66]` (`scripts/masterpiece/ledger_integrity.py`, `scripts/masterpiece/test_ledger_integrity.py`): at most three full cycles per module
and at least K = 4 detector runs per cycle. The raw per-run counts, the union, the
configuration hashes and the Chapman residual are required by key set and are
reported, never gated.

### INV-VERIFY-070 — A fix PR MUST be bounded, revert-proven and path-scoped

**Applies to:** every fix PR that closes binding findings

**Normative:** One fix PR MUST cover at most five binding findings, all in one
module. Each finding MUST have a regression test with a recorded
revert→fail→restore→pass proof. The PR MUST pass full Tier A, keep A5 on the
changed files, and pass a diff-scoped detector run with K = 4 when the diff
touches a categorical-high path (tenant predicates, money, auth or session,
official-record writes), and K = 2 otherwise. It MERGES only with zero new
binding findings at high or above. A module whose fix PRs yield two consecutive
new binding highs leaves the loop for a human redesign decision recorded as an ADR.

**Falsified by:** a PR with more than five findings or findings from two modules;
a CLOSE without a revert-proven test; a diff-scoped run with a lower K on a
categorical-high path; merging with a new binding high; a second redesign of the
same module in one release.

**Why:** A bulk fix round produced 504 fixes in one change, and the next run
recorded 142 failing tests across 49 suites. Small, proven PRs keep each change's
regressions small enough to see.

**Enforced by:** the A5 requirement (the mutation score stays on the changed
files) by gate `[94]`: `scripts/check-mutation-score.mjs` (with its hostile
fixtures in `scripts/check-mutation-score.test.mjs`) runs Stryker 10.1.1 over the
allowlist `backend/mutation-allowlist.json` intersected with the files changed
against the merge base with `origin/dev`, and fails when a file's score is below
its entry in `backend/.mutation-score-baseline.json`, when an allowlisted file is
missing, when an allowlist entry is removed, when the report is missing or empty,
or when a mutated file has no report entry; the allowlist is content-hashed in
the baseline and may only grow, and scores may only rise. The remaining
requirements are `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires each fix PR to cover at most five findings in one
module, carry a revert-proven test for each, and run diff-scoped detection with K = 4
on categorical-high paths and K = 2 otherwise, before it merges. The PR-size and
K-by-path check has no mechanical gate and is not counted.

### INV-VERIFY-071 — Detector configuration MUST be content-addressed

**Applies to:** every detector run, its prompt, model, temperature and angle list

**Normative:** Each detector run MUST record a content-addressed configuration
`D` made of the model identifier, the prompt hash, the temperature, and the angle
list. Changing `D` MUST create new runs under a new hash and MUST NOT reset or
erase prior ledger state. Detector prompts MUST NOT contain historical finding
titles, dispositions, or the module's ledger state, as INV-VERIFY-055 requires.

**Falsified by:** a run whose configuration hash does not match its recorded
inputs; a configuration change that rewrites prior ledger entries; a prompt that
embeds historical dispositions; or a run recorded without a configuration hash.

**Why:** An unrecorded change in model or prompt makes two runs incomparable, and
a silently changed prompt can make a detector look quieter without any change in
the code it reviews.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires every detector run to record its content-addressed
configuration and prompt hash, and a configuration change to create new runs
without rewriting prior ledger entries. The ledger-level configuration-hash check
has no mechanical gate and is not counted.

### INV-VERIFY-072 — Module sets and profiles MUST be frozen by hash

**Applies to:** the module set, the release profile, and the
modules outside the profile

**Normative:** A module is a frozen node set, recorded
by hash in the receipt, within 1,500–5,000 lines. A module MUST NOT be re-cut
within a release. The receipt MUST enumerate modules outside the release profile
with their ledger state. The profile MAY shrink only by an ADR that cites the
module's open ledger entries.

**Falsified by:** a module boundary changed inside a release without a new
receipt; a module dropped from the profile with no ADR; a profile shrunk while
the module still has open binding findings.

**Why:** Re-cutting a module after its findings are counted changes what the
count means and hides the findings that move across the cut.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires the module set and release profile to be frozen by hash
in the receipt, with any re-cut or profile shrink carried by a new receipt or an
ADR. The module-hash check has no mechanical gate and is not counted.

### INV-VERIFY-073 — A module MUST receive at most one redesign per release

**Applies to:** modules whose fix PRs keep producing binding highs

**Normative:** A module whose fix PRs yield two consecutive new binding highs MUST
leave the automated loop for a human redesign decision recorded as an ADR. A
module MAY be redesigned once per release. After that redesign the module converges
under its remaining cycle budget, or leaves the release profile by ADR with its
open ledger entries enumerated. The receipt MUST carry `redesigns{module}`, and a
second redesign of the same module in one release MUST be rejected.

**Falsified by:** a second redesign recorded in one release; a module continuing
in the loop after two consecutive new binding highs without an ADR; a redesign
recorded without an enumerated ledger.

**Why:** An unstable module that keeps producing high findings needs a design
decision, not another fix PR. The one-redesign cap stops redesign from becoming
an escape from convergence.

**Enforced by:** gate `[66]` (`scripts/masterpiece/ledger_integrity.py`, `scripts/masterpiece/test_ledger_integrity.py`): `redesigns{module}` must be
present and each count at most one. The escalation of two consecutive new binding
highs to a human ADR is PROCESS under `.claude/agents/verification-gatekeeper.md`
and is not checked here.

### INV-VERIFY-074 — Residual mediums MUST be enumerated and capped

**Applies to:** medium findings that survive a module's full cycles or fix-PR budget

**Normative:** A module MAY carry at most three residual medium findings at
convergence. Each residual MUST be enumerated with its artifact, an owner
decision identifier, and a Tier C hook. A medium found after the cycle cap MUST be
fixed within the fix-PR budget or enumerated as a residual, and the cap of three
is absolute.

**Falsified by:** a fourth residual medium on a CONVERGED module; a residual with
no owner decision or Tier C hook; a post-cap medium left neither fixed nor
enumerated.

**Why:** Mediums are the category that can accumulate invisibly. A fixed cap
makes the residual honest and visible rather than a hidden backlog.

**Enforced by:** gate `[66]` (`scripts/masterpiece/ledger_integrity.py`, `scripts/masterpiece/test_ledger_integrity.py`): at most three RESIDUAL entries per
module, each at severity medium with a non-empty owner decision identifier. The Tier C hook and the
post-cap fix-or-enumerate rule are PROCESS under
`.claude/agents/verification-gatekeeper.md`.

### INV-VERIFY-075 — Closed-finding tests MUST be hash-pinned, and skips MUST ratchet down

**Applies to:** regression tests of CLOSED findings and every skipped test

**Normative:** Every CLOSED finding's regression test MUST be present, MUST have a
body hash that is unchanged since its CLOSE, and MUST pass three times in fresh
processes. The number of `.skip(`, `.fixme(`, `.only(`, `xit(` and `xdescribe(`
occurrences in test files MUST NOT rise (`.only`, `fit` and `fdescribe` are always
a failure), and every skip MUST carry a ledger identifier. This
clause adds no suppression: no `.skip` or `.only` may be added to pass a gate.

**Falsified by:** a closed finding whose test body changed after CLOSE without a
new revert-proven test; a test deleted or weakened to keep a finding closed; an
added `.skip`, `.fixme` or `.only`; a skip with no ledger identifier; a skip count that rises.

**Why:** A test that is edited or skipped after its finding is closed silently
re-opens the finding without anyone seeing it.

**Enforced by:** gate `[66]` (`scripts/masterpiece/ledger_integrity.py`, `scripts/masterpiece/test_ledger_integrity.py`): every CLOSED finding names a regression test that is
present and whose body hash is unchanged since CLOSE; and gate `[92]` (`scripts/check-skip-ratchet.mjs`,
`scripts/check-skip-ratchet.test.mjs`, baseline `scripts/.skip-ratchet-baseline.json`): skips are counted
on tokens per surface and per file and may not rise, `.only` is always a failure, and a skip is marked
with a `skip-ledger: <id>` comment naming a ledger entry of `scripts/masterpiece/state.json` (existing
unmarked skips are recorded in that baseline as debt that may only shrink; the clause is met only when
that debt is zero). The three fresh-process passes and the revert proof are PROCESS under
`.claude/agents/verification-gatekeeper.md`.

### INV-VERIFY-076 — Semgrep rule edits MUST keep the fingerprint corpus

**Applies to:** every edit to a rule in `.claude/semgrep/`

**Normative:** A rule edit MUST still match every fingerprint recorded in
`scripts/semgrep-invariants-baseline.json` unless the clause the rule enforces
changes in the same commit. The Semgrep count MUST NOT rise above `.semgrep-baseline`.
Both files are ratchets that may only tighten.

**Falsified by:** a rule edit that drops a recorded fingerprint without a clause
change; a rule edit that matches nothing in the baseline corpus; a count above the
baseline; editing the baseline file to make a fingerprint disappear.

**Why:** A rule quietly narrowed to fit new code stops catching the defect it was
written for, and the count still reads as green.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires each Semgrep rule edit to keep every recorded fingerprint
unless the clause it enforces changes in the same commit. The Semgrep count ratchet
does not check fingerprints, so it does not satisfy this clause, and the
fingerprint-corpus match is not counted.

### INV-VERIFY-077 — Changes to shared contracts MUST invalidate the modules that import them

**Applies to:** `packages/shared/`, `backend/src/**/dto/`, `backend/prisma/schema.prisma`,
`backend/openapi.json`, `packages/dart-sdk/`, and every module that imports them

**Normative:** Ledger and Tier A state for a module MUST be invalidated when any
file the module imports changes, or when any file the module itself contains changes,
computed from the TypeScript import graph.
Changes to the shared-contract paths listed in
Applies-to MUST invalidate every importer unconditionally.

**Falsified by:** a shared-contract change that leaves an importer CONVERGED; an
invalidation that ignores the TypeScript import graph; a DTO change that does not
invalidate the modules that consume it.

**Why:** A change to a DTO or shared type broke 49 test suites at once in the R123
run. Invalidating only the modules that were edited misses the consumers that
break.

**Enforced by:** `PROCESS` —
`.claude/agents/verification-gatekeeper.md` requires a change to a shared contract (packages/shared, DTOs,
the Prisma schema, the OpenAPI document or packages/dart-sdk) to re-run Tier A and
the ledger check for every importing module. Freshness of the generated OpenAPI and
Dart SDK outputs is a separate check and does not cover import-graph invalidation,
so the import-graph invalidation is not counted.

### INV-VERIFY-078 — The wire contract MUST round-trip the declared serialized type

**Applies to:** every `@db.Decimal` and `@db.Date` field in `backend/prisma/schema.prisma`
and its serialized form in `backend/openapi.json`

**Normative:** The serialized type of every `@db.Decimal` or `@db.Date` field MUST
match the type declared for it in `backend/openapi.json`; the target is zero
mismatches and zero fields outside the round-trip sample. What the gate enforces
today is the ratchet toward that target, no more: the known-mismatch list and the
unmapped list in `scripts/wire-contract-baseline.json` MAY only shrink, a NEW
mismatch or a NEW unmapped field MUST fail, and the coverage floors (fields total,
mapped fields) MAY only rise. The test serializes a sample of each MAPPED field
(a `Prisma.Decimal` or `Date` handed to the global `ResponseInterceptor` as the
value of the mapped DTO property; it does not run the service that produces the
value, so a service that formats the value itself is outside this proof) and
compares it with the declared OpenAPI type. The remaining condition is that
`MASTERPIECE_WORKFLOW.md` row A9 stays PENDING-GATE until both lists are empty;
until then the clause is met as a ratchet and not as zero mismatches.

**Falsified by:** a NEW Decimal or Date field mismatch (one not in the known-mismatch
list); a NEW unmapped field; a coverage floor that falls; an OpenAPI type that is
edited to match a changed serialization without a corresponding clause change. The
standing debt (known mismatches and unmapped fields still listed in the baseline)
is recorded debt, not a falsification, and is not hidden: it is counted in the
baseline and in the gate's PASS line.

**Why:** A money field that serializes as a number where the contract declares a
string breaks every client that parses it. The R123 run found 44 such fields in
one change.

**Enforced by:** gate `[93]` of `scripts/ci-local-gates.sh`.
`scripts/check-wire-contract-roundtrip.mjs` regenerates the field inventory from
Prisma's own DMMF (`scripts/lib/wire-contract-inventory.mjs`: every Decimal and
`@db.Date` field, joined by evidence controller response DTO -> service ->
Prisma model to the `backend/openapi.json` property) and fails on a stale
`scripts/wire-contract-inventory.json`, on an empty walk, on a fields or mapped
total below `scripts/wire-contract-baseline.json`, and on an unmapped field the
baseline does not list (that list may only shrink). The repo-contract test
`backend/src/common/validation/wire-contract-roundtrip.repo-contract.test.ts`
passes a real `Prisma.Decimal` or `Date` through the global `ResponseInterceptor`
and `JSON.stringify` under `TZ` America/Chicago and Africa/Nairobi and compares
the wire type and format with the declared property; the baseline's
`knownMismatches` may only shrink, so a new mismatch and an unrecorded fix both
fail. Hostile fixtures: `scripts/check-wire-contract-roundtrip.test.mjs`. Fields
the DTO-to-model derivation cannot reach stay in the baseline's `unmapped` list
and are not yet round-tripped.

### INV-VERIFY-059 — Merge-conflict markers MUST NOT be committed or left in the working tree

**Applies to:** every tracked or untracked-unignored text file in the repository

**Normative:** No such file MAY contain a conflict marker: an ordered triple of a line
beginning with seven `<` characters and a space (or exactly seven), a later line
of seven `=` characters (trailing whitespace allowed) and a later line beginning
with seven `>` characters and a space (or exactly seven), or a lone start or end
marker. LF, CRLF and bare CR line endings and a leading BOM are handled, and
files containing a NUL byte are scanned too. A file that legitimately
contains a triple (a merge fixture) MUST be named in the explicit allowlist in
`scripts/check-conflict-markers.mjs` with a reason, and an allowlist entry that
no longer matches a triple MUST fail. The working tree MUST also be clean of
`git diff --check HEAD` "leftover conflict marker" findings. A lone separator
line (a Markdown heading underline, for example) is not a conflict.

**Falsified by:** a half-resolved merge committed with its markers intact; a
tracked source file whose ordered marker triple survives resolution; or an
allowlist entry with no reason or no matching file.

**Why:** A resolved-looking merge can still ship markers inside files no compiler
reads (Markdown, JSON-with-comments, shell, YAML). Nothing else in the gate suite
inspects those files for this specific corruption.

**Enforced by:** gate `[64]`, `scripts/check-conflict-markers.mjs`, a content scan
with a text-file floor plus the `git diff --check HEAD` layer, with a
`--selftest` whose fixtures are built by string repetition so the gate source
never contains a marker. `scripts/check-conflict-markers.test.mjs` (wired in
gate `[64]`) holds the mutation proofs.

### INV-VERIFY-061 — Every gate banner label MUST be unique and a gate citation MUST name exactly one gate

**Applies to:** every gate banner in `scripts/ci-local-gates.sh` and every clause
that cites a gate as `[N]`

**Normative:** Each gate banner (an `echo` whose first token is `[N]`) MUST carry a
label `[N]` that no other banner in `scripts/ci-local-gates.sh` carries. A
clause's "gate `[N]`" citation MUST therefore name exactly one gate; a label
declared by two banners MUST fail the traceability check rather than be
silently treated as covered by one clause.

**Falsified by:** two banners in `scripts/ci-local-gates.sh` sharing one `[N]`
label while `node scripts/check-spec-traceability.mjs` exits zero.

**Why:** Two branches each added a gate labelled `[58]` and `[59]` while `[58]`
already existed; nothing refused it, so every clause citing gate `[58]` became
ambiguous about which gate protected it.

**Enforced by:** gate `[41]`, `scripts/check-spec-traceability.mjs`
(`duplicateGateProblems`, with a `--selftest` case for duplicates refused and
unique labels accepted) and
`scripts/check-spec-traceability-duplicate-gates.test.mjs`, which runs the real
`main()` against a gates file with a repeated label and requires it to fail.

### INV-VERIFY-062 — Every repository script test MUST be executed by a registered gate

**Applies to:** every `scripts/**/*.test.mjs` file (excluding `node_modules`) and the
gates that execute them

**Normative:** A script test that no gate executes proves nothing and rots unseen.
Every `scripts/**/*.test.mjs` file MUST be executed by a registered gate: a
`run_proof scripts/<file> <floor>` line in a workflow, a
`node_test_floor '<label>' scripts/<file> <floor>` line in
`scripts/ci-local-gates.sh`, or an explicit `node --test` command there or in a
workflow. A mention in a comment, an `echo`, a `paths:` trigger or a text assertion
in another test is not execution. A registration MUST name a file that exists. The
guard's own floor MUST equal its real passing test count, and every other `run_proof`
or `node_test_floor` floor MUST be at least 1; the guard does not check that those
floors equal each file's real count, and `node --test` registrations carry no floor.
Each file's exact count is held by its own registration. The only files exempt are those listed in the guard's
`UNREGISTERED_DEBT`, which may shrink and never grow; a listed file that gains a
registration or disappears MUST be removed from it.

**Falsified by:** a `scripts/**/*.test.mjs` file named by no gate; a registration
naming a file that does not exist; a registered floor below 1 or a guard floor that differs from
its real test count; a new `UNREGISTERED_DEBT` entry; or a registered test that fails.

**Why:** Eight script tests had no gate that ran them: three true orphans
(`check-portal-coverage-surface`, `verify-vercel-deployment` and
`owner-pending-migrations-runbook`) and five run only by the retired engineering graph
(four now registered, one in `UNREGISTERED_DEBT`). Separately, two more,
`check-governance-bootstrap-source` and `branch-governance-maintenance`, already ran
under `scripts/run-governance-bootstrap-proof.mjs` (invoked by `gate-integrity.yml`)
with floors that were lower than their real counts; they are now also
registered in `workflow-guard-tests.yml` with the real counts. One orphan had been
failing against `docs/OWNER_PENDING_MIGRATIONS.md` without anyone seeing it.

**Enforced by:** `scripts/script-tests-registered.test.mjs` (orphan and stale-entry
fixtures, workflow-guard-tests), and the former orphans it now registers with
exact floors in `.github/workflows/workflow-guard-tests.yml`:
`scripts/branch-governance-maintenance.test.mjs`,
`scripts/check-governance-bootstrap-source.test.mjs`,
`scripts/check-portal-coverage-surface.test.mjs`,
`scripts/verify-vercel-deployment.test.mjs`,
`scripts/owner-pending-migrations-runbook.test.mjs`, plus
`scripts/masterpiece/vitest-proof-reporter.mutation.test.mjs` and
`scripts/mobile-dart-sdk/extract-mobile-openapi.test.mjs`, which run without an
installed workspace.

**Limits:** The guard enforces floor equality for itself and positivity for the other
registered floors; each other file's exact count is held by its own registration and
is not mechanically checked by the guard.
`UNREGISTERED_DEBT` names one test that needs the installed workspace:
`scripts/masterpiece/vitest-proof-reporter.test.mjs` (11 of its 49 tests need the
installed Vitest workspace).

### INV-VERIFY-082 — A native release publishing workflow MUST be gated fail-closed on an approved release profile

**Applies to:** `.github/workflows/flutter-release.yml`, the native Android release
publishing path only (the iOS and remaining release-hardening rules are not in this clause)

**Normative:** The native release profile stays disabled until the session-custody ADR
is accepted and proved (`apps/flutter/AGENTS.md`). The release workflow MUST contain a
`release-guard` job, with no `if:` or `continue-on-error:` on its steps, on a full-history
checkout (`fetch-depth: 0`), that runs `scripts/check-native-release-ref.sh` and then
`scripts/check-native-release-approval.sh` with `NATIVE_RELEASE_PROFILE` set to the
profile the workflow publishes. Every other job MUST declare `needs: release-guard`.
The ref check passes only for `refs/heads/main`, or for a tag matching
`^refs/tags/v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$` (no leading zeros)
whose full commit id is an ancestor of `origin/main`. The approval check passes only when
`docs/architecture/native-release-profile-approval.json` is a regular UTF-8 file (no BOM,
not a symlink, not a directory) that parses without duplicate keys or `NaN`/`Infinity`,
has `status` exactly `approved`, `session_custody_adr_status` exactly `accepted`, a
`session_custody_adr` of the form `ADR-NNN`, non-empty `approved_by` and `release_profile`
strings without edge whitespace or control characters, a `release_profile` equal to
`NATIVE_RELEASE_PROFILE`, and a `approval_date` (YYYY-MM-DD) from 2026-01-01 to today UTC.
Under ADR-012 O9, the cited ADR id MUST also resolve to an existing regular UTF-8
`docs/architecture/ADR/ADR-NNN-*.md` file with a first Status value beginning with
`Accepted` (a complete word) and the `Custody-Evidence: INV-SEC-022` marker line
in that same file, using the custody verifier's document vocabulary. Symlinked ADR
files or directory components MUST be rejected. An unsigned amendment sharing the
id does not supply evidence and does not invalidate an otherwise accepted custody ADR.

**Falsified by:** a publishing job that does not `needs: release-guard`; a guard job that
runs the approval check before the ref check, omits the full-history checkout, or has a
conditional or `continue-on-error` step; the ref script exiting 0 for a branch other than
`main`, for a tag off `origin/main` history, or for a tag that is not
`vMAJOR.MINOR.PATCH` (for example `v01.0.0`, `v1.0`, `vfoo`, `v1.0.0-rc1`); the approval
script exiting 0 for a missing, empty, partial, pending, duplicate-key, `NaN`, BOM,
non-UTF-8, symlinked, directory or profile-mismatched file; or accepting a record
whose cited ADR file is missing, Proposed, markerless, unreadable, symlinked, or
belongs to another id, including status and marker split across different files.

**Why:** The release workflow built and signed production Android artifacts with no check
that the native release profile had been approved, and a branch run via
`workflow_dispatch` could have published them.

**Enforced by:** `scripts/check-native-release-ref.sh` and
`scripts/check-native-release-approval.sh` (the guard job's checks), and
`scripts/test-flutter-workflow-guards.sh` (gate `[22]` in `scripts/ci-local-gates.sh`),
which checks the guard job's shape and `needs:` edges, runs the ref script against a
temporary git repository (main, feature branch, tags on and off main history, malformed tags),
and runs the approval script against a fixture matrix of valid and invalid records.
Synthetic positive ADR fixtures are labelled; hostile custody-evidence fixtures
and guard-removal mutations prove the ADR resolution, status, id and marker checks.

**Limits:** The approval file records a human decision; resolving its ADR id and checking
document status and topic does not prove the ADR's implementation, threat model,
owner signature, device evidence or other activation prerequisites. The guard does not
stop a writer from editing the workflow on a branch: `workflow_dispatch` runs the
branch's own workflow file, so the `refs/heads/main` check holds only for the reviewed
version on main; branch protection and CODEOWNERS are the control for that path. The clause
does not cover obfuscation, the release secret preflight, artifact upload rules, CODEOWNERS
entries, or `workflow-guard-tests.yml` path filters; those are deferred and remain
unclaimed until a later slice adds them.

### INV-VERIFY-079 — The edge-function summary gate MUST treat an absent "N ignored" token as zero and an absent "N passed" token as a failure

**Applies to:** the "Full edge-function suite" step of `.github/workflows/code-quality-gates.yml`
and the summary parsing it performs on `scripts/test-edge-functions.sh` output

**Normative:** Deno omits the "N ignored" token when N is zero. The gate MUST therefore
treat a missing "ignored" token as zero and MUST NOT let a non-matching `grep` abort the
step under `set -o pipefail` and `bash -e`, so a green suite always reaches its verdict.
A missing "N passed" token MUST still fail loudly through the floor check against
`.deno-test-baseline`, and ignored > 0 MUST still fail the gate.

**Falsified by:** a green suite whose summary has no "ignored" token exiting non-zero with no
PASS or FAIL line; a missing "passed" token that does not produce a floor FAIL; or ignored > 0
no longer failing the gate.

**Why:** The summary `ignored=$(... grep -oE '[0-9]+ ignored' ... )` returned grep's exit 1 on
every green run, aborting the step silently after the suite passed (PRs #346–#349 and #356).

**Enforced by:** `scripts/code-quality-deno-summary.test.mjs` (extracts the real step body from
`.github/workflows/code-quality-gates.yml` and executes it under `bash -e` against captured
summaries), registered as the "Prove edge summary gate fails closed" step of the same workflow
job.

### INV-VERIFY-081 — The backend CI unit-test step MUST NOT inject application environment

**Applies to:** the backend unit-test step of `.github/workflows/backend-deploy.yml`
(`Run unit tests with coverage`)

**Normative:** A CI unit-test step MUST NOT inject application environment: the
step's `env:` block, its job's `env:` block and the workflow-level `env:` block it
inherits MAY name only the runtime-tuning variables `NODE_OPTIONS`, `TZ`, `CI` and
`FORCE_COLOR`. Every other name (`SUPABASE_*`, `DATABASE_URL`,
`ENCRYPTION_KEY`, any JWT or cursor secret, `FRONTEND_URL`, `VITE_*`, `NODE_ENV`)
counts as application environment.

**Falsified by:** a `Run unit tests with coverage` step whose own, job-level or
workflow-level `env:` names a variable outside that allowlist while `node --test scripts/backend-unit-env-hermetic.test.mjs`
passes.

**Why:** 2026-11-06 finding: the unit step injected `SUPABASE_*`, `DATABASE_URL`,
`ENCRYPTION_KEY` and `FRONTEND_URL`. A real `ConfigService` falls back to
`process.env`, so three specs asserting absent keys failed on every PR's CI, while the
masked canonical battery (no application env) passed them. The three specs that
asserted absent keys now also clear, snapshot and restore those names themselves,
so a developer shell that exports them cannot flip the result. That per-spec
practice is guidance, not part of this clause: no gate reads spec bodies for it.

**Enforced by:** `scripts/backend-unit-env-hermetic.test.mjs`, which parses
`.github/workflows/backend-deploy.yml` as text, fails if the unit step is missing or
its env form is unreadable, fails on any name outside the allowlist in the step,
job or workflow `env:` block, and carries negative cases that inject an application
secret at each of those three levels and must be rejected; registered by `run_proof scripts/backend-unit-env-hermetic.test.mjs` in
`.github/workflows/workflow-guard-tests.yml`, which also lists the file in its
`paths:` filters.


### INV-DATA-001 — Committed migrations MUST rebuild the full schema from an empty database and cover the Prisma schema (forward drift)

**Applies to:** `supabase/migrations/`, `supabase/seed.sql`, `backend/prisma/schema.prisma`,
and every change that adds or alters a database object

**Normative:** Applying every committed migration and then `seed.sql` to an empty
local Supabase database MUST succeed with no error and no object created outside
`supabase/migrations/`. After that replay, introspecting the database MUST show no
table, column, enum, foreign key, or index declared by `backend/prisma/schema.prisma`
that the database lacks, and no divergent column or foreign-key definition other than
the entries enumerated in `scripts/migration-replay-known-divergence.txt`. That list
MUST NOT gain entries to make a change pass, and an entry that no longer diverges MUST
be removed. A migration MUST NOT reference a Prisma model name as a SQL table name
(`public_users` is the Prisma model for `public.users`). An unreachable Docker daemon
MUST fail the check, never pass it. A table in the replayed database with no Prisma model
MUST fail the check unless listed in `scripts/migration-replay-known-reverse-tables.txt`;
that list MUST NOT gain entries to make a change pass, and a listed table that gains a
model MUST be removed (STALE-REVERSE). Extra columns, foreign keys, indexes and enums in
the replayed database that schema.prisma lacks are NOT checked (reverse drift is tables only).

**Falsified by:** A fresh local Supabase start whose migration or seed replay errors;
or a table, column, enum, foreign key, or index in `backend/prisma/schema.prisma`
absent from the replayed database (an index counts as absent when its columns match but
its access method, e.g. `type: Gin`, differs) and not listed in the known-divergence file; or the
check passing after a table is dropped from the replayed database.

**Why:** A local E2E run on 2026-10-17 could not build the database from the repo: the
R122 migration required `public.public_users`, which is only a Prisma model name, and
no environment (new production project, disaster recovery, CI, local E2E) could be
rebuilt. A replay-versus-Prisma diff also found three indexes present in the hosted
schema and in no migration, plus 83 divergent definitions (67 columns — 56 in Section 1, 11 in Section 2 — 13 foreign keys and 3 indexes), of which only the 11 in Section 2 have a hosted state that cannot be
determined from the repository (the other 72 are decided by a committed migration; Section 1).

**Enforced by:** `scripts/check-migration-replay.sh` (replay from an empty database,
Prisma introspection, and the structural diff in `scripts/lib/prisma-schema-drift.mjs`
against `scripts/migration-replay-known-divergence.txt`, and the reverse-table ratchet
`scripts/migration-replay-known-reverse-tables.txt`), its `--selftest` that
plants nine drifts in the replayed database (a missing table, a missing column, a column
type change, a missing index, a changed foreign key onDelete and onUpdate, an index sort
order, an index access method and a lost primary key that turns the model into `@@ignore`)
and requires the diff to report every one, the per-attribute unit specs in
`scripts/prisma-schema-drift-attrs.test.mjs` (the full list of compared and deliberately
not compared Prisma attributes is in ADR-008), wired as
gate [60] of `scripts/ci-local-gates.sh`. Rationale and the hosted-deploy procedure are
in ADR-008 (migration replay parity), which is documentation, not an enforcing control.

### INV-DATA-005 — Migration versions MUST be unique, MUST follow the `YYYYMMDDHHMMSS_snake.sql` name form, and a branch's new migrations MUST sort after the newest migration at its merge base

**Applies to:** `supabase/migrations/` (every file at HEAD, and every file a change adds
relative to the merge base of the base revision and HEAD)

**Normative:** Every regular file in `supabase/migrations/` at HEAD, other than
`README.md`, MUST be named `YYYYMMDDHHMMSS_snake.sql`. No two files at HEAD MUST share a
14-digit version prefix. A migration file added relative to the merge base MUST have a
version strictly greater than the newest version present at that merge base. The check
MUST fail closed: a base revision that does not resolve, a missing or empty migrations
directory, or a merge base with no parseable migration MUST NOT pass.

**Falsified by:** A HEAD commit containing two migrations with the same version prefix; a
migration named outside the pattern (for example `20260101_x.sql`, `2026010100000_x.sql`,
`20260101000000_X.sql` or `20260101000000_x.SQL`) that the gate passes; a migration added
after the merge base whose version is older than the base's newest version that the gate
passes; or the gate exiting 0 with a base that does not resolve or an empty migrations
directory.

**Why:** Migrations are applied in version order and each version is recorded once. A
duplicate version makes one of the two files silently never apply in an environment that
already recorded the version, and a new migration that sorts before an applied one is
skipped there. A duplicate version was renamed by hand in `fb74caefc`, and no gate
prevents a recurrence. A check that passes on an empty or
unresolvable input would certify nothing.

**Enforced by:** `scripts/check-migration-order.mjs` (the gate itself, read through git
objects at HEAD and at the merge base, never the working tree) and its node test
`scripts/check-migration-order.test.mjs`, which builds throwaway git repositories and
requires each rule to reject its violating fixture and accept the clean one; wired as
gate `[69]` of `scripts/ci-local-gates.sh`. The merge base needs full history: a shallow
checkout makes the gate fail closed rather than pass.

### INV-DATA-012 — Every committed migration MUST replay in order into one database and every public Prisma column MUST match it, with each failure and mismatch pinned in a shrink-only set

**Applies to:** `supabase/migrations/*.sql` replayed as one chain in filename order,
every `@@schema("public")` model and view in `backend/prisma/schema.prisma`, and the
pinned set `scripts/pglite-whole-chain-replay-baseline.json`.

**Normative:** Replaying every committed migration, in filename order, into one
in-process PGlite database (with only the Supabase substrate a migration cannot create
itself stubbed: provider roles and schemas, `auth.*` helpers, the realtime publication,
provider ACLs and the platform default privileges) MUST apply each migration, and
afterwards every public Prisma model MUST exist and every scalar column of it MUST exist
with the Prisma type (including enum, list and `@db` type modifier) and nullability. A
migration that fails, and a column that differs, MUST be listed explicitly in the pinned
set — a failure with its error fingerprint and a class (`DEFECT`, `CASCADE` of a named
migration, or `PGLITE` for a substrate PGlite cannot provide) and cause — never skipped.
The set MUST NOT gain an entry to make a change pass, and an entry that no longer fails
or differs MUST be removed. A Prisma or `@db` type the comparison cannot map MUST fail,
never compare as equal. Sampling a subset of models does not satisfy this clause.

**Falsified by:** a new failing migration, a changed failure message, or a new
model/column mismatch that the test accepts; a pinned entry that no longer fails and
is still accepted; a planted nullability, type or missing-column drift the comparison
does not report; an unknown Prisma type that compares as equal.

**Why:** On 2026-11-18 a 15-model spot check of the feature 39/73/80 rewrite passed,
while the whole chain held ten failing migrations (two naming the Prisma model
`public_users`, three auto-named CHECK collisions, a `CREATE TABLE` of an existing
table) and the failure of `20261110124433` rolled back the whole RLS-close migration
`20261118160000` in every fresh environment. The Docker gate of INV-DATA-001 needs a
running daemon; this tier runs in seconds with no daemon.

**Enforced by:** gate `[17]` of `scripts/ci-local-gates.sh`, which runs
`scripts/run-migration-regression-gate.sh`; its `*.test.mjs` file glob executes
supabase/migrations/tests/whole_chain_prisma_parity.test.mjs (`node --test`), which
uses the replay library in scripts/lib/pglite-whole-chain-replay.mjs and the pinned
set `scripts/pglite-whole-chain-replay-baseline.json`. That suite's self-test plants
a nullability, a type and a missing-column drift and requires each to be reported,
and requires an unknown type to throw.

### INV-SEC-047 — The portal MUST NOT ship or configure any service-worker cache that stores an `/api/` response

**Applies to:** `apps/portal/public/**`, the `VitePWA` configuration in
`apps/portal/vite.config.ts`, the portal application source `apps/portal/src/**`,
and the portal start-up code that retires legacy workers.

**Normative:** All of the following are positive allowlists that fail closed;
anything outside them is a violation until a reviewer extends the allowlist and
this clause.

1. `apps/portal/public`: the only executable scripts (`.js`, `.mjs`, `.cjs`,
   `.jsx`, `.ts`, `.tsx`, `.mts`, `.cts`, `.map`, `.wasm`), whatever their name,
   are `load-fonts.js` and `sw-cleanup.js`. No text file there contains an `/api`
   path (`/\/api\b/i`) and no directory there is named `api`. Every script file
   (the extensions above) is AST-parsed; every other text file gets a token
   scan, its inline `<script>` bodies are AST-parsed, and its event-handler
   attributes and `javascript:` URLs are parsed as script bodies. `srcdoc` and
   entity-encoded handler or URL values are violations. The only Cache Storage
   use permitted is `caches.keys()` / `caches.delete()` in a cleanup script,
   optionally behind an `if (caches)` / `caches && ...` existence guard. Any
   other reference to `caches`, `put`, `add`, `addAll`, workbox `registerRoute`,
   `importScripts`, `eval`, `Function`, `Reflect`, `Proxy`, `Worker`, `register`,
   `require`, `import.meta`, a dynamic `import()`, a computed property access, a
   template substitution, a static `import` / `export ... from` module
   specifier, or a `<script>` with `src`, `href` or `xlink:href` is banned, so a
   cleanup script cannot reach unscanned code.
2. `apps/portal/vite.config.ts` is checked as a whole against a positive
   grammar, not a list of forbidden names. Imports are limited to the pinned
   modules and names (`vite`, `@vitejs/plugin-react-swc`, `vite-plugin-pwa`,
   `path`, `readFileSync` from `node:fs`, `lovable-tagger`). Every identifier
   not declared in the file must be on a short global allowlist (`process` only
   as `process.cwd()`), so `require`, `eval`, `Function` and `globalThis` cannot
   be spelled. `this`, `import.meta`, dynamic `import()` and computed property
   access are banned. The config object, `build`, `rollupOptions` and
   `rollupOptions.output` accept only allowlisted keys (so `publicDir`,
   `build.outDir`, `copyPublicDir` and `rollupOptions.input`/`plugins` fail).
   `plugins` holds only `react()`, `componentTagger()`, `VitePWA({...})` and
   the one inline dev-server plugin whose hooks are `configureServer` and
   `configurePreviewServer`. There is exactly one `VitePWA({...})` call built
   only from allowlisted keys with literal values. These are pinned to their
   reviewed values: `injectRegister`, `registerType`, `devOptions`,
   `maximumFileSizeToCacheInBytes`, `globPatterns`, `navigateFallback`
   (`'/index.html'`) and the single `manifestTransforms` arrow, whose
   `selectCriticalOfflineManifest` may only filter its input (so it cannot add
   an entry). The `manifest` object has no spread, computed key, call or
   private-route value.
3. The only `runtimeCaching` entry has a `urlPattern` that is structurally
   identical to the pinned `PINNED_ASSET_MATCHER`, a function
   `({ sameOrigin, url }) => sameOrigin && /^\/assets\/[^?#]*\.(?:css|js|png|svg|ico|woff2?)$/.test(url.pathname)`.
   The whole text is pinned, so no alternation can be appended to the pattern.
   Workbox passes `sameOrigin` (`url.origin === location.origin`), so a
   cross-origin `/assets/...` URL never matches. The guard evaluates the real
   matcher: no private-route URL (`/api`, `/rest`, `/functions`, `/auth`,
   `/storage`, `/realtime`, probed across origins, case, depth, suffix and
   query) and no foreign-origin asset URL may match. The compiled
   `navigateFallbackDenylist` MUST deny `/api/x`, `/rest/x` and `/functions/x`.
4. Every file under `apps/portal/src` and the root `index.html` is parsed,
   whatever its name or extension (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`,
   `.mts`, `.cts`, `.html`). Only the vitest tree `src/tests/` is excluded, and
   production code may not import it (static, dynamic, `require`, `export from`
   or `import.meta.glob`). A file named `*.test.*` or `*.spec.*` outside
   `src/tests/` is scanned. The grammar is over the global object, not over the
   spelling of `caches`: `window`, `self`, `globalThis`, `global`, `top`,
   `parent` and `frames` may only be a receiver of `.name` or `['literal']`
   (where the member does not return a global object or evaluator: `caches`,
   `eval`, `Function`, `constructor`, `__proto__`, `defaultView`,
   `contentWindow`, `opener` and the global names themselves), `typeof G` or
   `'k' in G`. An alias, argument, spread, destructuring source or computed key
   is a violation. `caches`, `eval`, `Function` (other than `instanceof
   Function`), string timers, workbox modules and a dynamic specifier that does
   not fold to a constant string are violations. The one exemption is the
   `defaultCacheStorage` function of `lib/legacy-sw-cache-purge.ts`, which may
   read `caches`; that file may not call `open`, `put`, `add`, `addAll`,
   `match`, `matchAll` or `keys`, except that its one function
   `purgeAllCacheStorage` may call `.keys()` (never by bracket access) to name
   every cache it then deletes, which feature 42 FR-018 requires when a browser
   session is revoked. Every other module reaches Cache Storage only by
   calling that function or `purgeLegacyServiceWorkerCaches`. In `index.html`, inline scripts, event
   handlers and `javascript:` URLs follow the same grammar and `<script src>` is
   limited to `/load-fonts.js` and `/src/main.tsx`. Residual: a value that
   already holds the global object under another property (for example
   `event.view`) is not a syntactic global; this guard is defence in depth, not
   a sandbox.
5. The legacy hand-written `public/service-worker.js` (network-first caching of
   every `/api/` GET, including private data and signed URLs) MUST NOT exist.
   `index.html` loads `/src/main.tsx` as its only module script, and the first
   import of `main.tsx` is the bare side-effect `import "./retire-legacy-sw"`.
   Imports evaluate in order, so that module runs before `App`, the CSS and the
   rest of the import graph; it contains only imports and a bare
   `void retireLegacyServiceWorker();` statement. The retirement MUST unregister
   any registration of `/service-worker.js` first and only then delete the legacy
   Cache Storage entries (`brightpath-v1`, `brightpath-runtime`). It never
   rejects and never waits forever: `getRegistrations()`, each `unregister()`
   and each `delete()` is raced against `LEGACY_SW_STEP_TIMEOUT_MS`, so a hung
   browser call cannot stop the purge. The same pair runs again on every later
   load because a still-controlling legacy worker can re-create its cache until
   the tab closes.

**Falsified by:** restoring any file under `apps/portal/public` that caches an
`/api/` response, adding a `runtimeCaching` rule whose pattern matches
`/api/x`, adding a precache entry (glob, `navigateFallback`, manifest transform
or manifest value) that names an `/api` URL, removing `/^\/api/` from
`navigateFallbackDenylist`, widening or dropping the origin check of the asset
matcher, adding a plugin, import or config key that can put a file in `dist/`,
reaching `caches` from `src/` through any alias or computed key, purging before
unregistering, letting a hung `getRegistrations()`/`unregister()` block the
purge, moving the retirement import below another import, or removing the
legacy retirement call, while the portal test run stays green.

**Why:** an `/api/` response is authenticated, tenant-scoped data.
`CacheStorage.keys()` returns cache names only; because the purge module may
never call `open`, `match` or `matchAll`, no `Cache` handle, request or body is
reachable there, so letting the revocation purge enumerate names to delete
them (as clause 1 already lets the public cleanup script do) cannot store or
read a response, and leaving an unknown cache behind on a revoked browser
would. A worker that
caches it keeps private records and signed URLs on a shared device after sign-out
(CLAUDE.md rule 6; ADR-005; LB-18). The file is not registered by `main.tsx`
(which registers `/sw.js`) but was still served at `/service-worker.js`, so
browsers that already registered it kept the worker and its caches until the
page retires them.

**Enforced by:** gate `[21]` of `scripts/ci-local-gates.sh` (the portal Vitest
shards run) through
`apps/portal/src/tests/security/no-api-service-worker-cache.test.ts` (repository
checks), `apps/portal/src/tests/security/purge-all-cache-storage.test.ts` (the
FR-018 delete-only purge: every name deleted, bounded, never throws) and `apps/portal/src/tests/security/sw-guard-helpers.test.ts` (the
scanner's own regression probes, which must stay red-on-regression). The
scanners are `sw-guard-scan.ts` (public/), `sw-guard-src.ts` (src/ and
index.html), `sw-guard-vite.ts` (whole-file vite grammar) and
`sw-guard-config.ts` (VitePWA config and the matcher probes).

### INV-SEC-051 — A recorded client address MUST come from the trusted proxy hop, never a raw forwarding header

**Applies to:** every backend read of a client address under `backend/src`
(login records, security events, rate-limit and audit keys).

**Normative:** Backend code MUST take the client address from `req.ip`, which
Express derives under the `trust proxy` hop count that `configureApp` in
`backend/src/app-setup.ts` applies from `resolveTrustProxyHops` (`TRUST_PROXY_HOPS`,
default 1, fail-closed on a malformed value), falling back to the socket peer. It MUST NOT read a
raw client-address header value (`Forwarded`, `X-Forwarded-For`,
`X-Original-Forwarded-For`, `X-Real-IP`, `X-Client-IP`, `True-Client-IP`,
`CF-Connecting-IP`, `CF-Connecting-IPv6`, `X-Vercel-Forwarded-For`,
`X-Cluster-Client-IP`, `Fastly-Client-IP`), because the client can type any of them
and only the configured proxy hops are trusted.

**Falsified by:** a non-spec file under `backend/src` that names any of those
headers in quotes in any letter case (an index, `get()`/`header()` call, aliased or
destructured header object, or `rawHeaders` lookup), while the Semgrep invariant
ratchet passes. The one exclusion is an array literal made only of two or more
hyphen-free quoted words (a log-redaction key list such as
`['x', 'forwarded', 'for']`), which names a header without reading it; a
single-element array or any element carrying a full header name still counts.
Or a recorded
login address equal to a client-typed leftmost hop while
`backend/src/auth/auth-session.controller.spec.ts` passes.

**Why:** 2026-11-06 detector finding on #368, fixed in #371: `recordLogin` stored the first
`X-Forwarded-For` value in `login_attempts` and the login security event, so any
caller could forge the address in the security log while `trust proxy` = 1 had
already computed the real one into `req.ip`.

**Enforced by:** Semgrep rule `brightpath-no-raw-forwarded-client-ip` in
`.claude/semgrep/brightpath-invariants.yml`, run by
`scripts/semgrep-invariants-ratchet.sh` (gate `[8]` of `scripts/ci-local-gates.sh`)
against a baseline of zero, with positive and negative fixtures in
`scripts/test_brightpath_semgrep_rules.py` (gate `[8]`'s rule-behaviour suite);
`backend/src/app-setup-trust-proxy.spec.ts`, which applies the hop count from
`resolveTrustProxyHops` to a real Express instance and proves `req.ip` is the
proxy-appended hop (default one hop, and two configured hops);
`backend/src/app-setup.spec.ts`, which proves `configureApp` applies it; and `backend/src/auth/auth-session.controller.spec.ts`,
which proves the login record takes `req.ip`, so a spoofed leftmost hop and
`X-Real-IP` are never recorded.

### INV-SEC-048 — The Cloudflare Pages headers MUST carry the same headers and CSP as the Vercel portal config

**Applies to:** `apps/portal/cloudflare/_headers`, the Pages build output
`apps/portal/dist`, the repository-root `vercel.json` and `scripts/cloudflare-pages-assets.mjs`.

**Normative:** The Pages header file MUST declare, for every route of the
repository-root `vercel.json` (the production Vercel config, the file
`scripts/check-portal-csp.mjs` names as applied), the same path (`/(.*)` as
`/*`, `/assets/(.*)` as `/assets/*`), the same header names and the same values,
and no other path or header. A Vercel header with an empty value removes that
header upstream; the Pages file MUST NOT declare it. The Content-Security-Policy
MUST match directive for directive. The SPA fallback equivalent to the
`vercel.json` rewrite (which Vercel applies only after the filesystem) MUST be
Pages' built-in fallback: the deployment MUST NOT ship a `_redirects` file or a
top-level `404.html`, because Pages applies `_redirects` even when a static asset
matches and a catch-all rule would serve `index.html` for `/assets/*`. The file MUST stay
within 100 rules and 2000 characters per line. The copy step MUST copy exactly
the files in `apps/portal/cloudflare` into `dist`. `apps/portal/vercel.json` is
a fallback for a repointed Vercel Root Directory and is not bound by this clause
(see `docs/ops/SELFHOST_WEB.md` §2).

**Falsified by:** changing one header value, CSP directive, path or rewrite in one
host without the other, adding a header that exists in only one file, or a copy
step that drops or adds a routing file, or a `_redirects` file or top-level
`404.html` in the Pages output, while the portal test run stays green.

**Why:** the self-hosted Pages deployment and the Vercel deployment must not
silently serve different security headers. A dropped CSP directive or an
unexpected `frame-ancestors` change is a security regression with no visible
symptom.

**Enforced by:** gate `[21]` of `scripts/ci-local-gates.sh` (the portal Vitest
shards run) through
`apps/portal/src/tests/deploy/pages-headers-parity.test.ts`.

### INV-SEC-049 — The Pages `/api` handler MUST forward credentials and CSRF signals unchanged and MUST NOT forward the portal Host

**Applies to:** `apps/portal/functions/api/[[path]].ts` and
`apps/portal/src/lib/bff/api-proxy.ts`.

**Normative:** The same-origin `/api` handler MUST forward the path and query
unchanged to `BACKEND_ORIGIN`, which MUST be an `https` origin with no path (or
plain `http` to loopback for local development). It MUST forward `Cookie`,
`Origin`, the `Sec-Fetch-*` headers and the CSRF header unchanged, MUST NOT
forward the portal `Host` (the upstream URL carries the backend host and the
portal host travels in `X-Forwarded-Host`), MUST NOT follow redirects, and MUST
return the upstream `Set-Cookie` headers unchanged. When `BACKEND_ORIGIN` is
missing or unsafe it MUST answer `503` without an upstream call, and a path
outside `/api` MUST answer `404` without an upstream call.

**Falsified by:** forwarding the portal `Host`, dropping `Cookie`, `Origin` or the
CSRF header, following redirects, falling back to a default backend when the
origin is unset, or stripping the `/api` prefix, while the portal test run stays
green.

**Why:** the BFF session (ADR-005) and its CSRF/Origin checks run in the backend.
Any rewrite of those headers either breaks them or lets a cross-site request
through with a different identity.

**Enforced by:** gate `[21]` of `scripts/ci-local-gates.sh` (the portal Vitest
shards run) through `apps/portal/src/tests/deploy/pages-api-proxy.test.ts`.

### INV-SEC-050 — The Pages `/api` handler MUST strip client-supplied forwarding headers and MUST vouch for one client address, from the Cloudflare edge header only

**Applies to:** `apps/portal/src/lib/bff/api-proxy.ts` and
`apps/portal/functions/api/[[path]].ts`.

**Normative:** The handler MUST NOT forward any request header that carries a
client address or forwarding chain supplied by the client, including
`Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Proto`,
`X-Forwarded-Port`, `X-Forwarded-Server`, `X-Real-IP`, `X-Client-IP`,
`True-Client-IP`, `X-Vercel-Forwarded-For`, `CF-Connecting-IP` and
`CF-Connecting-IPv6`. It MUST set `X-Forwarded-For` to exactly one address: the
value of `CF-Connecting-IP` when that value is a well-formed IPv4 or IPv6
address (IPv4 in canonical dotted-quad form, with no leading-zero octet, which
octal-reading parsers would map to a different address), and no `X-Forwarded-For`
otherwise. `X-Forwarded-Host` and
`X-Forwarded-Proto` are set by the handler from the incoming request only.
`Cookie`, `Origin`, `Sec-Fetch-*` and the CSRF header are unaffected.

**Falsified by:** forwarding a client-supplied `X-Forwarded-For`, `X-Real-IP` or
`Forwarded` value to the backend, sending a comma-separated or malformed
`X-Forwarded-For`, or taking the client address from any header other than
`CF-Connecting-IP`, while the portal test run stays green.

**Why:** the backend trusts one proxy hop (`backend/src/app-setup.ts`,
`trust proxy` = 1) and keys its rate limiter and request log on `req.ip`. A
client that controls that header chooses its own rate-limit bucket and its own
logged address.

**Enforced by:** gate `[21]` of `scripts/ci-local-gates.sh` (the portal Vitest
shards run) through `apps/portal/src/tests/deploy/pages-api-proxy.test.ts`.

### INV-VERIFY-083 — Every path a product declaration names MUST resolve at HEAD

**Applies to:** `docs/product/PRODUCT_DEVELOPMENT_TASKS.json`,
`docs/product/PRODUCT_TASK_BOUNDARIES.json`, and the closed v1/v2 decoder that reads
them (`scripts/masterpiece/product_compact.py`)

**Normative:** Every read path a product task or package boundary declares (its
`input_paths`, a boundary `source`, its trace and acceptance verification references,
and its generated-contract catalogue) MUST be a tracked file at `HEAD`. Every write
path MUST NOT name a directory at `HEAD`, and its parent directory MUST be tracked at
`HEAD`. A glob or any non-exact path MUST be refused. The check MUST read tracked state
from `HEAD` and never the working tree, MUST fail closed when a catalogue is unreadable,
malformed or empty, and MUST name the task or package id of each failing path. The only
exemption is the closed pair `scripts/masterpiece/graph_generated.py` and
`scripts/masterpiece/graph_product_generated.py`, removed with the engineering graph
(INV-VERIFY-052, retired); both catalogues are content-bound to the Blueprint
reconciliation manifest, so they are not edited outside the governed rebind. Any other
missing path still fails.

**Falsified by:** a declared read path absent from `HEAD` while the check exits zero;
a glob that passes; an uncommitted file accepted as present; an empty, unreadable or
malformed catalogue that passes; or a write path naming an existing directory, or
placed in a directory absent from `HEAD`, that passes.

**Why:** Three PRs on 2026-11-06 (#375, #376 and the transport helper) deleted or
renamed a file that a product declaration still named. The graph refused only later,
with `unresolved source/input`, far from the cause. On `dev` at the time, the path
`apps/portal/src/pages/analytics/AnalyticsDashboard.tsx` was still declared by 30
entries; PR #376 removes it.

**Enforced by:** gate `[67]`, `scripts/check-declared-paths-exist.py` (exit 1 names each
missing path with its task or package id; exit 2 when an input cannot be trusted), and
`scripts/masterpiece/test_declared_paths_exist.py`, whose seventeen fixture proofs run the
gate's own `check()` and `main()` against real temporary git repositories. That suite is
wired in gate `[67]` with a floor of 17, and it carries the graph-proof marker so the
PR graph-proof selector discovers it.

### INV-VERIFY-087 — A graph viewer shutdown MUST end within a fixed bound even while it heartbeats

**RETIRED** on 2026-11-29 with the engineering graph it belonged to; see the
owner direction recorded under INV-VERIFY-052. The graph check worker and its
dashboard viewer no longer exist, so this clause has no normative content and no
enforcement. Its id is never reused.

### INV-VERIFY-085 — The roles E2E static verification MUST run in the local CI gate

**Applies to:** `apps/portal/e2e/roles/**`, `apps/portal/e2e/seed/**`,
`apps/portal/e2e/harness.check.ts`, `apps/portal/e2e/global-setup.check.ts`, and the
`e2e:roles:verify` script in `apps/portal/package.json` (check, typecheck and lint of
the roles E2E suite), and `scripts/ci-local-gates.sh`.

**Normative:** `pnpm --filter @brightpath/portal e2e:roles:verify` MUST run inside
`scripts/ci-local-gates.sh` with the loopback Supabase environment (`VITE_SUPABASE_URL`
at `http://127.0.0.1:54321`, the non-secret placeholder publishable key, and
`VITE_SUPABASE_PROJECT_ID=local`). Its exit status MUST fail the build when non-zero,
and the gate MUST assert a floor on the number of checks it ran, so an emptied check
suite cannot pass.

**Falsified by:** a CI gate run that does not execute `e2e:roles:verify`; a non-zero
verify exit that leaves the gate green; or a check suite that reports fewer tests than
the floor while the gate passes.

**Why:** `e2e:roles:verify` (check, typecheck and lint of the roles E2E suite) was run
by no gate and no workflow, so the roles E2E static checks could rot silently. Its
`harness.check.ts` needs the same loopback Supabase environment as the PWA gate.

**Enforced by:** gate `[70]` in `scripts/ci-local-gates.sh`, which runs
`e2e:roles:verify` with that environment and fails on a non-zero exit or a check count
below its floor.

### INV-SEC-053 — Local tooling and E2E MUST NOT target a hosted or production Supabase project unless the owner opts in

**Applies to:** `apps/portal/playwright.config.ts`, `apps/portal/e2e/supabase-target.ts`,
`scripts/supabase-target-guard.mjs`, and the tools that call Supabase with a
service-role key: `scripts/verify_rpc.mjs`, `scripts/setup_admin_dashboard.mjs`
and `scripts/check_db_config.cjs`.

**Normative:**

1. No hosted default. With no Supabase URL, the E2E run and each tool MUST use the
   local stack (`http://127.0.0.1:54321`). No listed file MUST name a hosted project
   URL, a project reference or a publishable key as a fallback value.
2. Loopback only without the opt-in. A URL MUST be accepted without the opt-in only
   when its host is `127.0.0.1`, `localhost` or `[::1]`. Any other host MUST be
   refused unless `ALLOW_HOSTED_SUPABASE_TARGET` is exactly `true`.
3. Production is never a target. A URL whose host contains the production project
   reference MUST be refused whatever the opt-in says; there is no override.
4. Refuse, do not invent. A missing or unparseable URL, and an E2E run without a
   publishable key, MUST be refused with a `REFUSED:` message. No key is generated.
5. Guard before network. A tool MUST run the guard before it imports a client library
   or creates a client, so a refused run sends no request.

**Falsified by:** a hosted URL, project reference or key literal as a default in
any file listed under Applies to; a hosted URL accepted without
`ALLOW_HOSTED_SUPABASE_TARGET=true`; the production reference accepted with the
opt-in; a listed tool that creates a client before the guard runs.

**Why:** the Supabase service-role tools write tenants and change user roles, and
the E2E run signs in as test users. The old defaults pointed a bare command at the
production project, so a non-local target must be an explicit, owner-approved choice.

**Enforced by:** gate `[19b]` of `scripts/ci-local-gates.sh`, which runs
`scripts/supabase-target-guard.test.mjs` and `apps/portal/e2e/supabase-target.check.ts`.

### INV-SEC-054 — The portal MUST NOT initialise browser telemetry or offer third-party monitoring configuration (LB-26 / OWNER-TELEMETRY-001, Option A)

**Applies to:** `apps/portal/src/**` (excluding tests), `apps/portal/package.json`,
`vercel.json`, `apps/portal/vercel.json`, `apps/portal/cloudflare/_headers`,
`apps/portal/src/lib/security/cspPolicy.ts` and `scripts/check-portal-csp.mjs`.

**Normative:**

1. No portal source file MUST import or dynamically import `posthog-js`,
   `@sentry/*`, `logrocket`, `@datadog/browser-rum` or `@bugsnag/*`, and the
   entry point MUST NOT initialise PostHog, Sentry or the web-vitals reporter.
2. No portal source file MUST read a `window.Sentry` global, the `VITE_SENTRY_DSN`
   variable, or name a monitoring configuration (`monitoring_config`,
   `MonitoringSettings`).
3. No CSP source in `vercel.json`, `apps/portal/vercel.json`,
   `apps/portal/cloudflare/_headers` or the in-app policy MUST name
   `posthog.com`, `sentry.io` or `ingest.sentry`, and every header file that
   ships a CSP MUST be free of those hosts.

**Falsified by:** a PostHog or Sentry host in any CSP source; `import posthog from
'posthog-js'` in `main.tsx`; a `window.Sentry.captureException` sink in
`lib/logger.ts`; a Settings tab that stores a Sentry, LogRocket, Datadog or
Bugsnag DSN.

**Why:** The owner decided browser telemetry is off (LB-26 / OWNER-TELEMETRY-001,
Option A). A residual host allowance, SDK import or DSN field keeps a live
egress path and implies a third-party data flow that has not been approved.

**Enforced by:** `apps/portal/src/tests/security/telemetry-off.test.ts`, run by
gate `[21]` of `scripts/ci-local-gates.sh` through the portal Vitest shards, and
gate `[29]`, which runs `scripts/check-portal-csp.mjs` and fails on telemetry
hosts in every header file. The readiness-scan telemetry-off behaviour (no
Sentry recommendation when telemetry is off) is executed by
`scripts/cto-readiness-error-tracking.test.mjs`, registered with `run_proof` in
`.github/workflows/workflow-guard-tests.yml`.

### INV-SEC-056 — `/logs/errors` MUST redact bearer tokens, JWT-shaped strings, token-like URL parameters and email addresses before it persists a report

**Applies to:** `backend/src/logs/logs.controller.ts` and
`backend/src/common/log-redaction.util.ts`.

**Normative:** Every text value of a frontend error report (the message, the
stack trace and each string inside its metadata or context) MUST pass the
log-redaction scrub before it is written to `error_logs`. The scrub MUST replace
email addresses, `Bearer <token>` credentials and JWT-shaped strings (three
base64url segments whose first segment begins `eyJ`). The scrub MUST also replace
the value of any token-like parameter in a URL query or fragment (`token`,
`code`, `state`, `access_token`, `refresh_token`, `id_token`, `code_verifier`,
`otp`, `key`, `secret`, `signature`, `sig`, `password`, `client_secret`,
`api_key`, `apikey`), keeping the key and writing `[redacted]`, whether or not
the value is JWT-shaped. The persisted value MUST NOT retain the original secret.

**Falsified by:** an insert whose `error_message`, `error_stack` or `context`
contains a raw email address, a `Bearer` token, a JWT-shaped string, or a
token-like URL parameter value (for example `?token=abc&code=xyz#access_token=...`).

**Why:** The browser error reporter sends its error text to this endpoint, and
stack traces and messages routinely carry request headers, query strings and
user identifiers. `error_logs` is kept for support review, so a secret written
there escapes the access controls of its authoritative store (see INV-SEC-005).

**Enforced by:** `backend/src/common/log-redaction.util.spec.ts` and
`backend/src/logs/logs-error-scrub.spec.ts`, run by the canonical backend Jest suite.

### INV-DATA-006 — A partial update to a stored JSON object MUST merge the keys it owns

**Applies to:** backend

**Normative:** A write that changes some keys of a stored JSON object MUST read
the stored object and merge the supplied keys over it. It MUST NOT replace the
whole column with the supplied value, because keys owned by other writers and
acceptance records would be erased. A stored value that is not a JSON object
MUST NOT be merged into; the merge treats it as no keys to preserve, and the
supplied keys still override by name.

**Falsified by:** a change to one key of a stored object (for example one consent
category) that removes a key the write did not supply (for example a photo consent
or an acceptance timestamp) from the persisted row.

**Why:** Prisma JSON columns are overwritten by the literal value on update. A
single consent change erased recorded acceptance timestamps, which are legally
relevant records.

**Enforced by:** `backend/src/users/users-profile-consents.spec.ts`, which seeds a
stored consent object with keys the write does not supply and asserts they survive
`UsersProfileService.updateProfileConsents`; and
`backend/src/users/users-consent-and-scope-convergence.spec.ts`, which asserts a
recorded terms acceptance date is not replaced by a later consent write.

### INV-DATA-008 — A write that changes a stored derived field's source MUST recompute the derived field in the same write

**Applies to:** backend

**Normative:** A write that changes a value from which a stored derived field is
computed (marks, a maximum, the tenant scale, or the letter from which points are
derived) MUST store that derived field recomputed from the post-write source, under
the tenant's current scale, in the same write. It MUST NOT keep the derived value of
the source it replaced. A value the caller supplies explicitly MUST be stored as
given. A derived value the caller omits MAY instead be stored as null when every
reader derives it from its source (grade `points` are stored as supplied or null,
exactly as the create path stores them, and readers derive them from the letter).

**Falsified by:** a bulk re-save of an existing grade that changes
`marks_obtained` from 40 to 95 while `letter_grade` still holds the letter of 40
(`D`) and `points` still holds the points of that letter.

**Why:** the bulk update arm wrote only the caller-supplied letter, which a re-save
usually omits, so the stored official letter contradicted the stored marks. The
stats read path trusts a stored letter and computes one only when the column is
null, so the stale letter was never corrected.

**Enforced by:** `backend/src/grades/grades-bulk-upsert.spec.ts`, which re-saves an
existing grade with changed marks and asserts the stored letter and points change,
and asserts the tenant grade scale sets the letter.

### INV-DATA-009 — A write that restores a soft-deleted record MUST clear the verification stamp the record held

**Applies to:** backend

**Normative:** A write that clears `deleted_at` on a soft-deleted verified record
and changes its content MUST clear the record's verification stamp (`verified_by`,
`verified_at`) in that same write, so the restored row is never presented as the
verified content it no longer is. A live verified record MUST NOT be changed by a
write that restores or re-saves it; that write is refused before it touches the row.

**Falsified by:** a bulk re-save that restores a soft-deleted verified grade with
changed marks and leaves `verified_at` set.

**Why:** the bulk upsert revived a deleted, verified grade with 90 marks while it
kept the verifier stamp from the 60-mark record, so an official record showed an
approval for marks no verifier had approved.

**Enforced by:** `backend/src/grades/grades-bulk-upsert.spec.ts`, which restores a
verified tombstone with changed marks and asserts the stamp is cleared, and
`backend/src/grades/grades-verified-lock.helper.spec.ts`, which asserts a live
verified grade in the batch is refused before any write.

### INV-DATA-007 — A re-save of a stored grade MUST recompute its letter and MUST NOT carry a verifier stamp across a tombstone restore

**Applies to:** backend, the single-record grade upsert (`grade-upsert-one.helper.ts`, `upsertOneGrade`). The PATCH path, the create-or-restore path and the bulk upsert path are not governed by this clause until their own enforcement is recorded here.

**Normative:** A write that re-saves an existing grade with new marks MUST store the letter grade the caller supplied, or otherwise the letter the tenant scale gives those marks, and MUST NOT keep the letter stored before. Points MUST be stored as supplied, or null when not supplied, exactly as the create path stores them; a re-save MUST NOT keep an earlier points value the caller did not send. A write that restores a soft-deleted grade MUST clear the verifier stamp on the tombstone (`verified_by`, `verified_at`), because a restored grade is a new, unverified record.

**Falsified by:** a single-record re-save that changes marks while the stored letter grade keeps its old value, or while the points keep a value the caller did not send; a restore of a verified tombstone that returns with changed marks and the original verifier stamp.

**Why:** a re-saved grade kept a stale letter and points, and a restored tombstone kept its verifier attribution after its marks changed. Both are official-record integrity failures.

**Enforced by:** `backend/src/grades/grade-upsert-one.helper.spec.ts`.

### INV-DATA-011 — A grade write's audit action MUST name the action the write performed

**Applies to:** backend

**Normative:** An audit record for a grade save MUST carry `CREATE` only when the
write inserted a new grade row, and `UPDATE` when it changed an existing row,
including a restored soft-deleted row. The action MUST be derived from the write
itself on the single, bulk and create (createOrRestore) save paths, never from
the call site, and the record MUST be written after the save's transaction
commits. A correction of an existing grade MUST NOT be recorded as a creation,
because the audit trail of an official grade record states what happened.

**Falsified by:** a correction of an existing grade, through the single upsert,
the bulk upsert or the create path, recorded with action `CREATE`; or a restored
tombstone recorded with action `CREATE`.

**Why:** The grade audit helper recorded every persisted row as `CREATE`, so the
trail of an official record stated that each correction was a new entry. The
create path wrote its grade with no action derived from the write at all.

**Enforced by:** `backend/src/grades/grades-upsert-audit.spec.ts` (a correction on
either path is audited `UPDATE`; a new row stays `CREATE`; a mixed or duplicate-slot
batch is audited row by row; createOrRestore reports `UPDATE` for a restored tombstone
and `CREATE` for a new row).

### INV-SEC-058 — A forced-password-change acknowledgement MUST write the credential only while a change is pending

**Applies to:** backend

**Normative:** The route that acknowledges a forced password rotation
(`POST /users/me/password-changed`) MUST read the caller's
`profiles.must_change_password` flag before it writes the Auth credential, and
MUST refuse with a closed error code and no credential write unless the flag is
set. The route is exempt from the forced-change guard so that a flagged user can
clear the flag; that exemption MUST NOT make it a general password change for an
account with no forced change pending.

**Falsified by:** a live authenticated session whose `must_change_password` is
false replacing its Auth password through the acknowledgement route.

**Why:** Without the flag check, the forced-change exemption lets any signed-in
session rotate its own credential through this route. The controller documents
the route's only purpose as acknowledging a forced rotation.

**Enforced by:** `backend/src/users/users-password-changed.spec.ts` (refusal and no
credential write when no change is pending), with the pending-path behaviour
covered by `backend/src/users/users.controller.spec.ts`.


### INV-SEC-057 — Development-only behaviour MUST require an explicit development or test environment

**Applies to:** backend (every branch that enables behaviour reserved for local
development or automated tests)

**Normative:** Behaviour reserved for development or tests MUST run only when
`NODE_ENV` is exactly `development` or `test`, decided by
`isExplicitDevelopmentOrTest` (`backend/src/common/runtime-environment.ts`).
That behaviour includes:
- echoing a verification code in a response;
- self-assigning roles;
- purging test data;
- simulating an email or SMS as delivered;
- honouring a localhost credentialed origin;
- returning internal 500 detail;
- relaxed passkey origins;
- skipping SMS dispatch governance;
- leaving the release-restricted runtime (Swagger and other development
  surfaces).

An unset, empty, differently-cased, whitespace-padded or unrecognised value
MUST behave as production. Environment validation MUST NOT default `NODE_ENV`,
because `@nestjs/config` writes validated values back into `process.env`, and a
default would turn an unset environment into development mode.

**Falsified by:** a `NODE_ENV !== 'production'` or `NODE_ENV === 'production'`
test that decides one of the behaviours above; a default for `NODE_ENV` in
`validateAppEnv`; a boot with `NODE_ENV` unset after which `process.env.NODE_ENV`
is `development`, the dev role route grants a role, or a generate response
carries the code.

**Why:** The schema defaulted `NODE_ENV` to `development`, and the config module
wrote that default into `process.env`. Any deployment that forgot `NODE_ENV`
therefore let every authenticated user self-assign tenant `admin` through
`POST /auth/dev/assign-role`, and echoed email verification codes in the
anonymous generate response. INV-SEC-037 covers only destructive edge
utilities.

**Enforced by:** `backend/src/common/runtime-environment.fail-closed.spec.ts`
(real `validateAppEnv` plus the `@nestjs/config` write-back with `NODE_ENV`
unset: no development write-back, dev role route 403, no echoed code, email
non-delivery, release-restricted runtime; exact-match truth table);
`backend/src/app-env-validation.spec.ts` (no `NODE_ENV` default).

### INV-SEC-102 — A development-only route MUST be absent from the build unless explicitly enabled in a non-release-restricted runtime

**Applies to:** backend (every controller or route that exists only for local
development or tests: self-assigning roles, purging test data, seeding,
simulating)

**Normative:** Such a route MUST NOT be registered by default. Its controller is
listed in the module only when an explicit opt-in flag is exactly `true` AND
`isExplicitDevelopmentOrTest` holds AND `isReleaseRestrictedRuntime` is false,
decided at module-definition time. Otherwise the route answers 404 through the
mounted application, never a 403 from the handler. A handler-level `NODE_ENV`
check is defence in depth only, not the control. For `POST /auth/dev/assign-role`
the flag is `AUTH_DEV_ROLE_ROUTE_ENABLED` (`authDevRoleRouteRegistered`); when
registered it still requires an authenticated caller and refuses platform and
operator roles.

**Falsified by:** a development or test `NODE_ENV` with the flag unset, `false`
or `1` answering anything but 404 on `POST /api/v1/auth/dev/assign-role`; a
production, unset, staging, `VERCEL` or `VERCEL_ENV` runtime with the flag set
not answering 404; the route, with the flag set in development, accepting an
unauthenticated caller or assigning `platform_admin`, `super_admin` or `vendor`.

**Why:** The dev controller was listed in `AuthModule` in every build and gated
only by a runtime `NODE_ENV` check, so any staging or preview box running with a
development or test mode let every authenticated user self-assign `owner` or
`admin` (white-box attack plan finding F6, AUTH-010). Absence by construction
leaves nothing to reach.

**Enforced by:** `backend/src/auth/auth-dev-registration.spec.ts` (real
`AuthModule` controller list in an isolated registry, mounted application,
404/401/400/201 matrix; the registration decision in `auth-dev-config.helper.ts`
is exercised through it). Known open site: `DELETE /admin/test-data/cleanup`
(`admin.controller.ts`) is still gated by a handler check only.

### INV-SEC-104 — Token validation MUST default to JWKS-only; legacy HS256 is an explicit non-release opt-in

**Applies to:** backend (`AUTH_JWKS_VALIDATION`, `jwksValidationMode`,
`admittedLegacyHs256Secret`, `assertJwksValidationPermitted`)

**Normative:** An unset or empty `AUTH_JWKS_VALIDATION` MUST mean `enforce`: the
shared `SUPABASE_JWT_SECRET` is then never a verification key. `dual` is an
explicit opt-in that MAY admit the legacy HS256 secret only outside a
release-restricted runtime (`isReleaseRestrictedRuntime`). A release-restricted
runtime configured with any mode other than `enforce` MUST refuse to boot, and
MUST admit no HS256 secret even if that check were bypassed. An RS256 or ES256
public key MUST NEVER verify an HS256 token in any mode.

**Falsified by:** a token signed HS256 with the configured secret verifying with
the variable unset; a production, unset-`NODE_ENV` or Vercel runtime booting with
`dual`; an HS256 token signed with a JWKS public key's PEM or DER bytes verifying
in any mode.

**Why:** The helper's own text retired the shared secret as a signing input on
2026-11-24, but the code default stayed `dual`, so any deployment that forgot the
variable accepted a forged HS256 token for any user whenever the secret was
configured (attack plan F4 / AUTH-006).

**Enforced by:** `backend/src/auth/jwks-enforce-default.f4.spec.ts` (default
refuses; explicit dual accepts only in a non-restricted runtime; restricted
runtime plus dual fails boot and per token; algorithm confusion refused in every
mode); `backend/src/auth/jwks-validation-flag.helper.spec.ts`;
`backend/src/app-env-validation.spec.ts` (the boot check
`assertJwksValidationPermitted` in `app-env-validation.ts` refuses dual in a
release runtime).

### INV-SEC-103 — A destructive development-only route MUST be absent from the build unless explicitly enabled in a non-release-restricted runtime

**Applies to:** backend (`DELETE /admin/test-data/cleanup`, and any controller or
route that exists only for local development or tests and deletes or rewrites
tenant data)

**Normative:** Such a route MUST NOT be registered by default. Its controller is
listed in its module only when an explicit opt-in flag is exactly `true` AND
`isExplicitDevelopmentOrTest` holds AND `isReleaseRestrictedRuntime` is false,
decided at module-definition time. Otherwise the route answers 404 through the
mounted application, never a 403 from the handler. The OpenAPI contract retains
the released operation as deprecated, documenting the default 404 without
registering a controller or enabling the route. A handler-level `NODE_ENV`
check is defence in depth only. For
`DELETE /admin/test-data/cleanup` the flag is `ADMIN_TEST_DATA_CLEANUP_ENABLED`
(`adminTestDataRouteRegistered`). When registered it still requires an
authenticated caller holding `admin`, and every delete is predicated on the
caller's own `tenant_id`; the request carries no tenant input.

**Falsified by:** a development or test `NODE_ENV` with the flag unset, `false`
or `1` answering anything but 404 on `DELETE /api/v1/admin/test-data/cleanup`; a
production, unset, staging, `VERCEL` or `VERCEL_ENV` runtime with the flag set
not answering 404; the route, with the flag set in development, accepting an
unauthenticated or tenantless caller, or a tenant A caller removing any tenant B
grade, attendance or invoice row.

**Why:** The controller method was listed in `AdminModule` in every build and
gated only by a runtime `NODE_ENV` check, so a staging or preview deployment run
in a development or test mode (including on Vercel) exposed a hard delete of
grades, attendance and invoices to any `admin` (white-box attack plan finding
SEC-017, the sibling of F6/AUTH-010). Absence by construction leaves nothing to
reach.

**Enforced by:** `backend/src/admin/admin-test-data-registration.spec.ts` (real
`AdminModule` controller list in an isolated registry, mounted application,
404/401/403/200 matrix with a two-tenant row double, deprecated contract retained
without registering the route).

**Implementation:** `backend/src/admin/admin-test-data-config.helper.ts` makes
the registration decision; `backend/src/admin/admin.module.ts` conditionally
lists the controller. These implementation files are not enforcement evidence.


### INV-SEC-061 — A subject-addressed authentication action MUST act on and report only the authenticated subject

**Applies to:** backend (every route that takes a subject identifier in its path
or body and records an authentication proof or step-up for that subject)

**Normative:** Such a route MUST refuse any subject identifier other than the
authenticated caller's own subject, and MUST NOT record the caller's proof and
report success for a different subject. The write target and the reported
subject MUST both be the authenticated `sub`.

**Falsified by:** a re-authentication route that ignores its `:userId` path
parameter, records the caller's proof and returns `success: true` for
`/identity/<other-user>/reauth`.

**Why:** The identity re-authentication route declared its `:userId` parameter
as unused. A caller could post a fresh password proof for themselves while the
response claimed success for another user id, so the client could not tell which
subject had actually been re-authenticated.

**Enforced by:** `backend/src/auth/auth-identity.controller.spec.ts` (the
refusal of a foreign `:userId` and the caller-bound write), with
`backend/src/auth/auth-reauth.integration.spec.ts` and
`backend/src/auth/auth.integration.spec.ts` exercising the self-addressed path.

### INV-SEC-063 — Clinical free text on a learner intake path MUST go to the encrypted medical record

**Applies to:** backend (every creation path that accepts medical or clinical
free text for a learner: CSV bulk import, legacy import, and forms)

**Normative:** Medical or clinical free text supplied on any learner intake path
MUST be written to the encrypted medical record store. It MUST NOT be written to
a plaintext learner column such as `students.special_needs`. Each intake path
MUST map its medical field to the same encrypted field the canonical creation
path uses.

**Falsified by:** an intake path that writes a medical value into a plaintext
learner column, or maps the same datum to a different field than the canonical
path.

**Why:** the CSV create wrote the medical text into a plaintext column, while the
legacy import routed the same text to the encrypted record. Two intake paths for
the same datum must not disagree about where it is stored.

**Enforced by:** `backend/src/students/students-create-with-profile-medical.spec.ts`

### INV-SEC-059 — An impersonation session MUST re-verify the impersonating actor's authority on every effective request

**Applies to:** backend

**Normative:** An impersonation session is an opaque server-stored credential
bound to an actor and a target. Every effective request that resolves it MUST,
before it writes its audit row or admits the request, re-read the actor's
`user_roles` rows and require an impersonation-authorizing grant that covers the
target: an `admin` or `owner` row of the session's tenant whose `organization_id`
is NULL or equals the target's school, or a tenant-less, organization-less
`platform_admin` row. The target's lifecycle state (INV-SEC-012) MUST be checked
on the same request. A request that lacks the grant MUST be refused with the same
closed response as an inactive session.

**Falsified by:** an effective request that admits an impersonation session whose
impersonating admin holds no admin/owner or platform role row (a demoted admin, or
a row in another tenant or school), or that writes its audit row before that check.

**Why:** the start path checks the admin's role once. A session lived until it
expired or ended, so an admin demoted, or moved to another school, kept acting as
the target after losing the authority that opened the session.

**Enforced by:** `backend/src/auth/impersonation-lifecycle-authority.spec.ts`
(refusal after demotion, a row in another tenant, and a row for another school;
the covering row still admitted) and `backend/src/auth/impersonation-context.helper.spec.ts`.

### INV-SEC-060 — A user-supplied value interpolated into an outbound HTML email MUST be escaped

**Applies to:** backend

**Normative:** A stored or user-supplied value (a display name, a message, a title)
interpolated into an HTML email body MUST pass through `escapeHtml`
(`backend/src/common/escape-html.ts`) before it enters the markup, so the recipient
receives it as text.

**Falsified by:** a template interpolation of a stored `full_name` (or another
user-supplied field) into an email `html` body without `escapeHtml`, such as the
resume-signup email before this clause.

**Why:** the resume-signup email interpolated `full_name` raw. Whether that is
exploitable depends on the writer of `full_name`, which lies outside `backend/src`;
an escape at the sink removes that dependency.

**Enforced by:** `backend/src/auth/signup-intents-resume-email.spec.ts` (markup is
sent as escaped text, and an ordinary name stays readable).

### INV-SEC-088 — Every end of a native-bound session MUST write exactly one custody event in the same transaction

**Applies to:** backend, database

**Normative:** A native-bound session is a `user_sessions` row that has a
`native_session_revocations` row. Every code path that ends one (sets
`is_active = false` or `ended_at`) MUST, in the same database transaction as
that update, append exactly one row to `native_session_custody_events` for
that session, carrying the session id, the session's own tenant and user, an
outcome, the time and an actor class from the table's closed set
(`NATIVE_SESSION_HOLDER`, `CAPABILITY_PRESENTER`, `SESSION_OWNER`,
`TENANT_ADMINISTRATOR`, `SERVER_POLICY`, `IDENTITY_PROVIDER`). If the event
cannot be written, the end MUST NOT commit. Re-ending an ended session MUST
NOT write a second row. A session that is not native-bound MUST NOT get a row
from these paths. No row or log line may hold a token, a capability or a
capability digest. The actor class is how the caller proved itself, never a
role label and never authority.

**Falsified by:** any route or helper that ends a native-bound session and
commits with zero custody rows, two rows, or a row written outside the
ending transaction (an injected failure after the row leaves the session
ended or the row present); an actor class outside the closed set accepted by
the database.

**Why:** ADR-012 F18 and threat T11 (insider revoke). The 2026-11-28
verification found the security console routes ending native-bound sessions
with no custody row.

**Enforced by:** `backend/src/auth/adr012-f18-custody-audit.repo-contract.test.ts`
(whole-chain PGlite falsifier, gate [84]): the native routes, the security
console routes, the bulk paths, the replay, rollback and portal-only cases
and the actor CHECKs; `backend/src/auth/native-custody-session-end.helper.spec.ts`
(statement shape and transaction order, canonical mount).

### INV-SEC-090 — A credential recovery or change MUST end every session of the identity before the credential is written

**Applies to:** backend, database

**Normative:** A credential recovery or credential change MUST end every session of the identity on every store the platform authenticates from (BFF sessions; bearer sessions through an identity-wide cutoff on the session's authentication time; provider sessions), fence them before the credential is written, and keep the session the recovered user opens afterwards. A failed provider revoke is owed by the fence and reconciled, never dropped.

**Falsified by:** a recovery or credential change that writes the credential while any BFF, bearer or provider session of the identity remains usable; a recovery or change whose fence rolls back while the credential write still commits; a recovery that ends the session the recovered user opens afterwards; a failed provider revoke that is dropped instead of reconciled.

**Why:** Feature 42 FR-016 and feature 05 FR-003. The 2026-11-28 recovery-revocation verification (`docs/evidence/recovery-revocation-20261128.md`) found recovery and password change ending only the BFF sessions, leaving bearer and provider sessions of the same identity usable after the credential had been replaced.

**Enforced by:** `backend/src/security/fr-016-password-change-fenced.spec.ts` (the password-change fence commits before the credential write and rolls back as a unit); `backend/src/auth/web-ceremonies/fr-016-recovery-revokes-every-session-store.spec.ts` (the recovery ceremony wires the bearer cutoff to `revokeAllUserSessions` for the recovering principal); `backend/src/auth/web-ceremonies/fr-016-recovery-revocation.pglite.repo-contract.test.ts` (whole-chain PGlite proof of the BFF, bearer and custody writes and the surviving recovered session).

### INV-SEC-091 — The published security.txt MUST stay valid, with one Expires field at least 60 days ahead

**Applies to:** `apps/portal/public/.well-known/security.txt` and any other published `security.txt`.

**Normative:** A published `security.txt` MUST carry exactly one `Expires` field holding an RFC 3339 date-time at
least 60 days after the moment the check runs, and at least one non-empty `Contact` field (RFC 9116 section 2.5.3).
A hand-written file MUST be checked mechanically, because no generator renews it.

**Falsified by:** a published `security.txt` with no `Expires` field, with two, with a value that is not an RFC 3339
date-time, with fewer than 60 days left, or with no non-empty `Contact` field, while the gate passes.

**Why:** RFC 9116 section 2.5.5 makes `Expires` mandatory; a lapsed file tells researchers the disclosure contact is
stale. The 2026-11-29 operations-gap review found the portal file hand-written with `Expires: 2026-12-31` (31 days
left) and no check of any kind.

**Enforced by:** gate `[95]` of `scripts/ci-local-gates.sh`, which runs `scripts/check-security-txt-expiry.mjs`
and `scripts/check-security-txt-expiry.test.mjs` (at least 8 tests, including missing, duplicate, malformed and
near-expiry values). The first invocation runs `--selftest` (INV-VERIFY-001): temp-dir fixtures under an injected
clock that it must reject (expired, 59 days left, no/commented/duplicate/malformed `Expires`, no or empty
`Contact`) and clean files it must accept.


### INV-SEC-100 — An MFA backup code MUST carry at least 80 bits and be stored only as a keyed digest

**Applies to:** backend (`public.mfa_backup_codes` and the older `public.backup_codes`; AUTH-001 / F1 of the
2026-12-03 auth-session attack plan).

**Normative:** A backup code MUST be at least 80 bits from a CSPRNG. Only an HMAC-SHA-256 under the dedicated server
key `MFA_BACKUP_CODE_HMAC_KEY`, bound to the user id, MAY be stored; it MUST be compared in constant time and the code
MUST be single use. The key is read from configuration by name with no default in code, and with it unset or shorter
than 32 characters codes MUST NOT be issued or verified. Wrong attempts MUST be budgeted per user, charged before the
comparison, and past the budget even the right code MUST be refused. A bare or unsalted hash of a code MUST NOT be
stored, and a row issued under an older scheme MUST NOT verify (the migration marks it used and keeps the row).

**Falsified by:** a stored `code_hash` equal to the SHA-256 of any form of the code; a code under 80 bits; a
verification that succeeds with the key unset, with a legacy 8-hex code, or a second time for one code; a sixth wrong
attempt in the window that is still answered as an ordinary mismatch, or a correct code accepted after the budget is
spent.

**Why:** The earlier 32-bit unsalted SHA-256 let anyone holding a copy of the table hash all 2^32 values once and read
every code of every user; each cracked code is a full second-factor bypass. Online guessing was never the risk, the
stored column was.

**Enforced by:** `backend/src/security/mfa-backup-code-hardening.spec.ts` and
`backend/src/security/security-mfa-backup-codes.service.spec.ts` and
supabase/migrations/tests/retire_legacy_mfa_backup_codes.test.mjs, a required file whose
suite the migration regression gate `[17]` runs.

### INV-SEC-108 — A principal holding a verified second factor MUST complete it before the session is admitted

**Applies to:** backend (`decideMfaPolicy`, the request authorization snapshot)

**Normative:** A principal for whom the identity provider holds at least one VERIFIED second factor MUST complete that
factor (aal2 on the current provider session) before the MFA policy admits the session, in every population and
tenant setting, including a tenant without `require_mfa` and a principal with no tenant. The owner decision that names
who MUST enrol (OWNER-IDENTITY-001 Option A) does not let a principal skip a factor already verified. No principal is
newly forced to enrol: with no factor, or only an unverified one, the principal stays password-only unless another
rule applies.

**Falsified by:** a password-only session of a principal with a verified factor that the MFA policy admits; a policy
that reads factor existence from `user_mfa` instead of the provider's verified factors; a verified factor that forces
a principal with none to enrol.

**Why:** SEC-005 / F5, decision CTO-SEC-F5-ENROLLED-FACTOR-001. `decideMfaPolicy` admitted a teacher who had verified
a TOTP factor on a password alone, so the factor protected nothing.

**Enforced by:** `backend/src/auth/sec-f5-enrolled-factor-mfa.spec.ts` (attack: password-only teacher with a verified
factor is denied; admitted with aal2; no-factor and unverified-factor stay password-only; `require_mfa` tenant and
operator/administrator population unchanged).

### INV-SEC-111 — No export cell can start a spreadsheet formula

**Applies to:** backend, portal, flutter — every non-test source file under `backend/src`, `apps/portal/src` and
`apps/flutter/lib` that produces a spreadsheet or CSV file (sets a `text/csv` or OOXML spreadsheet content type,
builds a `.csv`/`.xlsx` file name, or calls a spreadsheet/CSV writer, including a hand-rolled comma/newline writer).

**Normative:** Every such producer MUST pass each cell through the formula-injection guard (backend
`neutralizeSpreadsheetValue` in `backend/src/export/spreadsheet-injection.util.ts` or `neutralizeExportCell`;
portal `neutralizeSpreadsheetValue`/`neutralizeSpreadsheetRow` in `apps/portal/src/lib/spreadsheet-safe.ts` or the
shared RFC 4180 serializer `apps/portal/src/lib/csv/serializeCsv.ts`), so a string cell starting with `=`, `+`, `-`,
`@`, TAB or CR is written with a leading quote. Structurally, the producer MUST import a guard symbol, or import a
module that does. A producer that cannot carry the guard (a verbatim byte pass-through of a guarded server artifact,
a constant developer-authored import template, a fix in flight) MUST be listed in
`scripts/export-formula-guard-exceptions.json` with a reason; that list is shrink-only — its ceiling
`MAX_EXCEPTIONS` may only fall and an entry whose file is no longer an unguarded producer fails the gate. A CSV
producer MUST also quote fields per RFC 4180, so a comma, quote or newline in a cell cannot shift columns.

**Falsified by:** a producer file that imports no guard (directly or one hop) and is not listed; an exception entry
without a reason, above the ceiling, or stale; an export whose cell beginning with `=` reaches the file unquoted;
a CSV export whose comma-bearing cell (a formatted timestamp, JSON metadata) splits into several columns.

**Why:** CWE-1236. A tenant member can store `=HYPERLINK(...)` or a DDE payload that executes in the spreadsheet of
the administrator who exports it. The guard existed (security start-now item 29) but nothing proved every export
used it; the 2026-12-04 scan found the portal `ImportDialog` template writer unguarded and the settings
`AuditLogViewer` joining cells with a bare comma, so its formatted timestamp split into three columns.

**Enforced by:** gate `[96]` of `scripts/ci-local-gates.sh`, which runs `scripts/check-export-formula-guard.mjs`
and `scripts/check-export-formula-guard.test.mjs` (at least 13 tests, including a hostile CSV-building fixture
without the guard refused, a bare hand-rolled comma/newline writer refused, the guarded twin admitted, two hops
and a non-guard symbol of a guard module refused, and an exception without a reason, above the ceiling or stale
refused);
`apps/portal/src/tests/components/settings/audit-log-csv.test.ts` and
`apps/portal/src/tests/components/settings/AuditLogViewer.test.tsx` (RFC 4180 round trip and an `=` cell
neutralized); `apps/portal/src/tests/components/shared/ImportDialog.test.tsx` (an `=` template header neutralized);
`backend/src/export/spreadsheet-injection.util.spec.ts` and `apps/portal/src/lib/csv/serializeCsv.test.ts` (the
guards themselves).


### INV-VERIFY-086 — The self-host deploy tests MUST run in a local gate

**Applies to:** every `*.test.mjs` and `*.sh` file directly under `deploy/selfhost/tests/`,
and gate `[71]` of `scripts/ci-local-gates.sh`.

**Normative:** Every test file directly under `deploy/selfhost/tests/` MUST be executed by
gate `[71]`. A `.mjs` file MUST run under `node --test` with at least one test executed and
every test passing. A `.sh` file MUST exit 0, print at least one `PASS` line and print no
`FAIL` line. Gate `[71]` MUST FAIL when the directory holds fewer than two test files, so an
emptied or missing tree cannot read as green.

**Falsified by:** a test file under `deploy/selfhost/tests/` that no gate runs; a `.mjs` file
that passes with zero tests executed; a `.sh` file that exits 0 while printing a `FAIL` line;
gate `[71]` passing while fewer than two test files are present.

**Why:** the self-host deploy tests guard the backup, binding and hardening contracts of the
self-hosted stack, including the crontab env-file ownership model that `crontab.example`
states. No gate ran them, so they could rot unseen. A tree walk over a missing directory
returns nothing, which reads as a pass unless the gate asserts a floor.

**Enforced by:** gate `[71]` of `scripts/ci-local-gates.sh`, which runs
`deploy/selfhost/tests/crontab-example.test.mjs` and `deploy/selfhost/tests/regression.sh`
and fails when fewer than two test files are found.



### INV-VERIFY-094 — The local staging seed MUST give every V1 staff role a usable tenant

**Applies to:** `deploy/selfhost/seed/synthetic-seed.sql` and `deploy/selfhost/seed.sh`, the synthetic data
that every local staging journey starts from.

**Normative:** After the seed runs, every V1 staff account it creates MUST be able to sign in and reach its
own role's landing page on local staging. In particular the synthetic tenant MUST satisfy every backend
admission gate a real tenant must pass, including `SubscriptionGuard`, which reads `tenant_subscription`.
The seed MUST reach that state through the same rules real provisioning follows (a zero-cost plan starts
`active` with a one-month period), using a plan marked as synthetic, never a real plan or price.

**Falsified by:** a seeded staging stack on which a seeded staff account signs in and is sent to
`/subscription-required`, or to any other admission refusal, instead of its role's landing page.

**Why:** 2026-11-19 local staging: after sign-in, the teacher, finance preparer and bursar approver all
landed on "Subscription not active". The seed set `tenants.subscription_status = 'active'`, but the guard
reads `tenant_subscription`, which had no row, so every tenant request answered 402. With the seeded
zero-cost subscription, the same three roles reach `/teacher/home`, `/finance/dashboard` and
`/bursar/dashboard`.

**Enforced by:** `deploy/selfhost/tests/synthetic-seed.test.mjs` (the seed must create the zero-cost plan
and active subscription), run by INV-VERIFY-086's local gate; and the seed's own closing check, which aborts
the seed transaction unless exactly one active zero-cost subscription exists.
### INV-DATA-013 — A database backup MUST restore into a fresh database without errors, including the cluster roles its grants name

**Applies to:** the self-host backup and restore scripts
(`deploy/selfhost/backup/pg-dump-hourly.sh`, `restore.sh`, `restore-drill.sh`,
`deploy/selfhost/lib-db.sh`) and any later backup path for the application database.

**Normative:** A backup archive MUST carry everything a restore into a freshly
initialised database needs, including the cluster roles that its grants, default
privileges and policies name. `pg_dump` saves one database and never roles, so the
archive MUST also carry the role definitions and memberships, without passwords. A
restore MUST create only the roles the target lacks, MUST replay memberships only into
roles it created, MUST NOT alter an existing role, and MUST refuse a role or member name
that is not a plain identifier, or attributes outside plain attribute syntax. A restore that reports any error MUST fail;
it MUST NOT be counted as a drill pass.

**Falsified by:** a restore drill against a database built by the current migrations
that fails because the target lacks a role a migration created; a restored custom role
that lacks a membership it held at backup; or a restore that changes the attributes or
memberships of a role that already exists.

**Why:** 2026-11-19 restore drill on local staging rebuilt to dev's full schema (1,443
tables): `pg_restore` failed with `role "bp_release_evidence_writer" does not exist`
on 8 grant and policy entries, because migration 20261110124440 creates that role and
the archive held only `pg_dump` output. The earlier drill passed only because the
older schema created no custom role. With roles carried in the archive, the same drill
restored 1,443 tables with every row count matching the manifest, in 48 s.

**Enforced by:** `deploy/selfhost/tests/regression.sh` (the backup script must write
`roles.sql` into the archive), run by INV-VERIFY-086's local gate; and the restore
drill itself, an executed and recorded act, not a gate.
### INV-VERIFY-088 — The ci-local-gates PASS receipt MUST be bound to HEAD, the tree and the gate script, and MUST fail closed

**Applies to:** `scripts/ci-local-gates-receipt.mjs`, the Tier A decision in
`scripts/masterpiece/convergence_decision.py`, and the receipt stored under the
git directory (never in the working tree).

**Normative:** A ci-local-gates PASS is recorded only by
`node scripts/ci-local-gates-receipt.mjs run`. It executes `bash scripts/ci-local-gates.sh`
in a fresh process and writes a receipt only when that process exits 0, its final
line is exactly `GATES: ALL PASS`, and the tree is clean and unchanged across the
run. The receipt MUST record HEAD, the tree digest, the gate script path and content
digest, and the SHA-256 of the log, and MUST carry a digest of its own contents.
`check` MUST print `CI_LOCAL_GATES_RECEIPT CURRENT` only when every recorded value
matches the current HEAD, tree, gate script and log; otherwise it MUST exit non-zero
with the reason. Tier A MUST treat any result other than CURRENT as blocking, and a
CURRENT receipt MUST NOT leave a PENDING-GATE row. The gate script MUST always be the
repository's own `scripts/ci-local-gates.sh`; no environment variable may redirect
`run` or `check` to another script.

**Falsified by:** a receipt written after a failing run, a non-final `GATES: ALL PASS`
line, or on a dirty tree or a tree that changed during the run; a `check` that prints
CURRENT for another HEAD, an edited receipt or log, or a changed gate script; a `run`
or `check` that an environment variable points at a script outside the repository; a
Tier A decision that reports no pending row while the ci-local-gates receipt is not CURRENT.

**Why:** Tier A hard-coded the ci-local-gates PASS as PENDING-GATE, so no module could
reach COMPLETE on any HEAD. A receipt not bound to the exact HEAD and tree would let a
PASS from an earlier commit certify a later one (INV-VERIFY-053).

**Enforced by:** gate `[28b]` of `scripts/ci-local-gates.sh`, which runs
`scripts/ci-local-gates-receipt.test.mjs` (stale HEAD, dirty tree, failing log,
tampered receipt, tampered log, changed gate script, happy path, and no environment
variable redirecting the gate script), and gate `[66]`, which runs
`scripts/masterpiece/test_convergence_decision.py` and pins that a non-CURRENT
ci-local-gates receipt blocks Tier A.

### INV-VERIFY-090 — Every deployable HTTP route, scheduled job and Edge Function MUST appear in the generated operation catalogue, and a missing or stale catalogue MUST fail the gate

**Applies to:** every `@Controller` class under `backend/src` and every `@Module` registration that lists it, the cron jobs in `backend/vercel.json`, the entrypoints `supabase/functions/<name>/index.ts`, the generated `backend/operation-catalogue.json`, and gate `operation catalogue completeness` of `scripts/ci-local-gates.sh`.

**Normative:** The committed `backend/operation-catalogue.json` MUST list every deployable backend HTTP route, every scheduled job and every Edge Function entrypoint exactly once, each with its `surface`, `method`, `path`, `owning_module` and `auth_class`. Every `@Controller` class MUST be registered in the `controllers` array of some `@Module` (directly, or through a spread of a same-file const or of an exported const imported from a relative module); generation MUST fail for an unregistered controller unless it appears in the Withheld controllers list below, and MUST fail for a listed controller that a `@Module` registers. A withheld controller serves no route and MUST NOT be catalogued (ADR-007 section 3). Every duplicate operation id MUST be reported in the one failure. The committed file MUST equal a fresh generation byte-for-byte, and its `digest` MUST be the content address of its operations. The gate MUST FAIL when a source route, job or Edge Function is absent from the catalogue, when a catalogued operation no longer exists, or when the catalogue is stale. Its `unclassified_count` MUST equal the number of operations whose `auth_class` is `unclassified`, and that set MUST equal the Known gap list below. An operation that becomes `unclassified` MUST NOT be absorbed silently: the change that introduces it MUST add it to that list.

**Falsified by:** a `@Controller` route, scheduled job or Edge Function in source that is absent from the committed catalogue; a catalogued operation whose route, job or function no longer exists; a committed catalogue whose bytes differ from a fresh generation, or whose digest does not match its operations; a `@Controller` class that no `@Module` registers yet is still catalogued; an operation missing any of its five required fields; an `unclassified_count` that differs from the number of `unclassified` operations, or an `unclassified` operation absent from the Known gap list, or a listed operation that is no longer `unclassified`.

**Known gap (declared, not authorised — 67 Edge Functions have no auth class in the repository):** `edge:accept-invitation`, `edge:ai-generate-homework`, `edge:ai-suggest-message`, `edge:ai-translate`, `edge:airtel-webhook`, `edge:bulk-create-users`, `edge:bulk-import-execute`, `edge:bulk-import-validate`, `edge:cleanup-test-users`, `edge:compute-usage-snapshot`, `edge:connect-bank-account-oauth`, `edge:create-bulk-invitations`, `edge:create-invitation`, `edge:create-stripe-payment-intent`, `edge:download-submissions`, `edge:gdpr-delete-data`, `edge:gdpr-export-data`, `edge:generate-pdf-report`, `edge:generate-receipt-pdf`, `edge:generate-report-card`, `edge:generate-student-report`, `edge:generate-subscription-invoice`, `edge:generate-subscription-invoice-pdf`, `edge:get-attendance-report`, `edge:get-class-performance`, `edge:get-integration-credentials`, `edge:get-network-usage`, `edge:get-platform-stripe-settings`, `edge:handle-principal-transfer`, `edge:health`, `edge:initiate-airtel-payment`, `edge:initiate-card-payment`, `edge:initiate-mpesa-payment`, `edge:initiate-mtn-payment`, `edge:mpesa-webhook`, `edge:mtn-webhook`, `edge:onboarding-group`, `edge:onboarding-standalone`, `edge:process-bank-transfer`, `edge:process-fee-reminders`, `edge:process-notifications`, `edge:seed-production-test-data`, `edge:send-email`, `edge:send-email-otp`, `edge:send-email-ses`, `edge:send-invitation-email`, `edge:send-invitation-sms`, `edge:send-invitation-whatsapp`, `edge:send-payment-reminder`, `edge:send-resume-email`, `edge:send-sms`, `edge:send-verification-email`, `edge:send-whatsapp`, `edge:store-integration-credentials`, `edge:stripe-webhook`, `edge:sync-bank-account`, `edge:test-email-connection`, `edge:test-mpesa-connection`, `edge:test-sms-connection`, `edge:test-stripe-connection`, `edge:test-whatsapp-connection`, `edge:verify-email-otp`, `edge:webauthn-authenticate`, `edge:webauthn-register`, `edge:webauthn-verify`, `edge:webauthn-verify-auth`, `edge:whatsapp-webhook`.

**Withheld controllers (declared, closed; each kept in source but deliberately absent from the build):** `AuthImpersonationController` (O-05-2), `OfflinePreloadController` (feature 69 FR-001).

**Why:** No gate enumerated the backend entry points, so a route, scheduled job or Edge Function could be added or dropped with no build-time signal, and a controller that no module registers was catalogued as if it were reachable. ADR-007 requires each operation to carry a stable `catalogue_operation_id` before release admission can bind to it. The Edge Functions declare no auth class in the repository, so that gap is recorded rather than guessed; the generator never assigns one.

**Enforced by:** gate `operation catalogue completeness` of `scripts/ci-local-gates.sh`, which runs `scripts/operation-catalogue.test.mjs` under a test-count floor. The test proves that the committed catalogue equals the source enumeration and its fresh generation, that the digest and the unclassified count are content-addressed, that the scanner fails closed on non-literal routes, duplicate ids, orphan cron jobs and missing entrypoints, that an unregistered controller fails generation, and that the Known gap list is exactly the set of unclassified operations. Gate `[6]` also runs `node scripts/check-release-catalogue.mjs --selftest` and then `node scripts/check-release-catalogue.mjs`: release admission binds to this catalogue, so a typed release-catalogue entry (`RELEASE_CATALOGUE_ENTRIES`) whose binding is not a catalogued backend route (UNRECOGNIZED_BINDING), a binding or id used twice, one id with two meanings, a non-backend artifact member, a family/wildcard binding, or a boot route kind with no classed entry fails the gate. Catalogued routes with no entry are counted, not failed (they are denied at request time in a release-restricted runtime). Gate `[6]` also runs `scripts/edge-control-plane-rows.test.mjs` under a test-count floor and `node scripts/check-edge-control-plane-rows.mjs`: every Edge Function and control-plane operation enumerated from source MUST have a typed release-catalogue row (binding equal to its operation id) or an entry in the shrink-only `scripts/edge-control-plane-rows.allowlist.json`; an operation with neither (NO_ROW), an entry for an operation that no longer exists (STALE), an allowlisted operation that already has a row (ROW_EXISTS), a repeated entry (DUPLICATE), a list longer than its recorded ceiling (GROWN) and an empty walk of either surface (EMPTY_WALK) fail the gate.

### INV-VERIFY-091 — A department atomic row MUST NOT be admitted without explicit applicability and independent success-path and adverse-case evidence

**Applies to:** every future specialist department atomic row proposed for a release profile (features 3, 6, 7, 10, 20, 23 and 38 are the first consumers), the acceptance validator `assertDepartmentAcceptance` in `backend/src/common/graph-department-acceptance-policy-helper.ts`, its exported constant `DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES`, and the applicability cells `BP_GLOBAL_AC_*` of `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` (feature 12, `BP-BLUEPRINT-0171-001`).

**Normative:** The validator MUST classify every department row as `EVIDENCED`, `APPLICABILITY_PENDING` or `REJECTED` and MUST name each missing item with a closed reason code (`MISSING_APPLICABILITY`, `NOT_APPLICABLE_WITHOUT_RECEIPT`, `DENIAL_ONLY_EVIDENCE`, `MISSING_SUCCESS_PATH`, `MISSING_ADVERSE_CATEGORY`, `STALE_EVIDENCE`, `NOT_INDEPENDENT`). A row is `EVIDENCED` only when every global criterion present in the register is `APPLIES` or `NOT_APPLICABLE` with a receipt, a success-path test asserting the valid request is allowed exists, and every required adverse category is evidenced; only offline restart or conflict ("where enabled") may instead be decided `NOT_APPLICABLE`, and a `NOT_APPLICABLE` decision for any other category exempts nothing. The required adverse categories are, at minimum: wrong tenant, sibling school, wrong resource or relationship, role-title confusion, stale or revoked authority, duplicate or concurrent transition, offline restart or conflict, sensitive-field disclosure, file/provider/money failure, correction or appeal, retention or deletion, and rehearsed manual recovery (BLUEPRINT.md 5.3). A denial (`403`/`404`/disabled) test MUST NOT satisfy the success-path obligation, and a success-path test MUST NOT satisfy an adverse category. Evidence whose author is an implementation author of the row, or whose author's reviewer authority is revoked, MUST NOT count; evidence whose reviewed digest differs from the current test digest, or whose test no longer exists, MUST NOT count. Offline restart or conflict MAY be `NOT_APPLICABLE` only when the receipt cites the row's online-only target profile. A row with any pending item MUST NOT be admitted to a release profile. Malformed input (unknown category or criterion, duplicate row key, wildcard or family-level id, missing receipt-reference field, missing implementation authors) MUST fail with `VALIDATION.DEPARTMENT_ACCEPTANCE.MALFORMED_INPUT` naming the row key and MUST produce no partial verdict.

**Falsified by:** a row reported `EVIDENCED` whose only success-side evidence is a denial test; a row reported `EVIDENCED` without evidence for a category other than offline restart or conflict because that category was decided `NOT_APPLICABLE`; a `NOT_APPLICABLE` decision without a receipt that is not reported; a missing adverse category not named in the verdict; a self-authored, revoked-reviewer or stale-digest item that clears a category; a removal from `DEPARTMENT_ACCEPTANCE_ADVERSE_CATEGORIES` that leaves every anchor green; output that differs across two invocations with shuffled input order.

**Why:** Release containment answered `503` for every specialist route, so a "production denies the route" test passed for every department outcome and could be cited as acceptance evidence although no valid success path had been proved (feature 12, contradiction C1). One instance found means the rest are unchecked; the list and the verdict rule therefore live in one clause, and weakening either requires editing this text.

**Enforced by:** `backend/src/common/graph-department-acceptance-policy-helper.spec.ts` (one fixture per reason code, frozen category list, typed malformed-input errors, determinism under shuffled input, report copy) and `backend/src/common/graph-department-acceptance-acceptance.spec.ts` (register-fixture run producing every reason code plus the complete row; removing any required category re-opens exactly that category), with the departments exemplar anchors in `backend/src/departments/departments.service.spec.ts` and `backend/src/departments/departments.controller.spec.ts`. The feature 12 CI report wrapper reads each row's implementation authors from the commits it names, and refuses any named commit that is a merge, is not in HEAD's history or changes none of the D3/D4 write paths `docs/product/PRODUCT_DEVELOPMENT_TASKS.json` declares for the row's requirement (feature 12 FR-005, proven by `backend/src/common/graph-department-acceptance-boundary.helper.spec.ts` and `backend/src/common/graph-department-acceptance-fr005.repo-contract.test.ts`); no CI gate runs it yet (report-only until a row has a target profile, feature 12 Rollout), and `backend/src/common/graph-department-acceptance-fr006.repo-contract.test.ts` (gate [84]) fails when this clause stops naming the categories or the verdict rule, or when any gate runs the validator without citing this clause.
1=
### INV-VERIFY-092 — A release label MUST NOT be claimed without verified receipts from a configured receipt source

**Applies to:** the labels RELEASE_READY, PRODUCTION_COMPLETE and ENABLED, and every per-channel label, as decided by `scripts/check-release-label.mjs`.

**Normative:** A guarded label MUST be refused unless verified signing, domain, provider, legal and activation receipts are present. A receipt is verified only when its kind, artifact reference and sha256 digest match, its issue and expiry times are valid, its source is configured and allowed to issue that kind, and its Ed25519 signature verifies. A per-channel label MUST also have a verified profile approval for that exact platform, market and channel covering every distribution control. An architecture-table or document mention, a `.md`/`.txt`/`.log` file, a local path, or a `ci:`/`build:`/`test:`/`file:` reference MUST NOT count as a receipt even when signed. With no configured receipt source, every guarded label MUST be refused. Each refusal MUST name every missing receipt.

**Falsified by:** a guarded label allowed with a missing, placeholder-signed, tampered, expired, future-dated, wrong-artifact, wrong-digest or unauthorised-source receipt; a local green build or document mention accepted as a receipt; a guarded label allowed when no source is configured; a per-channel label allowed without a matching profile approval.

**Why:** Feature 14 (FR-009, US-14.6): a local green run was being described as release-ready. ADR-007 is still proposed and no receipt source exists, so the guard must fail closed.

**Enforced by:** gate `[74]` of `scripts/ci-local-gates.sh`, which runs `scripts/check-release-label.US-14.6.test.mjs` under a test-count floor.

### INV-VERIFY-093 — A country, journey, device, target-profile or recovery claim MUST stay unavailable until its repository evidence record passes the evidence runner, and that record MUST NOT enable anything

**Applies to:** every `bp.country-evidence.v1` JSON record under `docs/product/country-evidence/` (kinds `RESEARCH_RECORD`, `JOURNEY_STUDY`, `DEVICE_ENVELOPE`, `TARGET_PROFILE_PROPOSAL` and `PROFILE_RECOVERY_EXERCISE`), the pure validators in `backend/src/common/country-profiles/`, and the runner `backend/src/common/country-profiles/evidence-records.cli.ts` (feature 11 FR-001, FR-002, FR-003, FR-007, FR-008).

**Normative:** The runner MUST load every JSON file in that directory and MUST fail when the directory is missing, a file is a symlink, a duplicate id, or over the size or count bound, or the envelope is malformed. An evidential record MUST pass its kind validator with zero refusals; a target-profile proposal MUST cite only an evidential research record whose bytes match the cited sha256. A non-evidential template MUST NOT be citable. For every record, an `ENABLED` label, an email-shaped, phone-shaped or name-shaped value, or an identifying participant field MUST fail the run. A passing run MUST NOT admit, enable or activate a country, language, provider, operation or release; admission remains the signed release profile.

**Falsified by:** a green run while an evidential record fails its validator, a proposal cites a missing or digest-mismatched research record, a template is treated as evidence, an `ENABLED` label or a personal-data-shaped value is accepted, a symlink or oversized file is skipped, or the runner's success is treated as enabling a profile or operation.

**Why:** Feature 11 keeps country, journey and device assumptions falsifiable until a representative cohort supports them. There is no write endpoint for these records. Without a gate, a broken or identifying record, or a proposal labelled enabled, could sit in the tree and be cited as if it had been checked.

**Enforced by:** gate `[82]` of `scripts/ci-local-gates.sh`, which runs the country-profiles evidence-records CLI against `docs/product/country-evidence/` and fails when the runner exits non-zero; the runner's behaviour is proved by `backend/src/common/country-profiles/FR-001.evidence-records.cli.spec.ts`, `backend/src/common/country-profiles/FR-002.evidence-records.cli.spec.ts`, `backend/src/common/country-profiles/FR-003.evidence-records.cli.spec.ts`, `backend/src/common/country-profiles/US-11.1.evidence-records.cli.spec.ts`, `backend/src/common/country-profiles/US-11.1.evidence-records.cli.repo-contract.test.ts`.

### INV-VERIFY-095 — Every setting the backend declares MUST reach the self-hosted backend container

**Applies to:** every `export const <NAME>_ENV = '<VAR>'` declaration in a `backend/src` file the production build ships — a file `backend/tsconfig.build.json` does not exclude, plus every excluded file (a `*.fixture.ts`, a spec helper) that a shipped file imports, because tsc's `exclude` only removes roots and an imported file still compiles into the image — the `backend` service's `environment:` mapping in `deploy/selfhost/docker-compose.yml`, and `deploy/selfhost/.env.example`.

**Normative:** Each declared setting MUST be passed to the self-hosted backend container by the compose `environment:` mapping and MUST be documented in `.env.example`, unless it is listed, with a reason, as not a deployment setting. Each listed exception MUST still be declared by the backend. Each pass-through MUST use the value-less form (`NAME:`), so a setting absent from the deployment's environment stays unset in the container and is never handed an empty string.

**Falsified by:** a declared setting that the compose file does not pass, or a passed setting missing from `.env.example`; an exception that names a setting the backend no longer declares; a declared setting passed with a value expression such as `${NAME:-}`; the scan reporting fewer than ten declared settings or thirty compose keys.

**Why:** Measured on local staging 2026-11-19 (dev 81d94b430e): the compose file passed neither `BP_API_REPLAY_WINDOW_MS` nor `BP_API_REPLAY_RETENTION_MS`, so every idempotent write failed closed with 503 `IDEMPOTENCY.WINDOW.NOT_CONFIGURED`, and the roster batch journey could not validate one row. The same sweep found eight more declared settings with no pass-through, including the transcript TTLs, which refuse every transcript with 422 when unset. A fail-closed setting that a deployment cannot set is an outage, not a safeguard. The first fix passed them as `${NAME:-}`; staging then restart-looped because the boot schema refuses an empty `PURPOSE_KEY_LEGACY_DIGEST_UNTIL`, so an absent setting must stay absent.

**Enforced by:** `deploy/selfhost/tests/backend-env-passthrough.test.mjs`, run by gate `[71]` of `scripts/ci-local-gates.sh` under INV-VERIFY-086 (mutation-proved: with dev's compose file the pass-through test fails and names all ten settings; with `${NAME:-}` values the value-less test fails). The shipped set equals the file list of `tsc -p backend/tsconfig.build.json --listFilesOnly` under `backend/src` (7,523 files on 2026-11-28); a setting planted in `full-platform-coverage-register.fixture.ts`, an excluded file a service imports, fails the pass-through test, and the same constant in a spec-only helper does not.

### INV-VERIFY-097 — A backend jest test MUST NOT read a path outside `backend/`

**Applies to:** every `*.spec.ts` that the `jest.testRegex` in `backend/package.json` collects — the configuration `scripts/canonical-backend-verification.mjs` runs inside its backend-only mount — and the repository-level harnesses that host the displaced assertions (`backend/src/**/*.repo-contract.test.ts`, `scripts/cross-repo-contracts/*.test.mjs`).

**Normative:** A backend jest test (any *.spec.ts or *.test.ts matched by backend's jest testRegex) MUST NOT read a path outside backend/; cross-tree agreement checks live in the repo-level contract harness. A path a spec can compute from `__dirname`, `process.cwd()` (jest's cwd is `backend/`), `path.join`/`path.resolve`, a template literal or a local `const` binding MUST resolve inside `backend/`, and both branches of `a ?? b` and `a || b` MUST. An existence check MUST NOT turn the mount's missing file into a passing assertion (INV-VERIFY-010). A cross-tree comparison MUST move, with its assertions intact, to `backend/src/**/*.repo-contract.test.ts` (gate `[84]`) or `scripts/cross-repo-contracts/*.test.mjs` (gate `[83]`), where the file is read unconditionally and its absence throws. A PostgreSQL fixture suite that runs only under a host database gate MAY take its migration root from an explicitly required `MIGRATIONS_DIR`; it MUST fail when that input is unset rather than resolving the directory from its own location.

**Falsified by:** a jest-collected spec that resolves `join(__dirname, '../../..')` or `resolve(process.cwd(), …)` above `backend/`, or reads a path derived from such a base, whether the canonical run fails with ENOENT or the read is skipped by an `existsSync` guard; a moved assertion that loses, weakens or reorders away an original assertion; a fixture suite that falls back to a mount-relative migration path when its env input is absent.

**Why:** PR #619 moved the `supabase/migrations` consensus assertions into `scripts/cross-repo-contracts/` but left `backend/src/grades/scale-trigram-search.pglite.spec.ts` reading the migration, and PR #621 shipped `backend/src/release-catalogue/release-catalogue-finance-bindings.spec.ts` reading `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; the canonical receipt mounts only `backend/`, so both failed with ENOENT. Sweeping the class found ten further specs reading the register, the profile, PRODUCT-SPEC, the applied migrations or `apps/portal`, five of them behind `existsSync` so the canonical mount passed them vacuously.

**Enforced by:** gate `[84]` runs `scripts/check-backend-jest-mount-scope.mjs --selftest` and then the check over every jest-collected spec (5,915 files at introduction, floored so an empty walk cannot pass). It resolves the path expressions a spec can compute and fails on any escape; the displaced assertions run there through `jest.repo-contract.config.js`, whose floor rises with them. Mutation-proved: a `readFileSync(join(__dirname, '../../..', 'docs/product/x.csv'))` planted in a spec fails the check and is named, and removing it passes.

### INV-VERIFY-098 — A release UX evidence row MUST be written only through the validated least-privilege writer

**Applies to:** `scripts/release-evidence/record-ux-evidence.mjs`, the CONTROL_PLANE table `public.ux_evidence_records`, and the workflow-guard suite `.github/workflows/workflow-guard-tests.yml`

**Normative:** A UX evidence row MUST be recorded only by the release-evidence writer, which MUST refuse an unknown evidence kind, a missing or malformed sha256 `artifact_digest`, an unknown result, a malformed journey id, device or locale, and any personal-data-shaped value. A component test, screenshot, mockup or developer run MUST NOT be recorded as release evidence. The writer MUST append exactly one validated row inside a transaction under the INSERT-only role `bp_release_evidence_writer`, MUST take the connection string only from `--database-url` or its environment variable, and MUST NOT read an `.env` file or echo the connection target.

**Falsified by:** a `COMPONENT_TEST`, `SCREENSHOT`, `MOCKUP` or `DEVELOPER_RUN` artifact recorded as evidence; a non-hex, truncated or absent digest accepted; an unknown kind, result, journey id, device or locale accepted; a personal-data-shaped device or journey id accepted; a second INSERT, a missing transaction or a role other than `bp_release_evidence_writer` used; or the proof suite deleted, skipped or run with a shrunken floor.

**Why:** Feature 40 (US-40.4, FR-005, FR-014) records release journey evidence in a CONTROL_PLANE append-only table, and the workflow-only proof that the writer refuses insufficient artifacts was executed by `.github/workflows/workflow-guard-tests.yml` while no clause stated the guarantee it protects — so weakening the writer was indistinguishable from narrowing it.

**Enforced by:** `scripts/release-evidence/record-ux-evidence.test.mjs`, run by `.github/workflows/workflow-guard-tests.yml` with a floor of 7 executed proofs, and the writer it exercises, `scripts/release-evidence/record-ux-evidence.mjs`.

## INV-SCALE — capacity of the shared request path under load

### INV-SCALE-001 — A signed-in request MUST NOT exceed its measured authorization query ceiling, and duplicates MUST be removed only by request-scoped memoisation

**Applies to:** backend global and controller guard chain (`MustChangePasswordGuard`, `MfaPolicyGuard`, `SupabaseStrategy`, `SchoolCapabilityGuard`, `backend/src/auth/request-authorization-snapshot.helper.ts`, `backend/src/auth/role-grants/role-grant.resolver.ts`).

**Normative:** One representative signed-in FIRST_SCHOOL_PORTAL_V1 request MUST issue no more Prisma operations through the guard chain than the measured ceiling pinned in `backend/src/auth/scale-request-query-count.spec.ts`. The same row MUST NOT be read twice in one request. A duplicate MAY be removed only by memoisation whose lifetime is the one request (the request object or one snapshot build); positive authorization state MUST NOT be cached across requests, so a revocation committed between two requests MUST deny the second (OWNER-RELEASE-001 item 5). Lowering the ceiling is expected when a duplicate is removed; raising it requires a recorded measurement and reason.

**Falsified by:** a new per-request read that moves the count above the ceiling; the subject's `public_users` row or `profiles` row read twice in one request; a cross-request cache of grants, snapshots or session liveness that lets a revoked grant authorize the next request.

**Why:** Scaling audit 2026-11-18: the chain read `public_users` twice per request (snapshot `user` and `revoked` sources) and `user_sessions` twice (strategy pre-scope check after the snapshot already answered a superset). Measured 17 → 15 operations per request.

**Enforced by:** `backend/src/auth/scale-request-query-count.spec.ts` (SCALE-1-count, SCALE-1-no-duplicate-row-read, SCALE-1-no-cross-request-cache, SCALE-1-pre-scope-reuse).

### INV-SCALE-002 — A V1 read on a growing table MUST be bounded and index-served, including case-insensitive lookups

**Applies to:** backend list and lookup paths reachable from FIRST_SCHOOL_PORTAL_V1 operations; `supabase/migrations/`.

**Normative:** Every V1 `findMany` MUST carry a top-level `take` that no caller can raise above 100 for a page, or above a structural bound (the size of an input id list) for a set read. A case-insensitive lookup (`mode: 'insensitive'`, i.e. `ILIKE`) on a table that grows with users or terms MUST be served by an index that supports it (a `pg_trgm` GIN index) or rewritten as an indexed prefix/equality match; a full-table scan per request is a defect.

**Falsified by:** a V1 `findMany` without a top-level `take`; a page DTO `limit` whose `@Max` exceeds 100; an `ILIKE` lookup on `public.users.email` or `public.assessments.name` whose plan is a sequential scan after the migrations apply.

**Why:** Scaling audit 2026-11-18 (matrix n44, n61, n62): the unauthenticated recovery request and the invitation setup link matched `users.email ILIKE` with no supporting index, the assessment list searched `name ILIKE %term%` unindexed, and the staff-exit fence read revocation facts without a `take`.

**Enforced by:** `backend/src/grades/scale-trigram-search.pglite.spec.ts` (SCALE-3-trgm-baseline) and `scripts/cross-repo-contracts/grades--scale-trigram-search.pglite.test.mjs` (SCALE-3-trgm, which applies the migration, gate `[83]`), plan assertions over 20 000 synthetic rows, and gate `[5]` of `scripts/ci-local-gates.sh` (top-level `take` on every `findMany`).

### INV-SCALE-003 — A retried job MUST back off with full jitter, and a job that exhausts its retry budget MUST enter a listed dead-letter state

**Applies to:** `backend/src/queues/` (drain, lease reaper, effect reconciler, queue status), `backend/src/communication/email/email-retry.util.ts`, `public.job_queue`.

**Normative:** Every retry delay MUST be drawn uniformly from `[0, ceiling)` where the ceiling is the declared schedule for that attempt (full jitter); a deterministic delay is forbidden because jobs that failed together then retry together. A job whose attempts reach its retry budget (`max_attempts`, narrowed by its operation policy) MUST be stamped `dead_lettered_at` with a closed `dead_letter_reason`, in the same write that marks it `failed`, on every path that can exhaust the budget (drain, lease reaper, effect reconciler); a permanent non-retryable failure, a dispatching (indeterminate) job and a cancelled schedule run MUST NOT be dead-lettered. The database MUST refuse the dead-letter columns on any non-`failed` row or with an open reason. The queue status read MUST list dead letters newest first, at most 100, under the caller's capability-derived tenant/school scope, and never to a control-plane-only caller.

**Falsified by:** two jobs failing at one instant receiving the same retry time from a schedule; an exhausted job left `failed` with `dead_lettered_at` NULL; a dead-letter stamp on a pending, dispatching or cancelled job; a dead-letter listing without the scope predicate or above 100 rows.

**Why:** Scaling audit 2026-11-18 (matrix n94, n107, n108): retry schedules were deterministic (synchronised retry storms against a recovering provider), and a job that exhausted max_attempts was indistinguishable from any other failure and listed nowhere as such.

**Enforced by:** `backend/src/queues/scale-job-backoff-jitter.spec.ts` (SCALE-4-jitter-*), `backend/src/queues/scale-job-dead-letter.pglite.repo-contract.test.ts` (SCALE-4-dead-letter-reaper, the reaper's exact SQL over PGlite with migration `20261118151000_scale_job_queue_dead_letter.sql`), `scripts/cross-repo-contracts/queues--scale-job-dead-letter.pglite.test.mjs` (SCALE-4-dead-letter-shape, gate `[83]`), `backend/src/queues/job-drain.service.spec.ts` (SCALE-4-dead-letter) and `backend/src/queues/queue-status.service.spec.ts` (SCALE-4-dead-letter-listing).

### INV-SCALE-004 — A saturated database pool MUST shed with 503 and Retry-After, never 500, and never for an effect that may have committed

**Applies to:** `backend/src/common/filters/http-exception.filter.ts`, `backend/src/common/filters/pool-saturation.helper.ts`, `backend/src/common/interceptors/response.interceptor.ts`.

**Normative:** When a request fails because no pooled database connection could be acquired (pg-pool `timeout exceeded when trying to connect`, or Prisma `P2024`), the global exception filter MUST answer `503 SERVICE.OVERLOADED` with a `Retry-After` header derived from the configured acquire window, provided no effect can have committed: the method is safe (GET, HEAD, OPTIONS) or the failure happened before the handler started (guards only read). An unsafe request whose handler had started MUST answer `IDEMPOTENCY.EFFECT.INDETERMINATE` with no `Retry-After`, so the client reconciles instead of resending. Any other server fault keeps its existing answer.

**Falsified by:** a pool acquire timeout answered 500; a shed answer without `Retry-After`; a mutation that failed after its handler started answered 503 or carrying `Retry-After`.

**Why:** Scaling audit 2026-11-18 (matrix n92): pool exhaustion surfaced as an opaque 500, which tells a client neither to back off nor whether its write happened. Measured: through `@prisma/adapter-pg` the condition arrives as pg-pool's plain Error, not a Prisma error.

**Enforced by:** `backend/src/common/filters/scale-pool-saturation.spec.ts` (SCALE-5-*, using the real pg-pool acquire-timeout error) and `backend/src/common/filters/http-exception.filter.spec.ts` (P2024 answers 503 SERVICE.OVERLOADED).

### INV-SCALE-005 — Database pool sizing MUST come from validated configuration and fit the declared connection budget

**Applies to:** `backend/src/prisma/pool-config.helper.ts`, `backend/src/prisma/prisma.service.ts` (self-host target per ADR-009 and serverless).

**Normative:** Pool size, acquire timeout and idle timeout MUST be read from `PG_POOL_MAX`, `PG_POOL_ACQUIRE_TIMEOUT_MS` and `PG_POOL_IDLE_TIMEOUT_MS`, each a whole number within the bounds named in `POOL_BOUNDS`; an absent value takes the named default in `POOL_DEFAULTS`, and an invalid value MUST fail the boot rather than fall back. When the operator declares `PG_MAX_CONNECTIONS`, `PG_POOL_MAX × BACKEND_INSTANCES + PG_RESERVED_CONNECTIONS` MUST NOT exceed it. No pool parameter may be an inline literal at the construction site.

**Falsified by:** a non-integer or out-of-bounds pool setting accepted; a pool that over-subscribes a declared connection budget; a literal pool size or timeout reintroduced in `prisma.service.ts`.

**Why:** Scaling audit 2026-11-18 (matrix n45, n93): the pool was sized by `Number(process.env.PG_POOL_MAX ?? (VERCEL ? 3 : 10))` with literal timeouts, so `PG_POOL_MAX=abc` produced `NaN` and nothing related the pool to Postgres `max_connections` on the self-hosted VM, where GoTrue and storage-api share the same budget.

**Enforced by:** `backend/src/prisma/scale-pool-config.spec.ts` (SCALE-6-*).

## Enforcement debt

### INV-AUTHZ-090 — The first hosted platform operator is a one-time protected deployment act, never a tenant grant or release exemption

**Applies to:** `backend/scripts/bootstrap-hosted-operator.mjs`,
`backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts` and
`docs/deployment/HOSTED_BOOTSTRAP.md`.

**Normative:** A hosted bootstrap MUST require production mode, an explicitly
named database environment input whose host matches the protected deployment
target, and a constant-time checked bootstrap secret supplied by
environment-variable name, separate from the expected deployment secret. It MUST
bind only the exact confirmed, non-anonymous, non-deleted, non-banned provider
subject created by the deployer with public signups disabled. Contact equality
MUST NOT select or merge a principal. The profile MUST have no tenant or school
scope or existing roles. Under the shared PLATFORM grant advisory lock, any
previous operator grant, regardless of status or profile liveness, or an
immutable bootstrap audit fact MUST close bootstrap permanently. Profile
creation, the fixed PLATFORM/platform_operator capability binding with MFA
REQUIRED, and a redacted control-plane audit MUST commit atomically. Role, scope
and operation inputs are forbidden. Every refusal is the same generic code;
secrets and provider errors MUST NOT escape. The owner MUST delete the bootstrap
secret after read-back. No HTTP route, release-control exemption, owner
signature, tenant membership or enabled profile is created by this ceremony.

**Falsified by:** a second bootstrap after disable/revoke, a wrong secret
opening a connection, a tenant-bound profile promoted, an audit failure leaving
a profile/grant, contact-based lookup, role injection, or a local bootstrap
reopening a hosted installation.

**Why:** NYP-03 had no production-capable profile/grant ceremony; a live-only
absence check also reopened after the first operator became inactive.

**Enforced by:** gate `[6]` in `scripts/ci-local-gates.sh` runs
`scripts/hosted-operator-bootstrap.test.mjs`; backend Jest runs
`backend/src/auth/role-grants/platform-operator-bootstrap.capped-read.spec.ts`.

### INV-VERIFY-118 — Hosted release-root shipping MUST bind deterministic built bytes without asking automation to sign

**Applies to:** `backend/vercel.json`, `backend/api/index.js`,
`backend/scripts/hosted-release-root.cjs`,
`backend/scripts/hosted-release-root.mjs` and
`docs/deployment/HOSTED_BOOTSTRAP.md`.

**Normative:** The hosted build MUST include the signed boot receipt, artifact
manifest, boot policy, measured build provenance and explicit build allow-list.
The unsigned provenance MUST measure compiled executable bytes, the serverless
entry, shipping adapter, package inputs and complete operation catalogue. It
MUST exclude the signature directory and volatile deployment metadata, so
copying owner signatures cannot change the bytes they cover. A shipping check
MUST reject missing inputs, changed bytes, changed allow-lists, missing
independent pins/root public material and invalid signatures before deployment.
The runtime MUST derive absolute bundle paths, verify the build projection and
retain the independent protected root/pins; it MUST NOT trust a root key
supplied by the bundle. Missing authority leaves the registered fail-closed
response. Build admission does not activate a profile. Only an owner runs a
show-then-SIGN ceremony; scripts produce payloads and assemble public envelopes,
never sign. Practice signatures remain test-only and refused on Vercel. An
unclassified cron or absent provisioning operation MUST remain an explicit
finding, never an implied exemption or invented catalogue entry.

**Falsified by:** changed compiled bytes shipping under old provenance, an
absent signed input accepted by the build, a bundle authenticating its own root,
an unbounded default allow-list, automatic signing, or a practice policy
admitted on Vercel.

**Why:** NYP-02/OPEN-14 had neither includeFiles nor a reproducible producer for
the runtime build allow-list and provenance.

**Enforced by:** gate `[6]` in `scripts/ci-local-gates.sh` runs
`scripts/hosted-release-shipping.test.mjs` against the compiled production
loader and HTTP boundary.

Clauses marked `UNENFORCED` are found by detection agents each round rather than
by a mechanical check. That is not a failure — some of these shapes are
genuinely semantic — but the count is tracked and gate `[41]` refuses to let it
grow. The current count lives in `scripts/.spec-unenforced-baseline`.

The standing goal of the SPECIFY step is to move clauses out of this list: when
a round finds the same `UNENFORCED` clause violated again, the round's job is
not only to fix the instance but to ask whether the shape has finally become
mechanically checkable.

### INV-SEC-106 — Every ceremony route MUST sit behind the durable budget, and every budget identifier key MUST come from one normaliser

**Applies to:** backend

**Normative:** The web recovery and setup routes (`auth/web-session/recovery/*`,
`auth/web-session/setup/*`) MUST be classified as ceremony routes by their full
route template, not by their last path segment, so the durable per-identifier
and per-address budget refuses them before any provider or mail effect with the
one fixed, identity-opaque refusal. Every budget key builder MUST derive its
identifier from `normalizeBudgetIdentifier` (Unicode NFKC, trim, lower-case) in
`backend/src/common/session-custody/budget-identifier.helper.ts` and MUST NOT
fold case or whitespace on its own, so one mailbox has one budget.

**Falsified by:** more than the configured allowance of `recovery/start` requests
for one mailbox accepted whatever the source address; two spellings of one
mailbox (case, surrounding space, full-width, composed or decomposed) that reach
different budget keys; a refusal that differs between an existing and an
unknown account.

**Why:** The last-segment classifier left `start` and `complete` unbudgeted, so
only the generic throttle bounded recovery spraying and link churn (AUTH-014).
Builders that folded differently gave one account several budgets (AUTH-016).

**Enforced by:** `backend/src/common/session-custody/login-budget-recovery.guard.spec.ts`
(recovery allowance, address ceiling, identical refusal, spelling variants, and
one equal value from every builder).
