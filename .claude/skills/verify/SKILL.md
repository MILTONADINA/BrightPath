---
name: verify
description: Use when verifying a BrightPath change or a finding's closure against the canonical battery.
---

# BrightPath verify adapter

Use `docs/audit/VERIFICATION.md` for the claimed domain's commands, objective
expectations, receipt rules, and evidence publisher. Use
`docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` to identify the guarantee
being proved, and `docs/architecture/MASTERPIECE_WORKFLOW.md` when deciding
closure or lifecycle state. Current canonical requirements govern over this
adapter and historical logs; material unresolved conflicts block the affected
claim.

## Execution contract

- Before closure or final sign-off, invoke the independent
  `verification-gatekeeper` agent using
  `.claude/agents/verification-gatekeeper.md` and the current canonical battery.
  Its review is a recorded process control; an unavailable review leaves that
  requirement open and cannot be replaced by the implementation author's claim.
- Select the domain from the claim and evaluate every applicable check in the
  current canonical battery. A skipped applicable check is not PASS; `N/A`
  requires the governed reason and approver.
- Quiesce writers and bind the run to exact admitted inputs before execution;
  recheck them afterward.
- Reuse existing evidence only when its governed source and evidence bindings
  remain current. Do not repeat a passing check solely for a progress update;
  retain the fresh-process requirement for the Tier A receipt that convergence
  depends on (docs/architecture/MASTERPIECE_WORKFLOW.md, INV-VERIFY-053).
- Run the current repository-owned entry point, including the Edge Function
  wrapper rather than Deno with caller-selected permissions or dependencies.
- Capture the exact command, exit status, decisive raw output, source identity,
  environment/tool identity required by the check, and all limitations.
- Compare only with the battery's current objective expectation. Do not explain
  away a mismatch, reuse stale same-commit prose, or let one surface's green
  substitute for another surface or for the production-mode artifact.
- Report `PASS`, `FAIL`, `INDETERMINATE`, or governed `N/A` per check. Any
  applicable non-PASS prevents the corresponding closure or completion claim.
  Killed, timed-out, partial, skipped, flaky, stale, moving-source, or
  artifact-less work cannot be reported as PASS.
- Publish evidence only through the repository's current validated mechanism.
  A manually appended table or agent assertion cannot close a finding or
  advance masterpiece lifecycle state.

Complete the requested verification and report its evidence and limitations.
For implementation tasks, continue through fixing failures introduced by the
change and obtaining current affected evidence; no separate approval is needed
between those local steps. Test targets and credentials must match the
battery's declared environment; local evidence does not authorize production
actions.
