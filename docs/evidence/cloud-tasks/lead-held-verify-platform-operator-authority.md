# b86 cloud verification: platform operator authority

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/platform-operator-authority-20261223` (built on the Mac), NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-platform-operator-authority-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-platform-operator-authority-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier of sign-in and permission code. You did not build this: try to get in without a
live grant. Source: `docs/evidence/cloud-tasks/assessment-platform-admin-label.md` on the briefs branch.

## The fixed list, each with its own line in `criteria`

1. Over every one of the 144 routes: role row with no grant, revoked grant, expired grant, tenant-scoped row are refused (or,
   on mixed routes, lose the platform role); a live grant behaves as before. The table test fails when the check is removed.
2. Nothing is admitted that was refused on the base (the change only narrows).
3. No non-test code still reads the platform label outside the one helper; try the role spellings (`super_admin`, any case).
4. An impersonation header and a web support session are refused on every route.
5. The out-of-scope list is complete (edge functions, row-security helpers).
6. Own tests, the type check, [36], [43], [44]; each last line.

A finding blocks if a tenant boundary is crossed or sign-in or permissions are bypassed; the rest go under `follow_ups`.
Report `verdict` (ACCEPT or FIX), `head`, `gates_on_head`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final
message starts with the verdict line.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
