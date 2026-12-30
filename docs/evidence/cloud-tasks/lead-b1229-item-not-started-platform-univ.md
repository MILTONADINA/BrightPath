# b1229 cloud feature build: not-started-platform-univ

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-item-not-started-platform-univ`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these roadmap items (finished feature code is the goal; this is not a repair, proof or scout):

- **J091** (Not started): Supply the governed plan_entitlements lifecycle
  What is missing: no code on any branch
  Audit note (unreviewed, check it): plan_entitlements is read at backend/src/platform/platform-quota-breaches.helper.ts:64, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  Lane: `backend/src/platform/**`, `backend/src/platform/platform-quota-breaches.helper.ts`
- **J103** (Not started): Supply the governed university_courses lifecycle
  What is missing: no code on any branch
  Audit note (unreviewed, check it): university_courses is read at backend/src/university/university-chair-dashboard.helper.ts:27, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  Lane: `backend/src/university/**`, `backend/src/university/university-chair-dashboard.helper.ts`, `backend/src/university/university-chair-page.helper.ts`, `backend/src/university/university-chair-sections.service.ts`, `backend/src/university/university-dashboard.service.ts`, `backend/src/university/university-dean-dashboard.helper.ts`, `backend/src/university/university-department-delete.helper.ts`
- **J108** (Not started): Supply the governed plan_instances lifecycle
  What is missing: no code on any branch
  Audit note (unreviewed, check it): plan_instances is read at backend/src/auth-calendar-billing/auth-calendar-billing.service.ts:156, but no non-test/non-seed runtime, edge or migration DML writer was detected; this is an unreviewed candidate, not proof of missing production data.
  Lane: `backend/src/auth-calendar-billing/**`, `backend/src/auth-calendar-billing/auth-calendar-billing.service.ts`, `backend/src/finance/finance-subscription-catalog.service.ts`, `backend/src/finance/finance-subscriptions.service.ts`, `backend/src/owner/owner-invoice.helper.ts`, `backend/src/owner/owner-usage.service.ts`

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

Commit and push after each finished item. Report `docs/evidence/cloud-reports/b1229-item-not-started-platform-univ-report.json`: `verdict` (DONE or PARTIAL), per item
`built` / `already on branch X` / `not done why`, `questions`, `owner_questions`. The repository is public: name weaknesses by id and file only.
Your final message is one line starting with DONE or PARTIAL.
