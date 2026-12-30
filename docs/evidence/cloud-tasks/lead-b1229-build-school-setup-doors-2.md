# b1229 cloud build: school set-up doors 2 (BM-263, BM-264)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> FIRST: `git ls-remote origin refs/heads/feature/cloud-b1229-school-setup-doors`. If that branch exists AND its report
> `docs/evidence/cloud-reports/b1229-build-school-setup-doors-report.json` is on it (the first doors piece has delivered), build on its head;
> otherwise the base is the current `origin/dev`. Deliver ONE new branch `feature/cloud-b1229-school-setup-doors-2`; push only that branch; open
> no pull request; merge nothing into dev. Call no MCP tool. No migration without a number from the CTO (ask with QUESTION).

The gaps (found on dev 0359a2d4a9 by a proof builder, 12-29): a provisioned school has no institution level and no grant-admitted route sets it,
so calendar drafts answer ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE (BM-263); no grant-admitted route creates a grade level, so cohort publish
answers ACADEMIC_COHORT_LEVEL_INVALID (BM-264). Today level and grade-level writes sit behind RolesGuard, which refuses a grant holder.

Build grant-admitted doors for the SCHOOL ADMINISTRATOR to (a) set the school's institution level and (b) create a grade level. Same mechanism and
contract as the first doors build (brief `docs/evidence/cloud-tasks/lead-b1229-build-school-setup-doors.md`; one mechanism,
`auth/role-grants/school-grant-route.ts`, on the branch `origin/feature/cloud-b1229-class-section-create` head 6b86994737, which you merge
first if it is not already in your base; do not write a second one):
1. Feature rows say who may set the level and create a grade level, by capability.
2. Failing tests first, over the real routes with the real guard chain and a grant written by the product's own chain (access_grants rows only):
   the administrator succeeds; a signed-in person without the capability is refused with the typed error; another school and another tenant refused.
3. Stored grant on the real guard chain; service queries carry tenant AND school predicates.
4. A NEW operation cites its own pending requirement id (BM-242 paragraph in the rules file), on no release list; no requirement register,
   profile or receipt edit.
5. Every count moved only by its writer. Run the whole test folder of every folder you touch, the whole repo-contract suite, the type check,
   sections 36, 43, 44 and the "Detector self-tests" commands.

A change to stored rows, a money rule, a gate script, baseline, workflow or protected file: do not make it; write `QUESTION:` in the report.
Report `docs/evidence/cloud-reports/b1229-build-school-setup-doors-2-report.json`. Your final message is one line starting with DONE or PARTIAL.
