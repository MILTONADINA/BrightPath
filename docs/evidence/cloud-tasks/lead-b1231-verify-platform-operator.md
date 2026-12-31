# b1231 cloud verdict: platform operator routes (permission)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; this brief decides base, branch and delivery.
> Base branch `feature/q-platform-operator-clean-20261231` (`git rev-parse HEAD` should start f802a1bdf9; it is the content of 141901ef89 as one clean commit, the only one to build on: never the original branch; name the head you judged). Deliver ONE new branch `feature/cloud-verify-b1231-platform-operator` holding ONLY `docs/evidence/cloud-reports/b1231-verify-platform-operator-report.json`. Push only that; no pull request; merge nothing. The repository is PUBLIC.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. Read lead-b1231-platform-operator-routes.md (same folder, briefs branch) and docs/evidence/cloud-reports/b1231-platform-operator-routes-report.json on the base. Judge the platform operator binding in origin/dev...HEAD (live grant, tenant-less account, step-up, not impersonated, two different operators where something is published): no tenant or school boundary can be crossed; no permission or sign-in check is weaker than on dev; money exact and never charged or recorded twice; admitting cases go over the real route with stored grants and refuse without the grant, for another school and for a support session; per item the report claims DONE, say whether a user can really do it. Run the spec tests and the type check of each changed package.

Report `verdict` (ACCEPT or FIX), `head`, `criteria` (one line each, file and line), `findings` (HIGH or CRITICAL only), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Final message: one line starting with the verdict.

CTO: the branch's migration 20261229213500_policy_and_provider_decision_drafts is DROPPED at the join (dev already has 20261230003400; a new migration elsewhere reshapes it): do not report its difference from dev as a finding; any successor must not rely on it.

## TWO-PERSON ACTS: WHAT WAS REVIEWED IS WHAT IS APPLIED (CTO, 12-31; builders do it, EVERY verifier checks it)
Consent sending, price list, commercial offer, J135, J136, J160, moderation, facilities, P5-40, alumni, and any other draft-and-approve pair:
1. The approve request carries the version the approver reviewed; if the draft changed since, 409, compared under the approval's lock.
2. The summary shown is built with the same predicate that applies it, cleared and zero values included.
3. Everyone who edited a draft is an author and cannot approve it.
4. Existing drafts get their author in the migration.
Verifier: report each of the four per act, with file:line; a miss is a FIX.

## NOT FINAL ON AN EMPTY GRANT MAP (CTO, 12-31)
A piece is never FINAL while its route hangs on an empty grant map (backend/src/common/capabilities). The verifier NAMES the door that admits a real holder (file:line); none = FIX.

## STORED GRANTS WITH mfa REQUIRED (CTO, 12-31)
A school capability with mfa REQUIRED refuses for ever when its stored-grant reader does not pass the session's proven factor. The shared readers (placement, counselling, communication, alumni, LMS keys, assignment publish) are fixed on the Mac (feature/build-lms-second-factor-20261231): DO NOT edit them. A new reader of your own passes the factor and tests both sides (without: step-up refusal; with: admitted). Verifier: check it for every door.

