# b1229 cloud join: integration 8aa (integrations without the governed catalogue)

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` (current head). Deliver ONE new branch `feature/q-integration-8aa-20261229`; push only that branch; open no pull request; merge nothing
> into dev; no rebase, no force. Call no MCP tool.

Join `56b4b67ce2` (origin/feature/cloud-b1229-item-integrations, ACCEPT) onto current dev, TAKING OUT the governed catalogue: its tables (governed_catalogue_*),
their migrations, prisma models and the code that reads or writes them (the split is built separately; there is never a second version of a table). If other
code in the branch needs them, name it in the report and hold ONLY that part (routes not mounted, listed in `out`). Nothing that stays may be left admitting
without its guard. Hand-merge authored files only; every generated file is dev's version plus ONE generator run. NO Dart client, NO migration renumbering.
At most 15 minutes of conflict work per part: what takes longer is left out with one line. Then tsc, generators' --check, the migration order check,
`node scripts/check-domain-persistence-contract.mjs`, `node scripts/check-migration-rls.mjs`, and the specs of the files you removed from or edited.
No allowlist or baseline entry; no `as any`. The repository is public: never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-join-integration-8aa-report.json`: `verdict`, `head`, `in`, `out` (with reason), `hand_lines`.
Your final message is one line: READY 8aa <head>: in, out, hand lines.
