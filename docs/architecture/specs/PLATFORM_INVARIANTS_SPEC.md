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

**Enforced by:** `PARTIALLY ENFORCED` — behavioral and mutation coverage for
authoritative finance aggregates and their loading/error render states in
`apps/portal/src/tests/hooks/useAdvancedAnalytics.test.ts`,
`apps/portal/src/tests/components/finance/FinanceStats.test.tsx`, and
`apps/portal/src/tests/components/finance/FinanceSummaryCards.test.tsx`, plus
fail-closed invoice-page wire validation in
`apps/portal/src/tests/lib/api/invoice-list-pages.test.ts`. Backend finance
summaries reject internally inconsistent negative balances instead of emitting
a schema-shaped success, as proved by
`backend/src/finance/invoice-stats.helper.spec.ts` and
`backend/src/finance/invoices-analytics.service.spec.ts`.
Repository-wide rendering decisions remain detection-only.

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

**Enforced by:** `UNENFORCED` — detection only.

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

**Enforced by:** `PARTIALLY ENFORCED` — removal of a delivery “Retry” control
whose endpoint only changed local status without scheduling delivery is covered
by `apps/portal/src/tests/components/communication/MessageDeliveryStatus.test.tsx`.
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
`scripts/test_code_quality_subgates.py`.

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

**Enforced by:** `UNENFORCED` — detection only.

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
`backend/src/financial/financial.service.spec.ts`, and
`backend/src/clinic-visits/clinic-visits.service.spec.ts` plus
`backend/src/students/students.service.spec.ts`. Edge report materializations are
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
control that did nothing.

**Falsified by:** a submit handler whose catch branch
only writes to a console, or a mutation with no error state/toast while the
dialog remains open.

