# Feature 87 (tertiary examination) — PR notes

## Blocked rows

- FR-002 (BP-BLUEPRINT-0559-001), aggregate reconciliation. BLOCKED. The spec
  requires scoped, versioned examination aggregates to be reconciled with school
  and tertiary assessment, registration, academic-period, identity and result
  aggregates "through an accepted migration decision before database changes".
  No such decision exists. Per CTO 09:10, no schema changes for FR-002 were built.
  Owner item: an accepted migration decision for aggregate reconciliation.

## Rows not yet built on this branch

- FR-015 (planner for seating and invigilator allocations): not started.
- FR-017 (moderated immutable results): not started.
- FR-022 (independent adverse-case evidence suite): not started.
- US-87.8, US-87.10, US-87.13 follow FR-015, FR-017 and FR-022 respectively.

## Done in the latest round

- RLS: 20261110150519_tertiary_exam_explicit_deny_policies.sql (19 tables).
- FR-016 digital and take_home modes: 20261110150558_tertiary_exam_digital_take_home_modes.sql.
- CUSTODY_REF_FIELDS wired into the FR-016 custody service.
