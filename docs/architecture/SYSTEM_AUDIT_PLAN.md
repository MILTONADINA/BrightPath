# System Integrity Audit Plan — Superseded

> **Status:** `SUPERSEDED — NON-NORMATIVE TOMBSTONE`
>
> **Do not execute:** This path is retained so old links fail safely. The former
> audit batches, commands, time estimates, priorities, counts and completion
> rules were removed because they diverged from the enforced audit loop.

Use the following canonical records instead:

| Question | Current authority |
| --- | --- |
| Which atomic product requirements and acceptance dimensions are proposed? | [Product requirement register](../product/PRODUCT_REQUIREMENT_REGISTER.csv) |
| How is each byte of `BLUEPRINT.md` classified and traced? | [Blueprint reconciliation](BLUEPRINT_RECONCILIATION.md) |
| Which falsifiable clauses and enforcement mappings govern findings? | [Platform invariants specification](specs/PLATFORM_INVARIANTS_SPEC.md) |
| Which detect → classify → specify → fix → verify → record process is required? | [Masterpiece workflow](MASTERPIECE_WORKFLOW.md) |
| Which commands, environment controls and evidence rules are canonical? | [Canonical verification battery](../audit/VERIFICATION.md) |
| Which round/finding state is currently recorded? | [Machine-readable masterpiece state](../../scripts/masterpiece/state.json) |

This tombstone is not an audit procedure and proves no control, finding or
release state. Add or close work only through the canonical clause, state and
content-addressed verification records.
