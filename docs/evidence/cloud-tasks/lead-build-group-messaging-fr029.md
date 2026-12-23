# b86 cloud build: group messaging rules (31:FR-029, BP-MESSAGE-GROUP-001)

> CLOUD FORM (CTO, 2026-12-23, order O86). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-direct-message-proof-fix3-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-build-group-messaging-fr029-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-build-group-messaging-fr029-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The rules (decided; write each as a spec row of FR-029 in `features/feature-31-record-boundaries.md` FIRST)

1. A group is managed by its creator and by staff holding the group-manage operation for that school. Nobody else adds or removes a
   member; a role name grants nothing.
2. A member who joins sees only messages sent after joining.
3. A removed member loses access to the group and its history. Their own sent messages stay for the remaining members.
4. Every add and every removal is recorded (who, whom, when).

## Task

For each rule: the spec row, a failing test, then the smallest change. Membership is checked at send, read and effect time
(FR-029): history, search, notifications and unread counts included. Every query carries the tenant and school predicate. Where
no grant source can give the group-manage operation today, the creator path works and the staff path refuses; say so.

Lane: the messaging module (`backend/src/messages/**`) and its tests, the FR-029 rows in that feature file, an additive migration
in your own block only if a record needs one. Run only the tests you write or the spec names, the type check and the two checks.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

Every controller is registered in a module, and where routes changed the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their
own commit. That is building, not testing.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.
