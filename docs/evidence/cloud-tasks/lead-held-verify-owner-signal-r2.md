# b86 cloud verdict: owner routes and owner signal, new head, authorization code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/owner-signal-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `4c11adaad7` (short form);
> otherwise stop and report. It replaces `ddc5f9e871`, whose verdict is void. Judge the builder's OWN commits (its base carries the reader
> list, the tenant owner record and the portal entries).
> Deliver ONE new branch `feature/cloud-verify-owner-signal-r2-20261222` cut from that head, holding ONLY `docs/evidence/cloud-verify-owner-signal-r2-report.json`;
> push only that branch; open no pull request and comment on none; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of authorization code. WHAT CHANGED, in the builder's words: the owner path now runs ONLY where
`RolesGuard` would refuse (both of its refusals, through one hook, `admitOnRoleRefusal`), so a labelled owner keeps the label's scope; the route
cases run on a tenant the product provisions, invites and accepts (one school with no parent): there the owner renames it, sees it in the
topology and claims slug and domain, and archive refuses it for having no group; create, move, transfer and archive use a group fixture, since no
product path makes one; another tenant's ids in bodies (create root, move destination, transfer staff, source, destination) answer like unknown ids.

JUDGE HARDEST, each with its own line in `criteria`, with file and line:
a. The hook is inside the role guard every label-gated route passes through: prove it can admit ONLY on the owner routes this piece names and
   ONLY a live owner grant of THAT tenant. Walk EVERY way `admitOnRoleRefusal` can return true; any other route, an ended or revoked grant,
   another tenant's owner, an impersonated session, a missing or malformed session: refused exactly as before; the existing `RolesGuard` specs are
   unchanged and green.
b. The admitting tests run on the real guard chain with `access_grants` rows only (a session stub on `SupabaseGuard` is allowed, nothing else).
c. Tenant AND school predicates on every route it opens; no oracle on a foreign id.
d. Which routes are proven only on the group fixture (no product path makes a group, so they count for nothing yet): name them in `group_only`.
e. Inherited reds: one G2.6 case and two push-check items come from the owner record branch below it and clear on dev (17 of 17 on the reader
   list head): confirm they are inherited and not this piece's.
f. Mutants, one command each, restore: the tenant match in the hook, the grant liveness check, the route restriction.

Also: the owner routes are absent from the release catalogue (a release runtime refuses them): known, not holding.
Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `group_only`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in
or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message starts with
the verdict line.
