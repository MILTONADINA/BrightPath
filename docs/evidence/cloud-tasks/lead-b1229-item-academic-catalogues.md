# b1229 cloud feature build: academic-catalogues

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-item-academic-catalogues`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these roadmap items (finished feature code is the goal; this is not a repair, proof or scout):

- **J165** (Not started): Supply the governed progression_policy_versions lifecycle
  What is missing: no code on any branch
  Audit note (unreviewed, check it): progression_policy_versions is read at backend/src/learner-membership/learner-membership-transition.helper.ts:65, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  Lane: `backend/src/learner-membership/**`, `backend/src/learner-membership/learner-membership-transition.helper.ts`
- **J115** (Half-coded): Supply the governed subject_catalog lifecycle
  What is missing: the university module; J086 untouched (owner); two migrations 2026122321000x; ten picks for the owner listed
  Audit note (unreviewed, check it): subject_catalog is read at backend/src/billing/billing-subject-catalog.helper.ts:19, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  Lane: `backend/src/billing/**`, `backend/src/billing/billing-subject-catalog.helper.ts`
- **J168** (Half-coded): Supply the governed access_duty_conflicts lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): access_duty_conflicts is read at backend/src/auth/principal-grant.store.ts:204, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  Lane: `backend/src/auth/**`, `backend/src/auth/principal-grant.store.ts`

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

Commit and push after each finished item. Report `docs/evidence/cloud-reports/b1229-item-academic-catalogues-report.json`: `verdict` (DONE or PARTIAL), per item
`built` / `already on branch X` / `not done why`, `questions`, `owner_questions`. The repository is public: name weaknesses by id and file only.
Your final message is one line starting with DONE or PARTIAL.
