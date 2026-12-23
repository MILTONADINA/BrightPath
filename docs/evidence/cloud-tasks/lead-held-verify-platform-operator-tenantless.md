# b86 cloud verdict: platform operator must have no school, auth code, closes a MEDIUM on dev (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `branch fix/platform-operator-tenantless-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `ca8899d2a8` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-platform-operator-tenantless-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-platform-operator-tenantless-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Clause `INV-AUTHZ-355`, on dev `b1381a0371` (dev is `e42243e27c`, not merged). THE FAULT ON DEV: the platform grant read checked the grant and an active
profile, not that the principal has NO school; a school account holding a live PLATFORM `platform_operator` row was admitted on activate,
activation-offers and the operator reads (201, 200, 200 proven red on unchanged dev); and two product routes can give an operator profile a tenant
after issue (`POST /organization/initialize`; `POST /identity/invitations/accept`). THE CHANGE, narrowing only: `holdsLivePlatformOperator` (a
tenant-less profile AND a live grant) beside the grant read; `PlatformOperatorGrantGuard` and `RoleGrantResolver.holdsOnPlatform` both call it;
`platform-operator-authority.helper` re-exports it. PREDICATES: `profiles.findUnique` by id with `tenant_id` null; `access_grants` with `tenant_id`
null, `organization_id` null, scope PLATFORM, role `platform_operator`, the principal, a current window; revoked rows and dead profiles excluded.

Each with its own line in `criteria`, with file and line: it ONLY narrows (nobody admitted before is admitted by a new path); EVERY deciding point for
platform operator authority goes through it (sweep for another reader of that grant that does not: name each); an impersonated session is refused; an
operator who gains a tenant loses platform authority at once (no cache keeps it). ADMITTING CASES as stated: real route, `access_grants` only
(activate, activation-offers, `GET /ops/signals/:journey`; controller and method guards real; no role row); stood in, none an authority decision: the
portal-session marker, the ceremony session, the step-up port, the impersonation session lookup; the app-global guards are not registered in the test
module: does that matter here? The G3.3 rows call the controller through the harness and are not the admitting proofs. New spec red on dev 3 of 9,
green 9 of 9; 46 suites, 1108 of 1108; tsc 0; the related step (4,211 files) NOT run: run the auth and platform folders. Builder's note, pre-existing:
on the Bearer path `RecentReauthGuard` requires a `tenant_id`, so a tenant-less operator can only activate from a portal session: is that a finding?
(`bearer_note`). The two route refusals (an operator cannot initialize or accept a school invitation) come later.
Report also `bearer_note`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
