# b86 cloud verdict: self sign-up, part B, tables and money (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/signup-integration-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `2a33f40930` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-signup-b-20261222` cut from that head; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/cloud-verify-signup-b-report.json` on it. Call no MCP tool.

You are an independent, READ-ONLY verifier of migrations and money. Each with its own line in `criteria`, with file and line:

1. RULE 1 REVIEW of the TWELVE new tables (gates `[62]`, `[72]`, `[17]`: scope class, RLS, `tenant_id`, who can read and write). One row per
   table in `table_review`: name, class, what `anon`, `authenticated` and `service_role` can do (check DEFAULT grants:
   `20260420140000_grant_postgrest_access.sql` gives service_role ALL on every new table, so a narrower GRANT without
   `REVOKE ALL ... FROM service_role` changes nothing), `tenant_id`, and SAFE or NOT SAFE with the reason. Without your written SAFE nobody
   adds a table to a reviewed list.
2. Trial and payment: `school_trial_payments` (amount is a Decimal: it must travel as a string; the builder is fixing the wire contract red);
   the 30-day trial and the read-only state after it: can a trial be extended or restarted by repeating a request; can a payment be recorded
   twice; what happens on a provider callback replay. Answer each in `money_review`.
3. Migrations `20261223221200` to `20261223222000`: order and restore notes.

KNOWN open reds, report but do not hold on them: four commercial-policy routes with no release catalogue row (being ruled); gate `[28]` and `[60]` lines; the wire contract. Run the piece's spec tests only.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `table_review`, `money_review`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit the report with it and PUSH at once, then go on.
Your final message starts with the verdict line and the count of SAFE and NOT SAFE tables.
