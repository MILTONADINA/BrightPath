# BrightPath Blueprint Reconciliation Ledger

<!-- BRIGHTPATH_BLUEPRINT_RECONCILIATION_STATUS: INCOMPLETE -->

> **Status:** Active, incomplete specification work. This ledger turns the
> inherited March 2026 material in the current controlled-draft
> [`BLUEPRINT.md`](../../BLUEPRINT.md) into testable product requirements
> without treating its dated implementation sketches or September corrections
> as approval or current runtime truth. An unclassified row remains open and
> prevents a claim that the blueprint has been fully refined.

## Authority rule

The blueprint is required input under the
[`MASTERPIECE_WORKFLOW.md`](MASTERPIECE_WORKFLOW.md) authority order. Product
outcomes, actors, domain rules, African-context constraints, and failure cases
are requirement candidates. A technology example becomes normative only after
it agrees with the current specification and accepted ADRs, or after the
responsible engineer approves a new decision.

Each accepted requirement must preserve:

```text
blueprint source
→ stable requirement ID
→ measurable acceptance criterion
→ architecture decision
→ implementation boundary
→ independent test or review evidence
→ production signal and threshold
→ rollback, containment, or forward recovery
```

## Current source inventory

The checked-in blueprint is a 7,654-line, 367,592-byte mixed
product/technical controlled draft (SHA-256
`35d49fcefff07ce7baad2f8d6529c1039f8eb5e4de185d3cce3cf940c6b66d97`). Its
machine-readable source/segment/span inventory is
[`BLUEPRINT_RECONCILIATION.json`](BLUEPRINT_RECONCILIATION.json). It
contains product workflows, schemas, non-functional targets, examples, and
dated current-state assertions. File size or context limits are never grounds
to omit a section: the masterpiece corpus must admit all of its bytes in
contiguous, reconstructable segments. Any edit must refresh this identity and
invalidate an older reconciliation receipt.

## Current classification preparation

The machine manifest now classifies the exact preamble and all 26 chapters
(lines 1–7,654; bytes 0–367,592) into 767 nonterminal `CANDIDATE` entries,
with 1,313 spans and no unclassified segments.
Tables, diagrams, equations, and numbered
transitions are treated as normative when they prescribe behavior, not omitted
as examples. These are preparation decisions, not independent semantic review
or owner approval. The ledger remains `INCOMPLETE` and cannot establish a zero
anchor.

Blueprint draft 3.0-draft.5 additionally reconciles candidate0236: payroll
input validation preserves permitted signed corrections and rejects only values
that violate the declared field/line sign, currency or conversion policy. No
tax, conversion or payroll-policy default is introduced.

Blueprint draft 3.0-draft.4 reconciles two source contradictions: candidate
0127 distinguishes additive BFF components from joined migration evidence;
candidate 0144 requires inventory/threat assessment before dependent design
and migration proof before identity/MFA activation. Accepting those future
requirements does not claim either prerequisite has been fulfilled.

Blueprint draft 3.0-draft.3 editorially reconciles four recorded API/LMS
wording conflicts. Their IDs remain nonterminal `CANDIDATE`, not accepted
requirements or newly proved runtime fixes:

- `BP-CAND-0394`: cursors remain the default; offset is limited to the API
  spec's explicit bounded-static or immutable-snapshot exception, never mutable
  live data. Scope/filter/order/count and snapshot truth remain required.
- `BP-CAND-0398`: the file protocol and LMS material metadata distinguish exact
  transient capability URLs from client-selected/constructed or separately
  retained/confirmed provider paths. Route syntax inside the issued URL is not
  independent Storage authority. No universal proxy is mandated, no separate
  public path field is approved, and quarantine grants no read/attach authority.
- `BP-CAND-0638`: a submitted attachment references only the exact `USABLE`
  object attached through NestJS; draft reservation/quarantine reconciliation
  references stay separate. Confirmation is not inspection or attachment.
- `BP-CAND-0646`: explanation access requires the exact published disclosure
  policy. Submission alone grants no answer-key, explanation or result access.

The retained before-images and bounded source-diff proof preserve the original
findings. These clarifications select no new product policy and leave custody,
file lifecycle, acceptance traceability and independent semantic review open.

Research, ethics, supervision, competency and placement policies remain
nonterminal candidates, not approved institutional or legal defaults. LMS
schema sketches authorize no migration. Native offline authorization leases
remain a pending custody, threat, clock and recovery design; classifying that
target neither approves its design nor proves offline data protection.

The final alumni, conduct and asset chapters preserve separate authority for
academic history versus consented discovery, safeguarding versus disciplinary
findings, and identifier capture versus custody or stock movement. Directory
filter inference, conflict-checked adjudication, exact stock reservation math,
per-class safety policy and bounded offline recovery remain normative candidates.
Career application hosting, jurisdiction policies and specialist stock activation
are not chosen by classification. Complete byte classification is not complete
reconciliation: all candidates still need disposition, acceptance traceability
and the required independent semantic review before an anchor is admissible.

