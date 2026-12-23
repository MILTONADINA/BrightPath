# b86 cloud repair: the cursor join turns gate section [43] red

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cursor-scope-joined-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `22c0fe1796` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cursor-scope-joined-r2-20261223`; push only that branch; open no pull request and comment on none; merge nothing into dev.
> Commit `docs/evidence/cursor-scope-joined-r2-report.json` on it. Call no MCP tool.

## The fault

With `origin/dev` (`e686d7eb19`) merged in, section `[43]` ("Shipped code may depend only on the applied database schema": INV-CONTRACT-008,
INV-CONTRACT-031, INV-VERIFY-011, INV-VERIFY-023) is RED on the gate's own SELFTEST: "SELFTEST FAILED: assessment proxy is a canonical
pending-schema guard for its delegate calls". `[43]` passes on dev. So one of the two cursor pieces changed that assessment proxy (likely the
bypass-callers repair, routing its calls through the cursor helper) so that it no longer has the guard shape.

## Do

1. `git merge --no-edit origin/dev`.
2. Read the selftest's expectation in the gate script (READ it; nobody edits a gate script).
3. Restore the pending-schema guard around the proxy's delegate calls while KEEPING the cursor scope fix: the guard and the scoped cursor must both
   hold (a failing case first for whichever behaviour has none).
4. Run sections `[36]`, `[43]`, `[44]` and both required-check scripts on the merged head, the cursor pieces' spec files that touch the proxy and
   the type check.
Your final message: the head, the file changed, the last line of each section.