**Why:** R123 found communication draft and recipient
writes returning the Send button to idle with no indication that no message had
been dispatched.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/communication/CommunicationDialog.test.tsx`.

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
`apps/portal/src/tests/components/settings/MonitoringSettings.test.tsx`,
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
`supabase/functions/generate-user-guide/pdf_test.ts`.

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

**Enforced by:** `backend/src/platform/platform-support-ticket-page.helper.spec.ts`,
`backend/src/finance/payment-plan-completeness.spec.ts`,
`backend/src/finance/refunds-query-pagination.spec.ts`,
`backend/src/finance/finance-fee-reminders.service.spec.ts`,
`apps/portal/src/tests/pages/platform/SupportTicketsDashboard.test.tsx`,
`apps/portal/src/tests/hooks/usePaymentPlans.test.ts`,
`apps/portal/src/tests/hooks/useInvoicesContinuation.test.ts`,
`apps/portal/src/tests/hooks/queries/useRefundsContinuation.test.ts`, and
`apps/portal/src/tests/hooks/useFeeReminderRulesContinuation.test.tsx`.

### INV-TRUTH-023 — Optimistic durable state MUST expose acknowledgement and recovery

**Applies to:** optimistic client state that represents durable workflow
progress

**Normative:** Optimistic navigation MAY proceed while connectivity is
absent, but the UI MUST distinguish pending, acknowledged, and rejected state;
it MUST retain a durable retryable intent, surface permanent rejection, and
emit completion/success semantics only after authoritative acknowledgement.

**Falsified by:** catching a 403/500 after local advancement and reporting the
step complete, or discarding the only retry intent on reload.

**Enforced by:**
`apps/portal/src/tests/hooks/useOnboardingState.test.ts`.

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
`backend/src/finance/finance-gateway-settings.service.spec.ts`.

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

---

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
representation (integer minor units) before arithmetic, and MUST NOT be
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

**Enforced by:** `PARTIALLY ENFORCED` — INV-MONEY-001's gate catches the
rendering half, while behavioral mixed-cohort rejection is covered by
`apps/portal/src/tests/lib/api/financial-analytics-boundaries.test.ts`,
`apps/portal/src/tests/components/owner/billing/RevenueForecastCard.test.tsx`,
and `apps/portal/src/tests/components/parents/FeeStatus.test.tsx`. General
cross-currency aggregation remains detection-only.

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

**Enforced by:** `UNENFORCED` — detection only.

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
`backend/src/finance/refunds.service.spec.ts`, and
`supabase/functions/stripe-webhook/financial-lifecycle-behavior_test.ts`.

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

**Enforced by:** `UNENFORCED` — detection only. The tenant-day helpers
(`apps/portal/src/lib/date/tenant-day.ts`,
`apps/flutter/lib/core/time/tenant_clock.dart`,
`backend/src/common/tenant-timezone.util.ts`) exist to be used, but nothing
forces their use.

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
`[43]`.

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

**Enforced by:** `UNENFORCED` —
detection only.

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

**Enforced by:** `backend/src/sync/sync-attendance-entries.spec.ts` and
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

## INV-TENANCY — tenant and organization isolation

### INV-TENANCY-001 — Every backend query MUST carry an explicit tenant_id

**Applies to:** backend

**Normative:** The backend Prisma client connects as
`service_role` and **bypasses RLS**. An explicit `tenant_id` in every `WHERE` is
therefore the only tenant isolation on that path, and it MUST be present on
every read and write of a tenant-scoped table.

**Falsified by:** a Prisma call
on a tenant-scoped model with no `tenant_id` in its filter.

**Why:** RLS is not
a backstop here; there is nothing beneath the query.

**Enforced by:**
`PARTIALLY ENFORCED` — `.claude/semgrep/brightpath-invariants.yml` via gate
`[8]` detects narrow controller and service ID-lookup canaries, but does not
prove that every Prisma operation on every tenant-scoped model carries
`tenant_id`.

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

**Enforced by:** `PARTIALLY ENFORCED` — organization-scope resolution and
finance relation predicates are covered by
`backend/src/common/organization-scope.helper.spec.ts`,
`backend/src/finance/finance-organization-scope.helper.spec.ts`,
`backend/src/finance/finance-student-record.guard.spec.ts`,
`backend/src/finance/net-payment-analytics.helper.spec.ts`, and
`backend/src/finance/payment-analytics.helper.spec.ts`; boarding role-scope
propagation, two-school reads/writes, raw-SQL scope binding, and tenant-wide
preservation are covered by
`backend/src/boarding/boarding-organization-scope.spec.ts` and
`backend/src/boarding/boarding-catering.service.spec.ts`, while raw warden
ownership and organization-aware catering natural keys are covered by
`supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs`.
Edge reminder dispatch role-row pairing is covered by
`supabase/functions/send-payment-reminder/role-gate_test.ts`. Repository-wide
coverage remains detection-only.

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

**Enforced by:** `PARTIALLY ENFORCED` — boarding list/detail/write/statistic
scope, including nullable tenant-wide catering content, is covered by
`backend/src/boarding/boarding-organization-scope.spec.ts`,
`backend/src/boarding/boarding-catering.service.spec.ts`, and
`supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs`.
Repository-wide school-labelled figure coverage remains detection-only.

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
`backend/src/finance/payment-installments.service.spec.ts`.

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

---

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

**Enforced by:** `PARTIALLY ENFORCED` — backend controller reachability is
enumerated by `backend/src/auth/assignable-role-reachability.spec.ts`, and the
Edge reminder finance aliases are exercised by
`supabase/functions/send-payment-reminder/role-gate_test.ts`. Standalone WARDEN
student-picker reachability and organization scoping are covered by
`backend/src/students/students.controller.spec.ts` and
`backend/src/students/students.service.spec.ts`. Core-workflow reachability
across every assignable role and surface remains detection-only.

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

**Enforced by:** `UNENFORCED` — detection
only.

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
`backend/src/assignments/assignment-hod-relationship-scope.spec.ts`, and the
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
`backend/src/common/guards/subscription.guard.spec.ts`.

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
`backend/src/assessments/assessment-read.helper.spec.ts`, and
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
`backend/src/university/university-courses-read.controller.spec.ts`.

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
`backend/src/finance/finance-procurement.service.spec.ts`.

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

---

## INV-CONTRACT — agreement between two surfaces

### INV-CONTRACT-001 — The OpenAPI document MUST match the controllers

**Applies to:** backend

**Normative:** Any change to a controller or DTO MUST be
accompanied by a regenerated `backend/openapi.json`, and the committed document
MUST match a deterministic fresh export exactly.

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
model-import-incomplete output MUST fail closed.

**Enforced by:**
`scripts/mobile-dart-sdk.sh`,
`packages/dart-sdk/tool/regenerate_contract_apis.sh`, and
`packages/dart-sdk/tool/contract_surface.mjs` with mutation proof in
`packages/dart-sdk/tool/contract_surface.test.mjs` (gate `[27]` and
`.github/workflows/flutter-ci.yml`)

### INV-CONTRACT-003 — The vendored applied DDL MUST match the migrations

**Applies to:** backend/prisma

**Normative:** `backend/prisma/applied-ddl.sql`
is the live contract inside the backend-only verification mount and MUST stay
current with `supabase/migrations`.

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

**Enforced by:** `PARTIALLY ENFORCED` — the server's documented paged finance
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
portal typecheck ratchet at gate `[9]` narrows the remaining surface, but
repository-wide runtime response decoding remains detection-only.

### INV-CONTRACT-005 — The shared package MUST be the portal's API surface

**Applies to:** packages/shared, apps/portal

**Normative:** The portal MUST
construct authenticated API access and RBAC through `@brightpath/shared`, and
that package MUST typecheck.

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

**Enforced by:** `PARTIALLY ENFORCED` — canonical finance-role alias parity
between the Nest and Edge reminder paths is exercised by
`supabase/functions/send-payment-reminder/role-gate_test.ts`; repository-wide
single-source rule derivation remains detection-only.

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
database function a shipped code path calls MUST exist in the APPLIED schema —
`backend/prisma/migrations/0_baseline/migration.sql` plus
`backend/prisma/applied-ddl.sql`. `supabase/migrations/` contains migrations
that are NOT yet applied to production; a code path that needs one of them is
broken in production the moment it deploys, however correct it looks in review.
The sole admissible queued-schema path is an operation enclosed by the imported
canonical `requireAppliedSchema(feature, migration, callback)` boundary: every
entry point to that operation MUST propagate its named fail-closed 503 and MUST
perform no success side effect when the object is absent. A same-named local
wrapper, a catch-all fallback, or an unguarded sibling call does not qualify.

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
`scripts/check-applied-schema-deps.mjs` (gate `[43]`) covers literal and
constant-indirected RPCs, custom functions and tables in raw SQL, and top-level
Prisma delegates/columns; `scripts/scan-unapplied-schema-deps.mjs` (gate
`[52]`) covers supabase-js PostgREST chains and nested Prisma relation
projections against the same applied catalog. Both accept only the real imported
fail-closed boundaries and mutation-test the same-name spoof, wrong-module
import, and unguarded sibling shapes; their missing-function-to-named-503
behavior is executed by `backend/src/common/common-edge-coverage.spec.ts` and
`supabase/functions/_shared/pending-schema_test.ts`. Gate `[43]` audits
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
`backend/openapi.json` with non-vacuity floors and positive/negative self-tests;
behavioral proofs in
`backend/src/enrollments/enrollments-query-validation.spec.ts` and
`backend/src/finance/list-filter-validation.spec.ts`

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
their own pipe/validation contract applies.

**Falsified by:**
`@Body() body: Record<string, unknown>` or an unkeyed query whose type resolves
to no validated class declaration.

**Why:** R122 found sync write handlers
accepting whole unvalidated records; the existing DTO/column-bounds gate can
inspect decorators only after a DTO exists, so it was structurally unable to see
the missing metatype.

**Enforced by:**
`scripts/check-controller-dto-bindings.mjs` (gate `[46]`)

### INV-CONTRACT-012 — Browser business data MUST traverse the canonical API

**Applies to:** portal, marketing

**Normative:** Browser code MUST NOT call
PostgREST `.from()` or database `.rpc()` for application records. Supabase
remains the identity provider and may supply Auth, explicitly approved Realtime
subscriptions, Storage, or Edge Function transport, but business-data reads and
writes MUST traverse the NestJS API so DTO validation, authorization, tenant
scoping and audit behavior all run.

**Falsified by:** any non-test
portal/marketing `.from()` or `.rpc()` call, regardless of the receiver's local
name or type cast.

**Why:** R122 found the only written direct-DB checker
crashing on a nonexistent `<repo>/src` directory and wired to nothing; the
remaining signup-consent call therefore bypassed the canonical backend exactly
as the green check claimed it could not.

**Enforced by:**
`scripts/check-direct-db-calls.mjs` in gate `[8]` and
`.github/workflows/gate-integrity.yml`.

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
without recording committed creates or success.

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
`supabase/functions/bulk-import-validate/validation-result_test.ts`.

### INV-CONTRACT-019 — An offline-critical route MUST precache its executable closure

**Applies to:** the portal PWA fallback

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

**Enforced by:** the fresh production-PWA build and blocking offline suite in
gate `[21]`.

**Regression evidence:**
`apps/portal/e2e/pwa-critical-precache.check.ts` verifies the emitted static
closure and byte/entry budgets; `apps/portal/e2e/offline.spec.ts` exercises the
installed service worker.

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
through the independent OpenAPI freshness gate.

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

---

## INV-CONC — two writers, one truth

### INV-CONC-001 — Only the database may serialize

**Applies to:** backend, edge

**Normative:** Where two concurrent requests could
both read, both decide and both write, correctness MUST come from the database —
a unique index, a compare-and-set `UPDATE`, or a serializable transaction. An
application-level check-then-act MUST NOT be relied on, and adding a second
application-level check does not fix the first.

**Falsified by:** a read, a
branch on its result, and a write, with no DB-level arbiter between them.

**Why:** seen 15+ times.

**Enforced by:** `PARTIALLY ENFORCED` — database-arbitrated fee-catalog writes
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
Repository-wide check-then-act coverage remains detection-only.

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

**Enforced by:** `PARTIALLY ENFORCED` — behavioral
reservation/finalization cases in
`backend/src/finance/finance-idempotency.service.spec.ts`, generic durable
reservation/completion/indeterminate cases in
`backend/src/common/interceptors/idempotency.interceptor.spec.ts`, and
resolved-error cases in
`apps/portal/src/tests/lib/database/transactions.test.ts` preserve the repaired
backend and portal instances. Cross-surface marker/effect ordering remains
`UNENFORCED` and is swept by the audit loop.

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

**Enforced by:** `UNENFORCED` — detection
only.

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

**Falsified by:** discarding the
result of `refreshSession()`; attaching only a promise rejection handler to
`functions.invoke()`; or destructuring Auth data without its error and returning
before correctness-relevant work is recorded; or lowering the detector's call
floor after deleting source, while unchecked/unknown sites remain, or against a
stale method-inventory digest.

**Why:** R122 found a revoked
refresh token reported as refreshed, failed analytics delivery with an
unreachable diagnostic, and metered operations that silently skipped their usage
increment during an Auth service failure.

**Enforced by:**
`scripts/check-browser-supabase-resolved-errors.mjs` with the identity-bound
zero-debt ratchet in
`scripts/.browser-supabase-resolved-errors-baseline` (gate `[45a]`), plus the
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
principal-, recipient-, and rendered-content-bound replay identities.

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

**Falsified by:** re-enabling a
card-payment button when `confirmCardPayment` returns `processing`, allowing a
second PaymentIntent for a charge the provider may still settle.

**Why:** R123
found the portal treating an ambiguous Stripe confirmation as a terminal error
and reopening submission, making duplicate financial effect possible.

**Enforced by:** behavioral coverage in
`apps/portal/src/tests/components/payments/StripeCardForm.test.tsx`.

### INV-CONC-015 — Every replayable entity MUST have conflict evidence

**Applies to:** offline-created or offline-updated records

**Normative:** Every
mutable entity admitted to an offline replay queue MUST have a tenant-authorized
server read/version or transactional precondition capable of detecting a
concurrent server mutation. If that evidence cannot be obtained, replay MUST
fail visibly and MUST NOT silently treat the record as conflict-free.

**Falsified by:** returning `null` for an unsupported queued table and proceeding
with replay, or queueing a table with no authorized conflict contract.

**Enforced by:** `backend/src/sync/sync-conflict-read.service.spec.ts` and
`apps/portal/src/tests/hooks/useOfflineSync.helpers.test.ts`.

### INV-CONC-016 — Durable replay failures MUST remain recoverable

**Applies to:** offline/sync queues

**Normative:** Failed and conflicted durable
operations MUST remain individually visible after reload, including the stored
conflict payload needed to resolve them, until the user retries, resolves, or
explicitly discards each operation.

**Falsified by:** loading only pending rows
into a recovery panel, or keeping the sole conflict payload in component memory.

**Enforced by:** `apps/portal/src/tests/hooks/useOfflineSync.helpers.test.ts`.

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

**Enforced by:**
`backend/src/parents/parents-consent-batch.helper.spec.ts` and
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
`apps/portal/src/tests/hooks/useAttendanceConflicts.test.ts`, and
`apps/portal/src/tests/hooks/useOfflineSync.helpers.test.ts`.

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

---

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

---

## INV-STRUCT — the shape of the codebase itself

### INV-STRUCT-001 — Source files MUST stay under their surface's cap

**Applies to:** backend, portal, flutter

**Normative:** Backend `*.service.ts` ≤
200 lines, `*.controller.ts` ≤ 150, `apps/portal/src/**` ≤ 300,
`apps/flutter/lib/**` ≤ 200. Over the cap, extract to a helper file rather than
compressing the code. **A cap MUST NOT be satisfied by a change that alters
dispatch semantics** — see INV-STRUCT-006.

**Enforced by:** gates `[1]`, `[2]`,
`[3]`, `[4]`; the workflow implementation and its mutation proof are
`scripts/code-quality-subgates.py`, `scripts/test_code_quality_subgates.py`,
and `scripts/flutter-size-gate-floor.test.mjs`.

### INV-STRUCT-002 — The backend MUST compile, not merely transpile

**Applies to:** backend

**Normative:** `ts-jest` is transpile-only, so a green
unit suite says nothing about type errors that break the deploy build. A full
`tsc` build MUST pass.

**Enforced by:** gate `[6]`

### INV-STRUCT-003 — Web surfaces MUST lint clean under their deploy commands

**Applies to:** backend, apps/portal

**Normative:** The exact backend and portal
`lint:ci` commands their deploy pipelines run MUST pass with zero warnings.

**Falsified by:** either deploy lint command returning nonzero, failing to
start, or accepting a warning.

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

**Enforced by:** gate `[9]` and the workflow-floor mutation proof in
`scripts/portal-typecheck-baseline.test.mjs`; the normalized manifest is
`apps/portal/.typecheck-diagnostics-baseline`, implemented by
`scripts/portal-typecheck-diagnostics.mjs` and mutation-proved by
`scripts/portal-typecheck-diagnostics.test.mjs`. Package-script wiring is
pinned by `scripts/portal-production-build.test.mjs`. The Stripe cross-surface
program is `apps/portal/tsconfig.stripe-webhook.json`; its real export-drift
mutation proof is `scripts/portal-stripe-typecheck.test.mjs`.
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

**Enforced by:** gates `[7]`, `[7b]`, and `[7c]`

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

**Enforced by:** `scripts/migration-credential-scan.mjs` at gate `[16]`

### INV-SEC-002 — The portal CSP MUST be singular and narrow

**Applies to:** apps/portal

**Normative:** Exactly one policy, Stripe-capable,
and not broadly widened.

**Enforced by:** gate `[29]`

### INV-SEC-003 — A guard MUST have preservation tests

**Applies to:** every surface

**Normative:** Every guard MUST be accompanied by
tests proving it still admits the legitimate paths, mutation-proven by making
the guard maximally strict and watching those tests fail.

**Falsified by:** a
guard whose only tests assert rejection.

**Why:** seen 8+ times — a fix that
blocks a legitimate user is a defect, not a conservative choice.

**Enforced by:** `UNENFORCED` — process obligation of the FIX step above.

### INV-SEC-004 — A client value MUST NOT be authority over server state

**Applies to:** backend, edge

**Normative:** A client-supplied value (a clock,
an intent flag, an id the caller chose) MUST NOT be treated as authority. It
MUST be server-observed or server-signed.

**Falsified by:** a handler trusting a
client id over the caller's JWT.

**Enforced by:** `UNENFORCED` — detection only.

### INV-SEC-005 — Logs and responses MUST NOT carry secrets or PII

**Applies to:** backend, edge

**Normative:** Provider callbacks, webhook bodies,
phone numbers and message contents MUST NOT be copied into logs, and internal
error text MUST NOT be echoed in a response body.

**Falsified by:**
`JSON.stringify(rawBody)` in a log; `error.message` in a public response.

**Enforced by:** `UNENFORCED` — detection only.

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

**Enforced by:** `supabase/functions/_shared/webauthn_test.ts` in gate `[12]`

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
`backend/src/finance/dto/payment-method-vocabulary.spec.ts`.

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
`backend/src/security/security-events.controller.spec.ts` and
`apps/portal/src/tests/lib/auth/securityAuditLogger.test.ts`.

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
can create, update, or delete the same `user_roles` rows without it.

**Why:**
R123 found the primary role-management routes correctly guarded while the
parallel role-context surface allowed equal-level administrator grants from a
stolen but otherwise valid session.

**Enforced by:**
`backend/src/auth/role-context-reauth-wiring.spec.ts` and
`backend/src/auth/recent-reauth.guard.spec.ts`.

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
the affected Edge function suites.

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
`apps/portal/src/tests/lib/auth/passkey.test.ts`, and applied-schema dependency
gates `[43]`/`[52]`.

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
`apps/portal/src/tests/lib/auth/passkey.test.ts`.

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

**Enforced by:** `scripts/validate-zap-target.py` and the malicious-input,
missing-target, allowlist, and scanner-failure proofs in
`scripts/test-security-workflow-guards.py`.

---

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

**Enforced by:** `UNENFORCED` — process obligation of the VERIFY step
above.

### INV-VERIFY-002 — A tree-walking check MUST assert it scanned something

**Applies to:** every gate

**Normative:** A `find`/`grep`/`walk` over a missing
or renamed tree returns nothing, and nothing found reads as nothing wrong. Every
tree-walking gate MUST assert a non-empty floor of files or blocks scanned.

**Enforced by:** `scripts/check-gate-floors.mjs` (gate `[35]`); gate `[17]`
also pins the complete migration-file floor and independent R124 finance
PGlite, focused production-helper, and full-schema production-call-graph
real-PostgreSQL test floors through
`scripts/run-migration-regression-gate.sh`.

### INV-VERIFY-003 — A test MUST be able to fail

**Applies to:** backend, portal

**Normative:** A test block whose assertions are
absent, tautological, or reachable only inside a loop or branch the test never
proved runs, passes whatever the product does. The counts MUST ratchet down and
MUST NOT increase. Environment fixtures (`document.body`, an RTL `container`)
are not assertion subjects.

**Why:** `expect(container).toBeTruthy()` scored as
coverage; 1,373 portal bodies sat behind a reported count of 159.

**Enforced by:** gates `[11]`, `[34]`, `[34b]`

### INV-VERIFY-004 — A test MUST NOT mock the module under test

**Applies to:** apps/portal

**Normative:** A suite MUST NOT `vi.mock` the module
it claims to exercise. The mock replaces the subject, so the assertions describe
the mock and the product is never run.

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
repository-local verification.

**Why:** the script called itself a local mirror and never ran Flutter at all;
196 broken Flutter tests and an exit-1 analyze sat in the tree behind 39 green
gates. The edge Deno suite had the same hole before it. R124 then found the same
false-green path for delegated portal work: the local gate checked Vitest
discovery but never executed a single portal test. Marketing also started the
last `.next` directory on disk unless verification rebuilt it first.

**Enforced by:** gates `[12]`, `[17]`, `[21]`, `[28]`, and `[40]`

### INV-VERIFY-009 — Generated artefacts MUST be regenerated inside verification

**Applies to:** backend, Flutter, generated Dart SDKs, and release builds

**Normative:** Generated clients and Dart parts that live in `node_modules` or
ignored source paths never regenerate on a warm tree. Generation MUST be an
explicit, fail-closed pre-step owned by every verification or release command
that consumes them, never left solely to `postinstall`, an npm lifecycle hook,
a prior checkout, or a non-fatal workflow step. The verifier's behavioral
proof MUST fail if that explicit pre-step is removed or reordered after its
consumer.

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
files outside the mount its CI runs in degrades silently. Either vendor the
evidence inside the mount with a freshness gate, or make its absence a hard
failure. An `existsSync()` fallback is a dead check.

**Why:** a cascade-drift
test parsed `supabase/migrations`, absent from the backend-only Docker mount, so
it saw 1 of 149 migrations and stayed green.

**Enforced by:** gate `[31]`
vendors the DDL and gates its freshness; the coverage sweep derives its checkout
from its own location and binds planned source bytes in
`scripts/masterpiece/coverage_contract.py`; the general rule is `UNENFORCED`.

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

**Why:** every regex required a literal `public.` prefix; unqualified DDL made
22 REFERENCES and 20 ADD COLUMNs vanish, and three tenant annotations were then
derived from their absence.

**Enforced by:** `scripts/check-gate-floors.mjs` (gate `[35]`) covers global
non-vacuity; parser-specific positive/negative and mutation canaries run through
`.claude/semgrep/brightpath-invariants.yml` (gate `[8]`),
`.claude/hooks/checkout-path.test.mjs` (gate `[18]`),
`scripts/test-flutter-workflow-guards.sh` (gate `[22]`),
`scripts/check-applied-schema-deps.mjs` (gate `[43]`),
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

A backend integration proof that requires a runner-owned external service MUST
have two non-vacuous modes: under the canonical no-application-environment
profile it MUST execute a fail-closed admission case that proves the service
URL cannot be inherited or silently defaulted; under its owning integration
gate it MUST execute the complete behavioral inventory against a freshly
provisioned service. It MUST NOT skip, connect to an ambient database, or make
the external behavioral cases appear to have run in the canonical profile.

**Why:** a lane
mutation-proved ~30 real findings and shipped 196 failing tests and an analyzer
regression that made every auth test fake inert.

**Enforced by:** gate `[40]`
for Flutter, `[12]` for edge, `[21]` for the portal and marketing web surfaces,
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
source. No stub may remain.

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

**Enforced by:** gate `[13]` and the dangerous-Bash semantic suite at gate
`[17]`.

### INV-VERIFY-019 — No ignore rule may hide files inside a source tree

**Applies to:** repo root

**Normative:** A `.gitignore` pattern MUST NOT match
paths inside a source tree. A bare pattern silently excludes real source from
review, from the gates that walk it, and from the deploy. Generated Dart inputs
MUST be ignored only at generator-bound paths, and the local mirror MUST run the
corresponding generators before analyzing or compiling their consumers.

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

**Enforced by:** gates `[17]`, `[18]`, `[19]`, `[20]`, `[22]`, and `[48]`.

### INV-VERIFY-021 — The auth-bypass e2e spec MUST still assert

**Applies to:** e2e

**Normative:** The auth-bypass end-to-end spec MUST retain live assertions. An
authenticated session-expiry spec MUST invalidate a real authenticated session,
and the marketing anti-framing contract MUST require `DENY` or the exact CSP
`frame-ancestors 'none'` directive. A security spec softened to a smoke test or
an inert fabricated token still reports green while proving nothing about the
boundary it was written for.

**Enforced by:** gates `[21]` and `[32]`.

### INV-VERIFY-022 — Every gate MUST cite the clause it enforces

**Applies to:** scripts/ci-local-gates.sh, this file

**Normative:** Every gate
MUST declare the clause it exists to protect, and every clause MUST resolve its
`Enforced by:` reference. A gate with no clause cannot be reviewed; a clause
with no gate is visible debt, and the count of `UNENFORCED` clauses MUST NOT
increase.

**Enforced by:** `scripts/check-spec-traceability.mjs` (gate `[41]`)

### INV-VERIFY-023 — A test MUST NOT re-implement the behaviour it verifies

**Applies to:** every surface

**Normative:** A test double MUST NOT contain a
second implementation of the subject's logic. When the mock computes the answer,
the assertions describe the mock, and the real implementation can diverge from
it — or never be called at all — without a single test turning red.

**Falsified by:** a mock whose body reproduces branching the subject owns; a fixture
asserting a field the real endpoint never returns.

**Why:** R120 — the
bulk-import suite re-implemented `bulk-import-validate` inside its own `invoke`
mock and asserted a `duplicates` field the deployed function does not return.
Round 117 found the same shape in an RBAC suite.

**Enforced by:** `UNENFORCED` —
gate `[33]` catches the narrow case where the subject's own module is mocked,
but not a re-implementation inside a transport double.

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
matrix. It MUST publish content-addressed bootstrap provenance that remains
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
qualification. Advancing the round and publishing its next exact-repeat plan
MUST be an atomic state replacement; handwritten legacy qualification JSON MUST
NOT advance the zero streak. Freeze, activation, qualification, advancement,
and final validation MUST each replay the canonical published ledger and require
its exact reachable set/digests and full audit-input fingerprint to match the
current canonical source. They MUST also prove the current commit differs from
the immutable bootstrap source only in the three declared mutable control
outputs, so a committed mode/type-only or content change to any other tracked
input cannot preserve apparent coverage. Anchor-mode runner preflight MUST make
the same root-bound committed-state, ledger, and current-coverage checks before
launching a detector.

**Falsified by:** setting `completed_lanes: 51`
from dispatch count while one lane has no receipt; accepting two decisions for
one candidate and none for another; bootstrapping a path-only audit list;
assigning 41 files to one bounded task; bootstrapping the digest ledger from a
complete task artifact that reports a finding, hides findings in a non-canonical
field, uses boolean/float counters, or contradicts its completed-task inventory;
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
matrix between R123 and R124; running gates after the detector releases exclusivity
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
silently omitted. Intentional overlap between angles MUST be preserved. The
sweep union MUST cover the complete reachable inventory plus all tracked
database migrations, CI workflows, repository scripts, shared-contract packages,
and Flutter native release configuration; the pinned hostile self-review MUST
remain a separate, bounded task set. The anchor MUST freeze and exact-repeat the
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

**Enforced by:** the live `scripts/masterpiece/reachability.py --check`, its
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

**Normative:** A fresh anchor MUST be frozen only from a complete, bounded
`fresh_sweep` whose every task result contains exactly zero findings. A fresh
dispatch MUST remain ineligible for the exact-repeat streak; the runner MUST
derive a separate anchor-readiness receipt from its mode, bounded matrix,
recovery state, retired-angle state, clean and unmoved source, zero-writer
attestation, and complete task inventory. Freeze and durable anchor validation
MUST require `qualification.eligible: false`, `anchor_eligible: true`,
`anchor_preconditions_met: true`, and empty `anchor_reasons`; a caller-written
or stale readiness claim MUST fail closed. The anchor MUST preserve
content-addressed copies of its dispatch, common prompt, and every task
artifact. Each repeat qualification MUST preserve content-addressed copies
of its command logs and required artifacts rather than hash mutable live paths.
Before recording a later repeat and before claiming completion, the control
plane MUST replay every earlier receipt, its contextual logs, copied artifacts,
zero task results, anchor, reconciliation, and exact consecutive round number.
The final zero streak and COMPLETE plan MUST be derived from exactly two such
receipts.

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
are one of those exact ledger paths.

**Falsified by:** a calibration write to `state.json` making a complete dispatch
stale, or a source snapshot that ignores an unrelated product edit because it
shares a directory with the ledger.

**Why:** Calibration necessarily records its sample and seed in the tracked
ledger. Treating that bookkeeping as audited product drift invalidated the
completed source-bound dispatch before calibration ingest, causing the loop to
stall at every handoff.

**Enforced by:** the mutable-ledger and product-drift mutation proof in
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
It MUST NOT truncate evidence, omit a candidate, hide an oversized workload
behind an unbounded file read, or treat an input-limit rejection as a completed
task.

**Falsified by:** partitioning only by forty candidates when one rendered slice
is 5,878,127 characters and the provider accepts at most 1,048,576; discovering
an oversized later slice only after earlier children have started; retrying the
same inadmissible index; or replacing the embedded payload with a path while
leaving the delegated inspection workload unbounded.

**Why:** The first exact-final-head R123/R124 discovery run passed its count and
concurrency preflights but one child was rejected before inspection because its
prompt was more than five times the provider limit. Five additional slices were
also deterministically too large. Count-only batching therefore left a formally
complete index that could never produce a complete result set, recreating the
same stalled-loop shape that the bounded dispatcher was meant to prevent.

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

## Enforcement debt

Clauses marked `UNENFORCED` are found by detection agents each round rather than
by a mechanical check. That is not a failure — some of these shapes are
genuinely semantic — but the count is tracked and gate `[41]` refuses to let it
grow. The current count lives in `scripts/.spec-unenforced-baseline`.

The standing goal of the SPECIFY step is to move clauses out of this list: when
a round finds the same `UNENFORCED` clause violated again, the round's job is
not only to fix the instance but to ask whether the shape has finally become
mechanically checkable.
