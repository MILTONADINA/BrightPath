# b1229 cloud build: school set-up doors

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-school-setup-doors`; push only that branch; open no pull
> request; merge nothing into dev. Call no MCP tool. No migration without a number from the CTO (ask with QUESTION).

The gap (read on dev, not run): the school administrator's STORED grant (the one the invitation chain writes) opens no door on the two routes
every teaching journey starts from: `POST /classes` (RolesGuard with `@Roles(CLASSES_WRITE_ROLES)`) and staff creation (`POST /staff` with
`@Roles(ADMIN)`, and the staff import). So no class section and no teacher's staff row can be written through the chain.

Classes: an ACCEPTED branch already admits the grant on `POST /classes`: `origin/feature/cloud-b1229-class-section-create` (head `6b86994737`;
verdict on `origin/feature/cloud-verify-b1229-class-section-create-6b8699`). Merge that branch into yours first (plain merge) and use its one
mechanism (`auth/role-grants/school-grant-route.ts`); do not write a second one.

Do, spec first:
1. Feature rows for creating a class or class section and for creating a staff member (and the import) say who may do it, by capability.
2. Failing tests first, over the real routes with the real guard chain: a school administrator admitted by the invitation chain's grant (access_grants
   rows only) creates a class section and a staff row for a teacher; a signed-in person without the capability is refused; another school and
   another tenant are refused; the old role-label path is refused where the rule is now the capability, or kept only where its row says so.
3. Admission by the stored grant; the service queries carry tenant AND school predicates.
4. A NEW operation cites its own pending requirement id (BM-242 paragraph in the rules file), on no release list; no requirement register edit.
5. Every count moved by its writer. Run the whole test folder of every folder you touch, the type check and `[36]` `[43]` `[44]`.

A change to stored rows, a money rule, a gate script, baseline, workflow or protected file: do not make it; write `QUESTION:` in the report.
Report `docs/evidence/cloud-reports/b1229-build-school-setup-doors-report.json`. Your final message is one line starting with DONE or PARTIAL.
