# b1231 cloud verdict: integration 8ac4 plus sign-up finish (money)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; this brief decides base, branch and delivery.
> Base branch `feature/cloud-b1231-signup-delta` (it holds 8ac4 and the sign-up delta); name the head you judged. Deliver ONE new branch `feature/cloud-verify-b1231-8ac4-signup` holding ONLY `docs/evidence/cloud-reports/b1231-verify-8ac4-signup-report.json`. Push only that; no pull request; merge nothing. The repository is PUBLIC.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. Read lead-b1231-8ac-finish.md and lead-b1231-signup-delta.md (same folder, briefs branch) and their reports on the base. Judge the diff `origin/dev...HEAD`, limited to money, sign-up, billing, permission and tenant code (8ac4 hand-merged lines first): no tenant or school boundary can be crossed; no permission or sign-in check is weaker than on dev; money is exact and never charged or recorded twice; admitting cases go over the real route with stored grants; each of INV-AUTHZ-590..593 has a test that would fail without it; renumbered migrations have unchanged contents and no two files with the same name part. Run the spec tests and the type check of each changed package.

Report `verdict` (ACCEPT or FIX), `head`, `criteria` (one line each, file and line), `findings` (HIGH or CRITICAL only: wrong money, boundary crossed, permission or sign-in bypass, a route that refuses every legitimate caller), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Final message: one line starting with the verdict.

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

