# b1229 cloud join: integration 8ab (payroll, sign-up, billing)

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` (current head). Deliver ONE new branch `feature/q-integration-8ab-20261229`; push only that branch; open no pull request; merge
> nothing into dev; no rebase, no force. Call no MCP tool.

ONE piece (CTO 12-30, second ruling): payroll `bdaeaf37e1`, PAYROLL STAYS SWITCHED OFF. Sign-up and billing are NOT in this lane (a later lane).
It also completes J097 (leave requests on the stored grant). After the merge, check and report: can a person holding ONLY the named leave grant
really file and decide leave from the portal menu (real guard chain, catalogue rows for every read and act the screen needs, other school and support
session refused)? If a screen or a row is missing, BUILD that part in this same lane (own commit after the merge; spec row and failing test first;
MUI, pickers not typed ids; new catalogue rows with pending ids of at least three segments, on no release list; then run
`backend/src/release-catalogue` and the production-mode admission census spec, and only the tests you add). A leave decision is an approval: the
requester never decides their own request.

Merge only: `git merge`, generators and pin writers (never by hand), tsc, commit, push. No other tests or sections. Never the Dart client. Keep migration
names; say how many are added and in which order. At most 20 minutes of conflict work per piece, else leave it out with one line. No guard, predicate
or test dropped. Run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; never register or baseline a
table. Merge the then-current origin/dev again before the last push. The repository is public: never read .env or settings files.
Report `docs/evidence/cloud-reports/b1229-join-integration-8ab-report.json`: `verdict`, `head`, `in`, `out`, `hand_lines`, `leave_check` (file and decide: yes or no, with file:line).
Your final message is one line: READY 8ab <head>: in, out, hand lines, leave file/decide yes or no.
