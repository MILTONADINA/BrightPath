# PROFILE-R2: A3 / B3 comparison (2026-11-29)

Proposal only: no signature, register settlement, exclusion receipt, activation
or implementation acceptance. A3 and B3 are retained verbatim. Agreement is
carried forward without reclassification. APPLIES means evidence is owed;
DEFINED means testable exact-ID text exists, not satisfied acceptance.

## Inputs and method

A = `docs/audit/RECLASS_A3_20261129.md`; B =
`docs/audit/RECLASS_B3_20261129.md`. B was imported by the requested fetch and
cherry-pick of `0d56e44c69` (local imported commit `57d04d34f3`). A:38-41 and
B:9-12 bind the same four inputs. Source precedence is P =
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`, S =
`docs/product/PRODUCT_SPEC.md`, R =
`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`, then `BLUEPRINT.md` (BP).
Line references below identify current unchanged source bytes. Historical
comparison `RECLASS_COMPARISON_20261128.md` supplies format, not new authority.

## Every cell, once

Control below means `BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001`. B's
N/A_RECEIPT_REQUIRED is displayed as N/A (receipt required), not an approved N/A.

| # | Requirement / cell | A | B | Comparison |
| --- | --- | --- | --- | --- |
| 1 | BP-LEARNER-ONBOARD-001 / BP-GLOBAL-AC-013 | APPLIES | APPLIES | AGREE |
| 2 | BP-LEARNER-ONBOARD-BATCH-001 / BP-GLOBAL-AC-013 | APPLIES | APPLIES | AGREE |
| 3 | BP-ENROLMENT-BATCH-001 / BP-GLOBAL-AC-013 | APPLIES | APPLIES | AGREE |
| 4 | BP-LEARNER-ONBOARD-001 / BP-LEARNER-ONBOARD-AC-001 | DEFINED | DEFINED | AGREE |
| 5 | BP-LEARNER-ONBOARD-BATCH-001 / BP-LEARNER-ONBOARD-BATCH-AC-001 | DEFINED | DEFINED | AGREE |
| 6 | BP-ENROLMENT-BATCH-001 / BP-ENROLMENT-BATCH-AC-001 | DEFINED | DEFINED | AGREE |
| 7 | Control / BP-GLOBAL-AC-001 | APPLIES | APPLIES | AGREE |
| 8 | Control / BP-GLOBAL-AC-002 | APPLIES | APPLIES | AGREE |
| 9 | Control / BP-GLOBAL-AC-003 | APPLIES | APPLIES | AGREE |
| 10 | Control / BP-GLOBAL-AC-004 | APPLIES | APPLIES | AGREE |
| 11 | Control / BP-GLOBAL-AC-005 | APPLIES | APPLIES | AGREE |
| 12 | Control / BP-GLOBAL-AC-006 | PENDING_OWNER | N/A (receipt required) | DISAGREE (D1) |
| 13 | Control / BP-GLOBAL-AC-007 | APPLIES | APPLIES | AGREE |
| 14 | Control / BP-GLOBAL-AC-008 | APPLIES | N/A (receipt required) | DISAGREE (D2) |
| 15 | Control / BP-GLOBAL-AC-009 | APPLIES | N/A (receipt required) | DISAGREE (D3) |
| 16 | Control / BP-GLOBAL-AC-010 | APPLIES | APPLIES | AGREE |
| 17 | Control / BP-GLOBAL-AC-011 | APPLIES | APPLIES | AGREE |
| 18 | Control / BP-GLOBAL-AC-012 | APPLIES | APPLIES | AGREE |
| 19 | Control / BP-GLOBAL-AC-013 | APPLIES | APPLIES | AGREE |

Counts: 19 compared; 16 AGREE; 3 DISAGREE; 0 disagreements conclusively
resolved from sources; 3 left to owner interpretation. Conservative interim
values below do not count as source resolution or as owner decisions.

## Disagreements: both reasons, source examination, restrictive result

### D1 — control AC-006

A:89: “The sources do not decide.” Its reason: “S:583-587 forbids school
content and defines no monetary or school-date effect; no criterion-specific
N/A receipt exists (S:758-762).”
B:88: “The answer is a closed set (reference, CSRF token, outcome) with no
date, period or money, and the control has no school scope by construction”.

In precedence order: P:288-289 supplies school time and exact-money settings,
not a rule assigning them to this response control. S:801 says “Dates use the
authoritative school timezone and calendar semantics; money uses exact
decimal/minor-unit arithmetic and never combines currencies without an
explicit conversion contract”. S:583-585 says the response “carries nothing
beyond an opaque per-account subject reference, the CSRF token and the
outcome, and no tenant, school or role content”. Those sentences establish
absence of date/money payload, not whether an entire global cell is excluded
rather than APPLIES with vacuous subcases. R:793 has PENDING, not a deciding
exclusion. BP:262-278 requires explicit operation envelopes and separate
identifier namespaces; it supplies no response-control school-date/money rule.
The sources do not decide the classification boundary.

More restrictive result: PENDING_OWNER (blocked applicability decision), not
N/A. Deciding procedural sentence: S:758-759,
“`N/A:<decision-receipt-ref>` is valid only when the referenced durable receipt
contains the criterion-specific reason, accountable approver and evidence”.
Owner question: AC-006 APPLIES with vacuous date/money subcases, or N/A with a
criterion-specific reason, approver and evidence receipt? Pending either,
retain canonical PENDING and no exclusion.

### D2 — control AC-008

A:91: “response outcomes consumed by portal authentication must expose
accessible success/refusal states.”
B:90: “The control tests API answers, and has no screen.” Also: “Removing the
MFA-required and must-change-password flags from the answer changes how the
portal learns those states, but that is those rows' own G-8 cells, not this
control's.”

P:294 says “WCAG 2.2 AA on every enabled screen”; it does not assign changed-flow
screen evidence to this API-only control or exclusively to its dependents.
S:803 says “Web meets WCAG 2.2 AA as the minimum”; S:768-769 says
“`CONTROL_PREREQUISITE` is never an end-user feature but must be satisfied by
dependent rows”. Neither says API-only controls inherit or exclude a web
criterion. R:793 classifies it as CONTROL_PREREQUISITE with PENDING cells,
not a screen-level evidence allocation. BP:294-296 requires “accessible
authentication” but does not assign this control's cell. The sources do not
decide between end-to-end response-consumption evidence and a control-specific
exclusion with separately bound dependent-screen evidence.

More restrictive interim result: APPLIES (A's obligation retained), with the
allocation/exclusion decision still open to the owner. Deciding procedural
sentence: S:808, “a bare `N/A`, blanket inheritance statement, parent-family
row or omitted cell is not traceability.” No N/A is approved here.
Owner question: retain AC-008 APPLIES with accessible response-consumption
proof, or issue a reasoned N/A receipt naming the dependent screen bindings?

### D3 — control AC-009

A:92: “Exercise login/refusal consumption with those fixtures; the control
never authorizes prohibited response content or new fields.”
B:91: “The answer is typed codes and tokens, with no name, number, date or
locale text; PROF:287 fixes the UI to English.”

P:287 fixes English but P:290 also requires “Long and multi-part names, local
number and date formats”; neither assigns those fixtures to the control.
S:804 requires “The enabled language, locale, currency, number, name, address,
phone, timezone, script, and curriculum fixtures work without English/Western-format
assumptions”. S:583-587 closes the response content. These do not decide
whether invariance of that closed response under enabled fixtures is this
control's evidence or solely dependent-journey evidence. R:793 leaves the
cell PENDING. BP:296-298 requires enabled-locale review and critical flows,
not a criterion-specific control exclusion. The sources do not decide.

More restrictive interim result: APPLIES (A's obligation retained), with
owner allocation/exclusion decision open. Deciding procedural sentence:
S:758-759 requires “the criterion-specific reason, accountable approver and
evidence” for N/A. Owner question: AC-009 APPLIES with enabled-fixture response
invariance/consumption proof, or reasoned N/A with dependent locale bindings?

## What this comparison closes and what it cannot close

The second classification and nineteen-line comparison now exist locally.
The sixteen agreements are carried forward unchanged; D1-D3 remain owner
questions, not agent decisions. No canonical applicability or historical
reconciliation value changes. R:790-793 still contains thirteen PENDING cells
per row. The new control remains outside the historical K14 tool subject
(delta review:293-298); CHECK OK is freshness, not its admission or settlement.

The receipt's “For the owner, at signing” checklist collects all A:68-73,89,
138-146 and B:52,64-68,85-95 questions, plus delta findings, the four row-16/17
cells, learner statuses and supersession/entitlement questions. Engineering
must supply the control's reviewed traceability/admission-contract bindings and
exact-artifact evidence, split and verify learner-only behavior, preserve the
row-9 school-scope qualification, and repair/review the rejected enrolment
parent. Owner acts are not engineering completion, and this comparison is not
signature readiness.