The following wording conflicts received an editorial clarification in
Blueprint draft 3.0-draft.2. Their candidate IDs remain nonterminal and still
require full acceptance traceability and independent semantic review:

- `BP-CAND-0097`: tenancy, invitation, and role summaries now explicitly deny
  new NestJS-authorized work and capability issuance/renewal at the next
  protected boundary, while existing byte authority follows `API-FILE-AC-004`.
  This preserves the approved distinction between authorization and bounded
  issued access, without promising immediate recall or mandating a universal
  proxy. Minimum authorized prior-effect reconciliation and immutable audit
  remain preserved.
- `BP-CAND-0148`: section 4.10 now assigns only configured provider controls to
  Supabase and leaves other factor authority under section 4.8's pending
  decision. No factor, authority, or prototype is approved by the clarification.
  `BP-CAND-0151` still retains the separate question of raw-secret versus
  purpose-built protected factor custody.

The security and provider chapters repeat pending targets, not new approvals.
In particular, `SECURITY_SPEC.md` section 1.6's provider-only factor prohibitions
remain operative until a future accepted decision formally changes that
contract. Native credential representation and the non-identity delegated-OAuth
ceremony remain proposed gaps (`INV-SEC-022` and `INV-SEC-023` are reserved here,
not granted canonical status). The portal integration prototypes' expectation
of provider tokens must not be repaired by exposing those tokens from NestJS;
the secret-free backend projection remains the required boundary.

The tertiary institution and course-registration chapters mix explicitly
illustrative models/calendars with prescriptive scope, policy and recovery
constraints. Illustrative school names, degree structures, times and counts are
not activation defaults. Scope/type diagrams retain ADR-006's operational-leaf
boundary, and constraints inside examples remain normative candidates where
they prescribe behavior. In particular, capacity/waitlist decisions, attendance
evidence, academic consequences, and biometric/QR/NFC/USSD capture require
distinct policy and acceptance rather than inferring authority from a percentage,
check-in signal, institution label or sample schema.

The tertiary lifecycle and transcript chapters preserve separate offer response,
enrollment, settlement, academic award, administrative clearance and ceremony
outcomes. Exam data sketches authorize no migration. Grade-scale and GPA
examples do not choose input units, inclusion, repeats or rounding. Transcript
completeness and authenticity are independently classified, with immutable
source/result correction, issuer verification and appeal/recovery obligations;
a successful document render is not acceptance evidence.

These are wording corrections, not independently reviewed acceptance or newly
proven runtime fixes. Native credential representation, TypeScript projection
freshness, release-profile choices, file lifecycle conformance, and each domain's
acceptance/production/recovery evidence remain visibly open. Structural
validation proves byte coverage and internal references only; it does not turn
candidate prose, existing code, or passing tests into an approved product
contract. Read the machine manifest for the authoritative current inventory.

## Historical architecture dispositions

These entries retain dispositions of the inherited March material's named
technical choices. Their section labels describe historical topics, not exact
source spans in the rewritten controlled draft. They neither dispose of the
surrounding product requirement nor substitute for the current machine
manifest's source-bound classification and independent review.

