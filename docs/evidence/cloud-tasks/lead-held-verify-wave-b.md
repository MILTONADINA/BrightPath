# b86 cloud verdict: wave b, permission code and migrations (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-b-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `86a1d20a41` (short form);
> otherwise stop and report (it holds dev `db162397a7`). Deliver ONE new branch `feature/cloud-verify-wave-b-20261222` cut from that head,
> holding ONLY `docs/evidence/cloud-verify-wave-b-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code and migrations.

## Commits to judge (the joiner's list)

- `d89aacd926` rows (28 rows, the shipped `NamedApproverService` binding); `c7f2333df2` the J130 test; `d220e2db04` keyset paging;
  `6e2aa180d6` platform routes removed; `fb99c6e08d` the FR-008 merge; `f98f52c4c2` and `7684faddb1` review citations;
  `6de68d72b7` census mount order (a real shadowing in the harness: confirm it); `34e7956b12` the TCB list; `e3c0a2b4cf` feature 57
  clauses renumbered; 9 migrations renamed.

## Two things only an independent reviewer can give

A. RULE 1 REVIEW of exactly FOUR migration row-security allowlist entries the join needs: the tables
`redirect_allowlist_version_drafts`, `redirect_allowlist_version_publications`, `security_profile_version_drafts`,
`security_profile_version_publications` (migrations `20261223223600` and `20261223223700`). The proposed entries say: class
PLATFORM_CONTROL_PLANE, no `tenant_id` and no tenant data, platform-wide, append-only, RLS deny policy, anon and authenticated revoked,
backend service_role only, written only behind the platform operator port which refuses everyone today. For EACH table answer in
`allowlist_review`: who can read and write it under RLS and grants (check the DEFAULT grants: `20260420140000_grant_postgrest_access.sql`
gives service_role ALL on every new table, so a `GRANT SELECT, INSERT` without a `REVOKE ALL ... FROM service_role` leaves UPDATE, DELETE and
TRUNCATE); whether service_role-only is right; whether it needs a `tenant_id`; each claim of the proposed reason true or false with
file:line; and SAFE or NOT SAFE with the reason. Without your written SAFE per entry nobody adds them.

B. The joiner pinned "capability- and role-decided routes admit under impersonation (pinned as measured); named-approver routes refuse it".
Is admitting an impersonated session on those routes a hole (which routes, what can an impersonating operator do there) or the designed
behaviour: cite the spec line. Answer in `impersonation_ruling`.

Run the piece's spec tests only. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `allowlist_review`, `impersonation_ruling`,
`findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final
message starts with the verdict line and the four SAFE or NOT SAFE words.
