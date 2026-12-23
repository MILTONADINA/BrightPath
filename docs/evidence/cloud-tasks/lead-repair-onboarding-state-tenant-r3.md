# b86 cloud repair: onboarding lists refuse a foreign cursor like every other list (BM-154)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: branch `fix/onboarding-state-tenant-20261223` with `origin/dev` `69ac3027d6` (or newer: say which) MERGED into it. DELIVER BY ADDING
> COMMITS TO THAT SAME BRANCH (fast-forward push only, never force); open no pull request; merge nothing into dev. Commit
> `docs/evidence/onboarding-state-tenant-r3-report.json` on it. Call no MCP tool.

## Do, in this order

1. THE FAULT: `backend/src/onboarding/onboarding-state-page.helper.ts` about lines 50-61: its own cursor pre-check bypasses dev's cursor refusal: a
   foreign or unknown cursor must answer 400 "Invalid pagination cursor" (`API-PAGE-AC-002`). REMOVE the private pre-check and use dev's scoped
   keyset helper (`backend/src/common/keyset-cursor-scope.helper.ts`) so the cursor is bound to tenant, school and query like every other list.
   RED FIRST: the dev spec that goes red on the merge (find it and name it), then green.
2. Rename the invited-administrator case to say what it is (a label holder: unchanged), claiming nothing about the designed chain.
3. Everything else stays as accepted: the tenant-scoped reads and the adoption of a user's own NULL-tenant row.
4. Run sections `[36]` `[43]` `[44]` on the merged tree, both check scripts, tsc, the onboarding spec files and the cursor specs.
Report: red and green lines; test files with counts; the three ratchets' last lines. Your final message starts with `FOR VERDICT <head>`.
