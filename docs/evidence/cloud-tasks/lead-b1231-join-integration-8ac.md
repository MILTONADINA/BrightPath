# b1229 cloud join: integration 8ac (with 8z and the joined pull request)

> CLOUD FORM (CTO, 2026-12-30). Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS where they differ.
> Base `origin/feature/q-join-ready-20261230`; `git rev-parse origin/feature/q-join-ready-20261230` must print
> 1f5c7cc3608d3608803f0f1824cf346242ce78d5. Deliver ONE new branch
> `feature/q-integration-8ac-20261230`; push only that branch; open no pull request; merge nothing into dev; no rebase, no force. Call no MCP tool.

Merge, ONE merge commit each, in this order:
1. `a0fdbb71c0` (origin/feature/q-integration-8z-20261229).
2. `931cc62ce8` (origin/feature/q-integration-8x-20261229, mount pricing).
3. `c7ce4ef7a5` (origin/feature/q-integration-8d-20261229: price list binding, sign-up, billing). Its report names a stale admission census and two
   unclassified platform tables: add no class entry yourself except the exact texts in `docs/evidence/cloud-tasks/lane-table-entries.txt` on the briefs
   branch; a part that needs more than the join is left out and named.
4. `d74d8e5afa` (origin/feature/q-integration-8aa-20261229).
5. portal tvet: 8y (`origin/feature/q-integration-8y-20261229`) if it is on origin, else `c5588a3387` (origin/feature/cloud-b1229-item-portal-tvet, ACCEPT).
6. `e04344b571` (J167, origin/feature/cloud-b1229-b3-j167, ACCEPT): also the join steps its report lists. Its menu entry follows later: if a
   `origin/feature/build-menu-j167-*` branch exists when you reach it, merge that too.
7. `e5bf7a6185` (origin/feature/build-handover-screen-20261230, J102, ACCEPT).
8. `163dc950c7` (origin/feature/cloud-b1229-item-research-grants, J011-J014, ACCEPT).
9. `b2a56934ba` (origin/feature/build-menu-j172-20261230) and `0d791b46df` (origin/feature/build-menu-enrol-setup-20261230): menu heads; both carry the
   menu test support of f52c2315db.
STAYS OUT: sign-up billing dunning 5ea25b8dda, payroll bdaeaf37e1, research writers 4befc0bc7e, cohort link, owner rows 36fe8f0f0c.

RULES. Generators and pin writers ONCE at the end, never by hand; then tsc; commit; push. No tests, sections or other checks. NEVER regenerate the Dart
client. Lists and the prisma schema keep both sides' entries; a product line changed on both sides is kept together when both effects fit; list each as
file:line. No guard, predicate or test is dropped. No conflict marker staged. A piece that needs more than conflicts, generated files and join-made type
errors is LEFT OUT with one line why. Keep migration names (bytes unchanged); before renaming any, compare its git blob with origin/dev and every
origin/feature/q-join-* and q-integration-* branch: the same bytes under another number means take THAT name. Say how many migrations the lane adds and
in which order.
PERSISTENCE BAR. Run `node scripts/check-domain-persistence-contract.mjs` and `node scripts/check-migration-rls.mjs`; report every finding on a table not on
origin/dev. Never register a table or add a baseline or class entry. The repository is public: no secret or personal data; never read .env or settings files.
Report `docs/evidence/cloud-reports/b1231-join-integration-8ac-report.json`: `verdict` (DONE or PARTIAL), `head`, `in`, `out` (reason), `hand_lines`.
Your final message is one line: READY 8ac <head>: in, out, hand lines.