| ID | Historical Blueprint topic | Disposition | Current authority | Consequence for specifications and tests |
| --- | --- | --- | --- | --- |
| BP-ARCH-001 | §1.2 production container/Kubernetes topology | `SUPERSEDED` | [ADR-002](ADR/ADR-002-BACKEND-HOSTING-VERCEL.md) | Backend deployment, limits, smoke tests, monitoring, and recovery target the exact Vercel serverless artifact. Docker remains local verification infrastructure. |
| BP-ARCH-002 | §1.1 BullMQ/Redis queue | `SUPERSEDED` | `backend/src/queues/pg-queue.service.ts` plus the PostgreSQL queue migrations; a dedicated ADR is still required | Preserve the durable asynchronous-work requirement. Tests must cover durable claim, retry, duplicate delivery, timeout, concurrency, recovery, and Vercel cron behavior against PostgreSQL—not a fictional Redis dependency. |
| BP-ARCH-003 | §1.1 Redis cache/rate limiting/idempotency | `SUPERSEDED` | `backend/src/cache/cache.service.ts`, `postgres-throttler.storage.ts`, `idempotency.interceptor.ts`, and their migrations; a dedicated ADR is still required | Process-local cache may only be a disposable optimization. Distributed throttling and idempotency evidence must bind to PostgreSQL. Health checks must not report a nonexistent Redis service as healthy. |
| BP-ARCH-004 | §1.1 Socket.io and API spec §2 Supabase Realtime | `ACCEPTED` | [ADR-003](ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md) | Use a durable PostgreSQL event feed, backend-mediated cursor polling, native push as a non-authoritative wake-up channel, and REST catch-up. Acceptance tests cover two-instance delivery, reconnect/gaps, authorization revocation, duplicate/out-of-order events, bounds, and degraded fallback. |
| BP-ARCH-005 | §1.1 Kubernetes production operations | `SUPERSEDED` | [ADR-002](ADR/ADR-002-BACKEND-HOSTING-VERCEL.md) | Capacity, observability, scaling, rollback, and incident procedures use Vercel controls and explicitly account for disposable instances and cron rollback behavior. |
| BP-SEC-001 | §15.3 example CSP allowing production `unsafe-eval` | `SUPERSEDED` | `apps/marketing/src/proxy.ts`, `apps/marketing/src/lib/security.ts`, portal Vercel policy, and deployment-checklist contracts | Production scripts require the reviewed portal policy or a fresh Next.js nonce with `strict-dynamic`; mutation and production-build evidence must show that inline-script weakening fails and every emitted marketing script carries the request nonce. |
| BP-SEC-002 | Deployment and payment examples that place credentials in `VITE_` variables | `SUPERSEDED` | Vite's public environment boundary plus backend/edge provider integrations | `VITE_` and `NEXT_PUBLIC_` values are public. Payment, service-role, webhook, signing, and encryption credentials exist only in backend/edge secret stores; static scans and built-bundle review must reject leakage. |
| BP-ARCH-006 | §15.4 generic AWS RDS/S3 encryption examples | `SUPERSEDED` | [ADR-002](ADR/ADR-002-BACKEND-HOSTING-VERCEL.md) and the Supabase data/storage boundary | Encryption, region, backup, restore, signed URL, retention, and deletion evidence must come from the actual Supabase/Vercel environment rather than an unrelated provider example. |
| BP-LEGAL-001 | §§3.6, 3.7, and 12.7 regional hosting, transfer, retention, archive, and erasure periods | `CANDIDATE` | Responsible product owner plus current jurisdiction counsel and provider evidence | These examples are not operative policy and may not be promised. Release requires a country/data-class matrix, approved retention and deletion semantics, backup treatment, data-subject workflow, named owner, and recovery/audit evidence. |
| BP-ARCH-007 | §16.4 generic S3/R2 storage | `SUPERSEDED` | Supabase Storage plus the backend-authorized upload session in `API_DESIGN_SPEC.md` | NestJS owns authorization, path, limits, confirmation, metadata, and audit. A client may transfer only the authorized bytes through a short-lived single-purpose URL; it never receives service credentials or performs a Supabase business query. |
| BP-ARCH-008 | §17.10 process-local event bus / future external queue | `SUPERSEDED` | [ADR-003](ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md) and the PostgreSQL job queue | User-visible events require durable atomic publication and cursor catch-up across instances; background effects use durable PostgreSQL claims. Process memory and push notifications are never authoritative. |
| BP-OPS-001 | §17.11 illustrative cron timetable | `CANDIDATE` | `backend/vercel.json` for deployed schedules; domain specs for future jobs | The listed auto-attendance, invoice, payroll, and reminder times are not live configuration. Each requires timezone, authorization, idempotency, opt-out, late-run, duplicate, audit, and recovery criteria before it may be scheduled. |
| BP-ARCH-009 | §§11.8, 16.4, and 23.8 offline/large-upload statements | `SUPERSEDED` | `API-FILE-001` through `API-FILE-AC-002` in [API_DESIGN_SPEC.md](specs/API_DESIGN_SPEC.md) | Byte transfer requires connectivity, but an offline client may retain only the permitted local selection, intent, opaque reservation reference and acknowledged checkpoint. Size, single-stream and resumable boundaries are release-profile values proved against the real device/network/provider envelope; neither 5/6 MiB nor TUS is a universal contract. Until resumption is approved and verified, enabled categories must remain inside the independently tested single-request envelope and may not claim automatic resume. |
| BP-SEC-003 | §§11.3 and 15.2 browser token-storage statements | `ACCEPTED` | [ADR-005](ADR/ADR-005-WEB-SESSION-BFF.md) and `AUTH-WEB-AC-001` through `AUTH-WEB-AC-010` | Browser `localStorage` is plaintext and script-readable; JWTs are signed, not encrypted. The portal target is a same-origin BFF with an opaque host-only HttpOnly cookie, durable hashed session state, protected provider refresh material, and CSRF controls. The current persisted Supabase browser session is explicitly non-conforming and blocks release until the migration and mutation evidence are complete. |
| BP-ARCH-010 | §§2.2, 3.1, and 3.4 organization/school hierarchy | `ACCEPTED` | [ADR-006](ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md) and `INV-TENANCY-009` | A tenant is the network boundary; a group root is administrative only; every operational school is paired one-to-one with a same-tenant leaf organization used by roles and domain data. Group-root reads traverse direct school leaves. Additional administrative nesting remains unsupported until its authorization inheritance is separately specified and proved. |

