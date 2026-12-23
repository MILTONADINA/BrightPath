# b86 cloud re-verify: approver grants, the repair of round 4

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/approver-grants-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `08cd77d90c614c0711f8d75d6f7578a3187a6f9b`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-approver-grants-r4-fix1-recheck-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-approver-grants-r4-fix1-recheck-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

## Your role

You are an independent, READ-ONLY verifier of permission and tenant-scope code. You wrote none of this work. Every wiring wave
waits on it. Change no product file; a file mutated in place for a proof is restored exactly, one mutant at a time, and
`git status --porcelain` shows only your report before you commit.

## What to read

- The round 4 findings: `git fetch origin feature/cloud-verify-approver-grants-r4-20261222`, then
  `git show origin/feature/cloud-verify-approver-grants-r4-20261222:docs/evidence/cloud-verify-approver-grants-r4-report.json`.
- The builder's repair report on your base: `docs/evidence/approver-grants-r4-fix1-report.json`.
- The repair: `git diff fe42af5a16..08cd77d90c`.

## The fixed list, each with its own line in `criteria`, PASS or FAIL with its proof

1. The four findings of the round 4 report: the letter case of person ids; the TENANT-scope duty; the undefined school; the
   exit blocked by withdrawn nominations. Each closed, with its test failing when the repair is removed.
2. The new permission code that closes the reverse order: ALL four grant writers (naming, `issueGrantIn`, `writeRoleGrant`,
   reinstate) take the school lock then the person lock and run the same held-duty check; a tenant-wide reinstatement reads
   duties at every school; a duty-rule read past 200 pairs refuses instead of passing on a partial list; the two-connection
   proof uses the real writers on real PostgreSQL (say whether you could run it; if not, judge it by reading and list it
   under `not_done`).
3. A regression run of the approver and grant-writer tests, and the ratchets [36], [43], [44] of
   `scripts/ci-local-gates.sh`; list each section's last line.
4. The builder's own list of what still REFUSES rather than admits (a grant refused after a withdrawn nomination; a long
   nomination history blocking new grants; V8, V9, F8, F9): judge each as blocking or follow-up under the rule below.
5. The builder reports ten failing tests it says are not from this round (three in the controller-ratchet and G3.3 specs
   naming finance code; seven in release-authority and effect-fence censuses): for EACH say whether it is red on dev
   `44978dfb4c` too (run it there in a second worktree).

A NEW finding blocks only if it lets money be wrong, crosses a tenant or school boundary, or bypasses sign-in or
permissions; this piece is permission code, so a real bypass blocks. Everything else goes under `follow_ups`.

## Verdict

Commit `docs/evidence/cloud-verify-approver-grants-r4-fix1-recheck-report.json` with `verdict` (ACCEPT or FIX), `head`,
`criteria` (command and last line), `dev_reds` (test, red on dev yes or no), `findings` (only what makes it FIX, each with
its kind), `follow_ups`, `not_done`. ACCEPT: points 1 and 2 pass, the regression run passes apart from tests red on dev, and
there is no new blocking finding. Your final message starts with the verdict line.
