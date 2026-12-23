# b86 cloud verdict: stale rows on the level and subject screens, one write-outcome rule (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/portal-levels-degraded-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `7e49be0f2e` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-portal-stale-rows-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-portal-stale-rows-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Dev `b1381a0371` is merged in; against dev the delta is 9 files. The FIX on `150d18b068` was a stale row actionable
(`origin/feature/cloud-verify-portal-levels-degraded-r2-20261222:docs/evidence/cloud-verify-portal-levels-degraded-r2-report.json`): the levels page's
submit guard, supersede and Save now follow the current-read flag (red first); AND the same fault on the Subjects screen (BM-157): archive,
supersede, Create and submit follow the current-read flag, 2 cases red first; banner, variants read and history switch stay on `online`. AND A
CTO RULING to judge as deliberate (BM-141): ONE write-outcome rule for both screens and the supersede dialog: a 4xx refusal is refused; 408, any 5xx
or a lost response is indeterminate ("could not confirm") and the list is read again; every save carries an intent id and `Idempotency-Key`; the
FR-006 row amended first (PROVISIONAL); PINNED TEST CHANGED, `LocalePolicy.AC-005.test.tsx`: before a 500 on a level save showed "not saved", after
"could not confirm", read again, one POST; the old case keeps its assertions with a 400. vitest related 22 files, 202 pass; type check 0.

Each with its own line in `criteria`: no action on either screen can be taken from stale data (walk every button and form, a re-read in flight and a
failed re-read included); the write-outcome rule is applied everywhere it says, and a retry after "could not confirm" cannot create a second record
(same intent); the changed pin loses no assertion; no claim from stale data. Run the locale screen tests and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
