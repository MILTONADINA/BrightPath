# b1229 cloud feature build: research-grants

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-item-research-grants`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these roadmap items (finished feature code is the goal; this is not a repair, proof or scout):

- **J016** (Half-coded): Supply the governed research_panel_members lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): research_panel_members is read at backend/src/university/university-research-review.helper.ts:102, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.
  Lane: `backend/src/university/**`, `backend/src/university/university-research-review.helper.ts`
- **J017** (Half-coded): Supply the governed research_capability_grants lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): research_capability_grants is read at backend/src/university/university-research-capability.service.ts:32, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.
  Lane: `backend/src/university/**`, `backend/src/university/university-research-capability.service.ts`
- **J018** (Half-coded): Supply the governed staff_research_qualifications lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): staff_research_qualifications is read at backend/src/university/research-supervisor-facts.helper.ts:44, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.
  Lane: `backend/src/university/**`, `backend/src/university/research-supervisor-facts.helper.ts`
- **J019** (Half-coded): Supply the governed supervisor_conflict_declarations lifecycle
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed, check it): supervisor_conflict_declarations is read at backend/src/university/research-supervisor-facts.helper.ts:48, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is a reviewed static gap.
  Lane: `backend/src/university/**`, `backend/src/university/research-supervisor-facts.helper.ts`, `backend/src/university/university-research-examiner.service.ts`, `backend/src/university/university-research-supervision-read.service.ts`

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

Commit and push after each finished item. Report `docs/evidence/cloud-reports/b1229-item-research-grants-report.json`: `verdict` (DONE or PARTIAL), per item
`built` / `already on branch X` / `not done why`, `questions`, `owner_questions`. The repository is public: name weaknesses by id and file only.
Your final message is one line starting with DONE or PARTIAL.
