---
name: split-god-file
description: Use when splitting a BrightPath source file that exceeds its enforced line limit.
---

# BrightPath cohesive-extraction adapter

Derive the applicable limit and exclusions from
`.claude/hooks/god-files-guard.mjs` and the `god-files` job in
`.github/workflows/code-quality-gates.yml`. Use the affected domain's section
of `docs/audit/VERIFICATION.md` for required evidence, and its invariant clauses
or architecture specification when the extraction touches those boundaries.
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` defines those invariants;
`docs/architecture/MASTERPIECE_WORKFLOW.md` governs any material boundary change
or closure claim.

## Extraction constraints

- Extract a cohesive responsibility with a stable boundary; preserve public
  contracts, DI/module wiring, state ownership, authorization, transactions,
  ordering, failure/cancellation behavior, cleanup, and observability.
- Add characterization evidence when existing tests cannot establish behavior
  preservation. Do not introduce test-only production seams, untyped
  monkey-patching, or hollow forwarding tests to manufacture coverage.
- Complete the split through focused regression/preservation evidence, current
  line-limit guards, type checking, and the applicable build/domain battery.

Report exact before/after measurements, changed boundary, commands and results,
and any remaining over-limit file as unresolved. Do not weaken the cap, add an
exception, change public behaviour, update quality scores, or perform an
unrequested commit, push, or deployment merely to complete the split.
