# b86 cloud verdict: wave c2 slice, boarding welfare and staff assignments (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-c2-boarding-hr-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `861eb02904` (short
> form); otherwise stop and report (dev is already merged in). Deliver ONE new branch `feature/cloud-verify-wave-c2-boarding-hr-20261222` cut
> from that head, holding ONLY `docs/evidence/cloud-verify-wave-c2-boarding-hr-report.json`; push only that branch; open no pull request; merge
> nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. Read FIRST: `2ae2af4bce` (a scheduled ending used to block a revocation, for
boarding welfare AND staff assignments: several endings are now allowed and the earliest wins; a correction still refuses a row that has an
ending) and `3711510161` (the join: only the boarding caller of the approver replacement).

Judge, each with its own line in `criteria`, with file and line:
1. Every query on the six new routes for a tenant AND a school predicate. The builder removed the school filter and saw six tenancy rows
   fail: repeat that for one route in the working tree, then restore (`git status --porcelain` empty before you write the report).
2. "Earliest wins": can anyone add an ending without authority; can a later ending ever extend access; two endings written at once (say
   which lock or constraint decides).
3. History is append-only.
4. RLS and `tenant_id` on the new tables; migration order.
5. The six catalogue entries (classification; the history reads are read-only).
6. The three two-actor and three single-actor duty entries: is each single-actor one justified by a spec line?
7. No shrink-only list grew.

KNOWN and being repaired on top by the builder; report them but do NOT hold on them: a revocation does not cancel a replacement a correction
scheduled but not started (access resumes on that date); the employment view lists assignments without endings; gate [93] wire contract F15;
gate [72] FR-008 six JSON columns; regenerated artefacts are not on this head by design.

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `known_seen`, `follow_ups`, `not_done`. Your final message starts with the verdict line.
