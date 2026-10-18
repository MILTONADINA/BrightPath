---
name: docker-verify
description: Use when producing canonical BrightPath backend verification evidence.
---

# BrightPath Docker verification adapter

Use the backend section of `docs/audit/VERIFICATION.md` for current commands,
coverage floors, and receipt requirements. Shared evidence and independent
closure-review rules are in [`verify/SKILL.md`](../verify/SKILL.md). For another
surface, use that file and the corresponding battery section.

Use `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` for the receipt's
enforced guarantee and `docs/architecture/MASTERPIECE_WORKFLOW.md` for any
closure or lifecycle claim.

## Execution contract

- Confirm the Docker daemon is available with `docker info`; an empty log or
  launcher exit is not proof that the suite ran.
- Use `scripts/canonical-backend-verification.mjs` rather than an ad-hoc Docker
  or Jest invocation. The runner owns the isolated backend mount, volumes, and
  application-environment exclusion.
- Bind evidence to the runner's exact source and tool/environment inputs.
  Quiesce writers during the leg and preserve its raw output and receipt.
- Run the canonical receipt `check` immediately before reporting, after edits
  and commits. Reuse a receipt only when the battery's current-binding rules
  accept it; otherwise run the required verification again.

Completion means reporting the evidenced backend result and remaining
limitations. A unit-suite PASS does not establish a production build, another
surface's health, or a deployed artifact. Apply fixes within the requested
scope and obtain current affected evidence without an extra local approval
checkpoint; production actions remain subject to their existing authorization.
