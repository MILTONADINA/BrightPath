# b1229 cloud feature build: auth-saas-tenant

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-item-auth-saas-tenant`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these roadmap items (finished feature code is the goal; this is not a repair, proof or scout):

- **J005** (Half-coded): Authorize commercial offer drafting and independent approval
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): Activation uses approved offers but catalogue manage/approve cannot resolve from the closed lifecycle grant map (backend/src/tenancy-lifecycle/commercial-offer.controller.ts:68; backend/src/auth/role-grants/role-grant-module-adapters.ts:22).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/release-catalogue/**`, `backend/src/tenancy-lifecycle/**`, `features/feature-36-tenancy-lifecycle.md`
- **J032** (Half-coded): Provide approved authority for saas.trial.start
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted saas.trial.start has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts:147).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/tenancy-lifecycle/tenant-subscription-terms.controller.ts`
- **J034** (Half-coded): Provide approved authority for saas.suspend
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted saas.suspend has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/entitlement-suspension.controller.ts:83).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/tenancy-lifecycle/entitlement-suspension.controller.ts`
- **J035** (Half-coded): Provide approved authority for tenant.cancel
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted tenant.cancel has no positive grant source in the reviewed closed resolver/store (backend/src/tenancy-lifecycle/tenant-cancellation.controller.ts:77).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/tenancy-lifecycle/tenant-cancellation.controller.ts`
- **J036** (Half-coded): Provide approved authority for tenant.lifecycle.read
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted tenant.lifecycle.read has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts:98).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts`
- **J041** (Half-coded): Provide approved authority for tenant.slug.claim
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted tenant.slug.claim has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/slug-claim.controller.ts:62).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/platform/tenant-lifecycle/slug-claim.controller.ts`
- **J042** (Half-coded): Provide approved authority for tenant.domain.claim
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted tenant.domain.claim has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/domain-claim.controller.ts:67).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/platform/tenant-lifecycle/domain-claim.controller.ts`
- **J043** (Half-coded): Provide approved authority for tenant.delete
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): The asserted tenant.delete has no positive grant source in the reviewed closed resolver/store (backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts:81).
  Lane: `backend/src/auth/role-grants/**`, `backend/src/common/capabilities/**`, `backend/src/platform/tenant-lifecycle/deletion-plan.controller.ts`

FIRST, for each item: read `origin/dev` AND the pushed branches (`git branch -r`, `git log --all --oneline --grep`, `git grep` on candidate
branches). If a branch already builds it, do not build a second one: name the branch and head in the report and go to the next item. If a branch
holds part of it, continue from that part (merge it into yours, plain merge) and finish: wiring, mounted route, catalogue entry, generated
clients by their generators, criteria-to-test map. If every item is already built, stop and say so.

Then, per item:
1. Feature specification row(s) with acceptance criteria (the owning `features/feature-*.md`, else BLUEPRINT.md), then the failing test, then code.
2. Real routes over the real guard chain, admitted by a STORED grant (`access_grants`; a role name grants nothing); every query carries the
   tenant predicate and the school or resource predicate; an unbound or failing source refuses.
3. A NEW operation cites its own pending requirement id (BM-242 paragraph in the rules file), on no release list, catalogue entry disabled;
   no requirement register, release profile, enabled-screens or receipt edit.
4. Who owns a record, its creation ceremony or retention: decide for dev by the specification and BLUEPRINT.md, mark it PROVISIONAL and list it
   under `owner_questions`. A change to a money rule, to existing stored rows, a gate script, baseline, workflow or protected file: do not make
   it; write `QUESTION:` and do the rest.
5. Every count moved by its writer. Run the tests of every folder you touch, the type check and `[36]` `[43]` `[44]`. No extra proofs or repairs
   of reds dev already carries.

Commit and push after each finished item. Report `docs/evidence/cloud-reports/b1229-item-auth-saas-tenant-report.json`: `verdict` (DONE or PARTIAL), per item
`built` / `already on branch X` / `not done why`, `questions`, `owner_questions`. The repository is public: name weaknesses by id and file only.
Your final message is one line starting with DONE or PARTIAL.
