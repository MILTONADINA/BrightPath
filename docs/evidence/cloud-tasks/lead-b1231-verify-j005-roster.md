# b1231 verify J005: the platform-operator roster loader (decides who is a platform operator)

> CLOUD FORM, VERIFIER. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `feature/cloud-b1231-j005-operator-roster` at 215c469853692d19289669520868cc5104981d47. Deliver ONE new branch `feature/cloud-verify-b1231-j005-roster` holding only
> `docs/evidence/cloud-reports/b1231-verify-j005-roster-report.json` (verdict ACCEPT, FIX or REJECT, head, findings with severity and file:line, tests with last lines).
> No push to dev or main, no pull request. The repository is PUBLIC: no key or real roster in the report.

Judge the diff against feature 30 FR-092 and FR-056 and try to prove it wrong. Try each and report each:
1. Roster missing, unreadable, empty, expired, future-dated, wrongly signed: every one refuses.
2. A roster signed by a key that is not in the installed boot policy refuses.
3. The file changed between two checks: the next check follows the new file, never a cache.
4. A symlink or a relative path in BRIGHTPATH_OPERATOR_ROSTER_FILE.
5. An operator removed from a newer roster is refused at once, also with an open session.
6. An older roster put back: the mark store refuses a lower version, also after a restart.
7. A tenant user with the same id or mail as a rostered operator is not admitted.
8. Duplicate names or ids in one roster.
9. No private key and no real roster is in the repository (name the files you read; never print key content).
10. The four red tests in auth/role-grants are the same ones on base 9f402f1494 and on the head.
Test fixtures with throwaway test keys are allowed in your own uncommitted files; commit none. A case no test covers and that you cannot prove by reading is a finding.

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

