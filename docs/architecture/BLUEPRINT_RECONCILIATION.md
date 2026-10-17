# BrightPath Blueprint Reconciliation Ledger

<!-- BRIGHTPATH_BLUEPRINT_RECONCILIATION_STATUS: COMPLETE -->

> **Structural state: COMPLETE. Canonical admission: NOT ADMITTED.**
> The complete future-specification seed has terminal dispositions and current
> trace bindings. `independent_review` is null. This is the required input to
> genuine graph-owned capture, not its receipt, calibrated matrix approval,
> implementation evidence, a zero anchor, or release authority.

## Controlled source and inventory

`BLUEPRINT.md` draft 3.0-draft.5 contains 7,654 lines and
367,592 bytes; SHA-256 `35d49fcefff07ce7baad2f8d6529c1039f8eb5e4de185d3cce3cf940c6b66d97`.
The machine ledger accounts for all 27 segments, 1,313 spans and 767 normative
candidates, with zero unclassified spans. Each candidate is `ACCEPTED` as a
future specification; none is marked `IMPLEMENTED`, excluded or silently dropped.
Examples retain their classifications and create no provider, policy or numeric
default. Original preparation is retained in [ledger-before-terminal-preparation.md](blueprint-reviews/2026-09-13/ledger-before-terminal-preparation.md); its nonterminal status is historical.

## Reviewed outcome and decisions

All 767 candidates received scoped peer review. The first reviewer of the A
preparation disclosed authorship; a different reviewer subsequently covered
that complete range. Independent correction review addressed the A and B
findings, all 186 C findings, eleven added atomic outcomes and the payroll
sign/currency correction. Exact reports and their actual source limitations
are retained in [the review index](blueprint-reviews/2026-09-13/index.json).
These peer artifacts are not fresh-process capture or canonical admission.

The BFF component/current-state distinction, identity-custody prerequisite
sequence and signed-payroll input rule are reconciled in the controlled source.
Versioned resource and tertiary catalogue authoring, separate catalogue
publication, academic-office facts, offering browse, recoverable selection drafts
and professional-registration preparation now have individual requirement/AC
owners. Appointments grant no authority; drafts reserve no seats; preparation
claims no external registration or licence.

[BLUEPRINT_REQUIREMENT_DECISIONS.json](../product/BLUEPRINT_REQUIREMENT_DECISIONS.json)
records each future-specification decision and its actual review references.
786 individually reviewed definitions receive `APPROVED_REQUIREMENT` within
the recorded engineering delegation. The unproved pilot-benefit hypothesis
remains an unapproved `ROADMAP_CANDIDATE`, with every original measurement,
discovery and competent-owner prerequisite retained. It is not a Blueprint
exclusion, an efficacy claim or a narrowed shipping scope.

## Traceability and delivery

Each accepted requirement must preserve:

```text
exact Blueprint spans → owned Product requirements and acceptance criteria
→ current design decisions → declared D3 implementation boundaries
→ scoped independent specification review → production signal → recovery
```

Where a source statement composes several operations, the acceptance trace
collection retains every existing criterion ID and its owner; it creates no
new operation, gate or approval and transfers no completion between owners.
All 1,497 Blueprint-linked criterion IDs remain represented; the separately
unapproved pilot criterion remains in the Product source. The 485-task catalogue
retains all five delivery phases and their distinct evidence obligations.

The register still has 7,848 unresolved profile-applicability cells. They block
the affected profile's approval/activation and retain its policy/evidence work.
Accepting a requirement to obtain a decision does not supply that decision,
select a security design/TCB/provider, establish a measured threshold or assert
production behavior. Full shipping scope remains all owner-directed countries,
institutions and workflows; disabled work is not completed work.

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

## Removed / unbacked portal elements (CANDIDATE — open product requirements)

The following fields were removed from the portal vendor subscription and
analytics surfaces because no backend endpoint returns them and no approved
requirement defines them. Each entry is dispositioned `CANDIDATE` per the
reconciliation contract: a future specification is needed before the UI may
re-introduce the field.

| Field | Disposition | Evidence (no backend support) |
|-------|-------------|-------------------------------|
| `limits.max_institutions` | CANDIDATE | `subscription_plans` Prisma model has no `max_institutions` column; `finance-subscription-catalog.service.ts:40-51` `listPlans()` does not return it. |
| `limits.max_storage_gb` | CANDIDATE | `subscription_plans` Prisma model has no `max_storage_gb` column; `listPlans()` does not return it. |
| `limits` (composite) | CANDIDATE | Backend returns flat `max_students` and `max_staff`; no `limits` object exists in any endpoint response. |
| `features` (composite) | CANDIDATE | `subscription_plans` has a `features` Json column, but `listPlans()` does not project it into the response; the `plan_features[]` join is an accepted design for future use. |
| `is_active` (in plan response) | CANDIDATE | `listPlans()` filters `is_active: true` at line 36 but never includes `is_active` in the response shape; vendor UI previously used it for a badge. |
| `assignment` risk factor | CANDIDATE | `analytics-risk.util.ts` computes only `attendance` and `academic` factors; no BLUEPRINT.md clause defines an `assignment` factor. Tables `assignment_submissions` and `lms_assignments` exist but no risk-scoring requirement ties them. |

These entries reference rules in the reconciliation ledger: each must remain
`CANDIDATE` until a product owner assigns an APPROVED_REQUIREMENT and an
acceptance-criterion trace (see section "Reviewed outcome and decisions" and
the `CANDIDATE` disposition rule). No portal UI should surface these fields
until their `CANDIDATE` is elevated to `ACCEPTED` or `IMPLEMENTED`.

## Admission work still required

- Settle and independently record the actual chapter-review completions through
  the selected graph workflow; structural generation cannot create them.
- Run genuine initial capture with the complete current source, distinct reviewer
  and pinned detector/authentication contract; preserve its raw process evidence.
- Run the exhaustive calibrated canonical matrix and cross-unit synthesis, then
  replay its exact receipt for anchor admission. Resolve any real objections.

Product/profile decisions, implementation, real-environment verification,
convergence and release remain in their declared later phases. No long runtime
battery was run to prepare this seed.
