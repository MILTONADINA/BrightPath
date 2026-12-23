# b86 cloud re-check: group send race, repaired joined head (P5 row 47)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-group-send-replay-fix-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-group-send-replay-joined-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-group-send-replay-joined-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier. You wrote none of this work. Change no product file; a file mutated in place
for a proof is restored exactly, and `git status --porcelain` shows only your report.

The head is joined head `cfb54c26493ae9a5e1f1cc25ef2babaa41e11220` (dev `08ccbd0afd`, fix1 `b2b4fbe6f3`, a test-double
patch `05b0638054`, a regenerated reachable manifest) plus one repair. The earlier verdict:
`origin/feature/cloud-verify-auto-group-send-race-fix1-20261222`,
`docs/evidence/cloud-verify-auto-group-send-race-fix1-report.json`: FIX only for F2 and F3 and F8 (low). LIMITED re-check.

## The fixed list, each with its own line in `criteria`

1. F2 and F3 are closed by `05b0638054`, and that commit touches test doubles only, no product code.
2. The files of fix1 are byte-identical to the judged ones (`b2b4fbe6f3`) except what the repair changed; name each.
3. The replay finding: a CURRENT member's replay of a restricted message returns `contentType` `'moderated'`, empty content
   and a null `attachmentUrl`; a non-restricted replay is unchanged; the test fails without the repair. Check the repair
   report's sweep of other replay and idempotent-return paths and name any it missed.
4. Regression run of the messaging tests (`backend/src/messages`, `backend/src/communication`); the command's last line.
5. One line in the report, `removed_member`: can a person removed from a group between the check and the insert still
   receive the message? Answer yes or no with the code line that decides it.

ACCEPT means 1 to 4 hold and there is no NEW blocking finding: a new finding blocks only if money is wrong, a tenant or
school boundary is crossed, sign-in or permissions are bypassed, or moderated content is given back; the rest go under
`follow_ups`.

## Verdict

Commit the report with `verdict` (ACCEPT or FIX), `head`, `criteria` (command and last line), `removed_member`, `findings`,
`follow_ups`, `not_done`. Your final message starts with the verdict line.

## Gate sections (CTO 12-23, binding; supersedes any list of single sections above)

Run EVERY section of `scripts/ci-local-gates.sh` that the piece's changed files feed and that needs no Docker. Whenever the
piece adds or changes a file under `backend/src`, that is at least the three ratchets [36] (every backend suite reaches
product), [43] (every table is defined in a migration) and [44] (no source-only proof). List each section's last line in
your report. A red the piece causes is a failure; add no baseline, allow or exception entry.

Also check that the piece stands alone against `origin/dev` (say how many commits and files it brings) and that its module
is registered.
