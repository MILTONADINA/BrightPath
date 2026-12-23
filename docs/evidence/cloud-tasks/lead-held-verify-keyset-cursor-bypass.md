# b86 cloud verdict: the callers that bypassed the cursor helper (BM-062, BM-076)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/keyset-cursor-bypass-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-keyset-cursor-bypass-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-keyset-cursor-bypass-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and school isolation. Judge `git diff dc8d7138d0..HEAD`: (1) every entry the builder marks
patched: a foreign or sibling-school cursor id behaves like an unknown one; (2) every entry marked already scoped: true? (3) find a caller-supplied
cursor that still reaches Prisma or raw SQL unscoped and is on neither list; (4) no page skips or repeats rows; no gate or baseline moved. Run the
piece's tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
