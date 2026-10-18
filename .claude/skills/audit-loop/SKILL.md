---
name: audit-loop
description: Use when running a domain-scoped BrightPath audit learning round.
---

# BrightPath audit-loop adapter

This domain adapter uses the shared round contract in
[`masterpiece-round/SKILL.md`](../masterpiece-round/SKILL.md); it does not
create a separate audit lifecycle or evidence publisher.

Use `docs/architecture/MASTERPIECE_WORKFLOW.md` for lifecycle and authority
decisions, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` for the domain's
clauses, and the domain section of `docs/audit/VERIFICATION.md` for its proof
requirements. Load product, architecture, security, surface, or operational
specifications when a finding crosses those boundaries.

## Execution contract

- Obtain the domain, mode, admitted corpus, semantic task, model/tool boundary,
  and current source identity only from validated canonical state. A manual
  agent dispatch can help investigate or repair; it cannot manufacture
  qualifying round evidence.
- Distinguish current-impact reachability from activation reachability.
  Containment may block harm now; it cannot certify dormant implementation or
  erase an activation blocker.
- Complete the assigned learning round through independent adjudication,
  clause-backed repair, verification, and its validated record transition.
  Keep unresolved decisions and owner actions visible. A learning round does
  not increment the frozen-repeat counter or establish production completion.
