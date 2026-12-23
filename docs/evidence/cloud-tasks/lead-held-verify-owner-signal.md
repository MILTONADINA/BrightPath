# b86 cloud verdict: owner routes and owner signal, permission code in the trusted base (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-signal-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `ddc5f9e871` (short form);
> otherwise stop and report. Judge the builder's OWN commits (its base merges the reader list `6d853c6795`, the tenant owner record
> `afb4b10130` and the portal entries `1db79b1176`). Deliver ONE new branch `feature/cloud-verify-owner-signal-20261222` cut from that head,
> holding ONLY `docs/evidence/cloud-verify-owner-signal-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. WHAT: (1) ROUTES: a decorator `@AdmitsRecordedTenantOwner()` on seven
controllers (create school, move, slug and domain claims, rename, archive, staff transfer, topology read) and ONE branch in `RolesGuard` after
its principal and tenant-claim checks: the live recorded tenant owner is admitted with the tenant's scope even with no role label; `@Roles` stays
for everyone else. (2) SIGNAL: `GET /me/capabilities` emits nine ids from one closed backend list (`tenant.delete` left out) for the live owner
only; none when impersonated; none on a release runtime; the list is pinned to the guard's map by a test.

Each with its own line in `criteria`, with file and line:
1. The builder flags one thing: the branch runs BEFORE the role check, so a founder who is owner AND labelled now gets tenant scope: does that
   widen anything the label gave (which schools could such a person act on before and after; cite the spec row)? Answer in `scope_ruling`.
2. Every undecorated route, and every label holder on a decorated route, behaves exactly as before (the 178 `RolesGuard` specs unchanged).
3. The TCB closure.
4. The owner check: live record; same tenant as the session; ended record refused; impersonation refused; an owner of tenant A acting on a school
   of tenant B answers like an unknown school (the builder tested rename: repeat it for archive, move and staff transfer).
5. Tenant predicates on every read and write the seven routes reach. The builder names FOUR claim queries with no tenant predicate "by design"
   (the global slug and domain namespace: `slug-claim.helper.ts:68`, `slug-claim.service.ts:81`, `domain-claim-write.helper.ts:87` and `:131`): can
   a caller read, expire or take another tenant's claim through them? Answer in `claim_ruling`.
6. Step-up: every write needs `TENANT_LIFECYCLE` with a second factor.
7. The admitting tests run the real guards with an owner who has an `access_grants` row and the record only (rules file); the two existing claim
   tests that now "mock the gate": is anything lost?

Known and not holding: the owner routes are absent from the release catalogue (a release runtime refuses them); push-checks fails on migration
order and gate `[72]` because of the owner record branch in its base (the joined copy in integration 2 is the one that lands).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `scope_ruling`, `claim_ruling`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message starts with the verdict line.
