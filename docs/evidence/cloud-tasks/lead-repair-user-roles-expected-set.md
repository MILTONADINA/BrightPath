# b86 cloud repair: the server refuses a role save made from a stale read (ledger BM-064)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` (current head; say which), NOT the base the rules file names. Deliver ONE new branch
> `fix/user-roles-expected-set-20261223`; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/user-roles-expected-set-report.json` on it. Call no MCP tool.

## Why

The Manage roles dialog saves a FULL role set, so a save made from a read that predates another write re-grants a removed role. Three client
repairs cannot close it (`origin/feature/cloud-verify-manage-roles-f1-dev-r3-recheck-20261222`, findings F1 and F2). The server closes it.

## Do, in this order

1. Spec row first.
2. FAILING real-route tests first on the REAL guard chain (rules file, THE ADMITTING CASE): two saves from a stale state: the second gets 409;
   a dialog reopened while a save is pending; a change made elsewhere while the dialog is open; the same expected set repeated is idempotent.
3. Server: `PUT /user-roles/:id` (and `/:id/account` if it writes the same set) takes the EXPECTED PREVIOUS role set, or a version the existing
   read returns: choose what the read can supply WITHOUT a migration (if one is needed: additive only) and compare it INSIDE the writing
   transaction, under the lock that serialises the write. A mismatch answers 409 with a stable error code and writes nothing. Every other
   caller of these routes (`EditUserRoleDialog` and any other) sends it too: list them.
4. Client: start from the round 3 repair (`git merge --no-edit origin/feature/cloud-manage-roles-f1-dev-r3-20261222`; its three fixes stay).
   `ManageRolesDialog` sends the expected set it loaded; on 409 it refetches and SHOWS what changed, never silently retrying. MUI only.
5. The DTO change means `openapi.json` and the clients must be regenerated: LIST that under `to_regenerate`, do not regenerate (it joins the
   reads integration).

Run your tests, the type checks of what you touched and the two check scripts. No gate or baseline edit. Your final message starts with
`FOR VERDICT <head>`.
