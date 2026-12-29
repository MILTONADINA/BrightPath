# b1229 cloud re-check, security (sign-in and permission), ahead of everything: platform operator authority only without a tenant

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/platform-operator-tenantless-20261223`; `git rev-parse HEAD` must print `91721ad4dd` (if the branch moved, cut your branch at
> `91721ad4dd` on a clean tree). Deliver ONE new branch `feature/cloud-verify-operator-tenantless-91721a-20261222` holding ONLY
> `docs/evidence/cloud-verify-operator-tenantless-91721a-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. The repository is public: give findings by id, file and line, never exploit steps.

The verdict at `ca8899d2a8` was FIX (F1 to F4: a school account that holds a platform grant gained platform authority; F4 through recovery assist,
`identity-recovery-assist-target.helper.ts:79-87`). CHANGED, as stated: ONE function (`platformOperatorAuthorityRead` /
`holdsLivePlatformOperator`: no tenant AND a live grant) at every site that admits or widens: F1 to F4, the administrator invitation, invitation
ceiling and acceptance, exits, `/me/capabilities`, release-owner, step-ups; the last-operator floor counts only holders with authority; the raw
grant row is still read, by name in the clause, for: second factor, join refusal, duplicate grant, and the recovery-assist TARGET (lines 72-76: a
school member holding the row gets no link); INV-AUTHZ-355 rewritten, INV-AUTHZ-356 gained a lock rule; races: an application-side lock (profile row
FOR UPDATE, else `auth.users` FOR UPDATE, the grant re-read after it; sign-up check, RPC and configuration in ONE transaction). Tests: targeted
30 of 30, a site table 47 of 47; two older tests inverted (role-grants-candidates; W2-05a). NOT PROVEN: the lock SQL never ran on real PostgreSQL
and there is no two-connection race test (no Docker).

JUDGE, each its own line in `criteria`, with file and line:
1. Try F1 to F4 again by reading the real routes and tests: with a school account holding a live platform grant, is every one refused, with pinned
   status codes (not a 4xx range)?
2. HUNT for a site the function missed: any other read of a platform grant row that admits or widens. The builder says 224 census rows are covered
   only by a source-count check: read at least 15 of those yourself, chosen by you, and say for each whether it admits anything.
3. The last-operator floor: can the last tenantless operator be removed; can a school-bound holder still be counted?
4. The lock: are the order and the re-read right by reading? State exactly what a two-connection test on real PostgreSQL must show (it becomes an
   owed proof).
5. Is each of the two test inversions right?
6. Open items the builder names: bootstrap still counts inert rows; the release-owner revocation trigger does not look at tenant; staff import and
   the onboarding invitation profile bind a tenant with no join refusal: severity of each, and is any a way back to F1 to F4?

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (severity, file, line), `owed_proofs`, `follow_ups`, `not_done`. A HIGH finding:
commit and push the report at once, then go on. Your final message is one line starting with the verdict.