## Open refinement queue

The remaining blueprint must be decomposed by user-visible vertical capability,
not by copying implementation prose into tests. For every chapter below, the
refinement pass must identify actors and outcomes, normal and adverse paths,
data/tenant/security invariants, offline behavior, measurable NFRs, recovery,
and production evidence.

| Blueprint area | Required refinement target | Status |
| --- | --- | --- |
| §2 data model | Reconcile every proposed entity and invariant with Prisma, ordered migrations, RLS, retention, and API ownership. | `CANDIDATE` |
| §3 tenancy and isolation | Stable tenant/organization requirements with cross-tenant and cross-school adversarial tests at client, backend, and RLS boundaries. | `CANDIDATE` |
| §4 authentication/RBAC | Actor/session/recovery requirements mapped to canonical backend roles, Supabase Auth-only client use, revocation, MFA, and audit evidence. | `CANDIDATE` |
| §5 departments | One vertical acceptance set per department, including role ownership, privacy, offline operation, and failure/recovery behavior. | `CANDIDATE` |
| §§6–10 academic/student/staff/finance/communication | End-to-end domain state machines, money/date invariants, authorization, idempotency, and cross-surface observable outcomes. | `CANDIDATE` |
| §11 offline-first | Native and PWA queue, conflict, retry, data-budget, expiry, migration, and recovery criteria tested under long disconnection and partial sync. | `CANDIDATE` |
| §§12–13 African context and UX | Country/currency/payment/language/accessibility/low-end-device requirements with measured thresholds and representative fixtures. | `CANDIDATE` |
| §§14–16 API, security, and integrations | Reconcile with OpenAPI, current CI, threat model, provider contracts, Vercel/Supabase runtime, exact artifact provenance, observability, rollback, and owner controls. | `CANDIDATE` |
| §17 workflows and state machines | Convert every transition into explicit preconditions, authorized actors, atomic effects, idempotency/retry behavior, invalid transitions, audit evidence, and recovery tests. | `CANDIDATE` |
| §§18–22 tertiary models and workflows | Reconcile university, TVET, polytechnic, course, exam, transcript, research, and competency intent with current models and institution-type boundaries. | `CANDIDATE` |
| §23 LMS | Define current release scope, offline content/submission guarantees, assessment integrity, accessibility, low-bandwidth budgets, and content recovery. | `CANDIDATE` |
| §24 alumni | Define consent/privacy, directory visibility, contribution-money invariants, events, mentorship, communications, and country-aware outcomes. | `CANDIDATE` |
| §25 conduct and discipline | Obtain jurisdiction/product approval for due process, privacy, safeguarding, sanctions, appeal, retention, and audit requirements before implementation. | `CANDIDATE` |
| §26 assets and inventory | Specify ownership, valuation currency, depreciation, stock concurrency, transfer/maintenance/disposal state machines, auditability, and offline behavior. | `CANDIDATE` |

## Completion rule

This ledger is complete only when every blueprint byte is represented by an
addressable segment, every normative candidate has exactly one reviewed
specification disposition, and every accepted requirement has its full current
outcome, criterion, decision, implementation-boundary, independent-review,
production-signal and recovery trace. `COMPLETE` with `independent_review: null`
is only the structurally complete seed required by `INV-VERIFY-056`; it remains
unadmitted and must not be described as canonically reconciled.

`ACCEPTED` records a future specification, not implemented behavior. A Blueprint
`IMPLEMENTED` disposition additionally requires independent intended-boundary proof,
including the linked tests demonstrating both RED and GREEN. All canonical
implementation, convergence and unchanged-repeat requirements remain intact.
Genuine graph-owned initial capture followed by the exhaustive calibrated
matrix and cross-unit synthesis with no objections or limitations is still
required before reconciliation is canonically admitted or can establish an
anchor. Unresolved profile applicability, competent policy, measured thresholds
and activation authority remain explicit dependent gates, never inferred from
structural completion or a peer review.


## Full-scope preparation ledger

All 767 exact source candidates have private proposed requirements, criteria, decisions, phase tasks, signals and recovery records. Canonical dispositions remain CANDIDATE; independent integrated review, calibrated capture/matrix and product/profile applicability decisions are not replaced by preparation. Original product-only controls retain explicit preamble review allocation.

Original register rows without a source-candidate mapping: BP-PILOT-OUTCOME-001. These are assigned to BP-RECON-001 control/preamble review and PRODUCT-D1-CANONICAL-CONTROLS; their original non-Blueprint source_refs are retained.
