# b86 cloud re-check: zero-role fail-closed with a wider sweep, auth code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/zero-role-fail-closed-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `7341aa02c8` (short form);
> otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-zero-role-r3-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-zero-role-r3-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The earlier FIX (`origin/feature/cloud-verify-zero-role-r2-20261222:docs/evidence/cloud-verify-zero-role-r2-report.json`) was on `4c49c2d9d1`: one
missed site. CLOSED: `GET logbooks/pending-count` binds a caller with no role to their own units (not routed through `isInstructorOnlyCaller`,
because that helper also restricts label TEACHERs, who see the school-wide count on this route on dev). A WIDER SWEEP this time. Searched:
predicates named is/has...Staff, Admin, Privileged, Only, Exempt, Wide, Restricted, Caller, Role; negated role membership; `every()` on roles;
restrictions keyed on holding a restricted role; switches on role; computed tenant-wide flags; `?? true`; `?? {tenantWide:true}` defaults;
`roles.length` branches. CLOSED NOW, all latent behind `RolesGuard`, red first 7 of 22: assessment school scope returned `{}` (the whole tenant)
for no role; exam visibility gave drafts; the invoice payer check was skipped; the transport driver restriction was skipped; the broadcast policy
allowed every audience.

Each with its own line in `criteria`, with file and line:
1. The pending-count site and each of the five closed sites: a zero-role caller now gets the narrow result; a label holder is unchanged.
2. FOUND AND STATED FINE, judge each claim: computed tenant-wide flags come from role rows; `!actorUserId -> tenantWide` (owner analytics and
   dashboard), `actorScope ?? tenantWide` (credit note, overcredit) and a boarding non-HTTP default are keyed on a missing ARGUMENT, not on roles:
   IS A MISSING ARGUMENT REACHABLE FROM A REQUEST (answer per site, with the callers); the listed refused-or-empty sites; teacher-branch defaults
   bound to own or assigned records; the warden clamp left alone.
3. Four old assertions changed, each stated the old rule: check each is a correction.
4. Sweep once more yourself: name any site of the same kind that is in neither list.
NOT changed, ruled a separate piece (BM-178), do not report as new: messaging: the GET message routes are `@SkipRoles` and ask no capability; a
no-role participant reads their own conversations with no relationship-currency filter.
Stated: 74 suites, 2224 of 2224; tsc 0. Run the piece's specs, `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
