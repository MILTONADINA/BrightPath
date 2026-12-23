# b86 cloud re-check: group send race, joined head (P5 row 47)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-group-send-race-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `cfb54c26493ae9a5e1f1cc25ef2babaa41e11220`; otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-group-send-race-joined-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-group-send-race-joined-report.json`; push only that branch; open no pull
> request; merge nothing. Nothing is admitted, enabled or activated. Call no MCP tool.

You are an independent, READ-ONLY verifier. You wrote none of this work. Change no product file; a file mutated in place
for a proof is restored exactly, and `git status --porcelain` shows only your report.

The head is dev `08ccbd0afd`, plus fix1 `b2b4fbe6f3` (already judged), plus a test-double patch as commit `05b0638054`,
plus a regenerated `scripts/masterpiece/reachable_files.json`. The earlier verdict:
`origin/feature/cloud-verify-auto-group-send-race-fix1-20261222`,
`docs/evidence/cloud-verify-auto-group-send-race-fix1-report.json`: FIX only for F2 and F3 (which the patch addresses) and
F8 (low). This is a LIMITED re-check.

## The fixed list, each with its own line in `criteria`

1. F2 and F3 are closed by `05b0638054`, and that commit touches test doubles only, no product code.
2. The files of fix1 are byte-identical to the judged ones (compare with `b2b4fbe6f3`; name any that differ and why).
3. Regression run of the messaging tests (`backend/src/messages`, `backend/src/communication`); the command's last line.
4. One line in the report, `removed_member`: can a person removed from a group between the check and the insert still
   receive the message? Answer yes or no with the code line that decides it. (A yes is reported; it blocks only if it
   crosses a tenant or school boundary or bypasses a permission.)

ACCEPT means 1 to 3 hold and there is no NEW blocking finding: a new finding blocks only if money is wrong, a tenant or
school boundary is crossed, or sign-in or permissions are bypassed; the rest go under `follow_ups`.

## Verdict

Commit the report with `verdict` (ACCEPT or FIX), `head`, `criteria` (command and last line), `removed_member`, `findings`,
`follow_ups`, `not_done`. Your final message starts with the verdict line.
