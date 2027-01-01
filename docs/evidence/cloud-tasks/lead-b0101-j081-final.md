# b0101 j081-final: Subject options for a learner, the last open points (J081)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j081-final-0101 at a9a6d453e8. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j081-final`. Report `docs/evidence/cloud-reports/b0101-j081-final-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Write the failing test first. Commit and push after every finished part, so that a stop loses nothing.

Earlier work: your branch is the accepted lane. The report is docs/evidence/cloud-tasks/earlier-verdicts/verifier-j081-dba98622c9-report.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show): ACCEPT, J081 FINAL no. What it passed stays as it is.

## Faults that almost every check finds (prove each one absent with a test, for every route that writes)
1. A stored answer (same key again) is given only after the same live read as a first write: school lock, database time, stored grant, this session's second factor, the acting school. Use @ReplayedThrough. A withdrawn grant, another school or a revoked record gets a refusal and no content.
2. Grant and second factor are read inside the transaction that writes, after the school grant lock. What was proven before the wait does not count. The live reader of this session's second factor is loadSessionAssurance (backend/src/auth/mfa-session-proof.helper.ts), called with the transaction; an example is authorize() in a guard that the service calls again after lockSchoolGrants.
3. A refusal before the first write releases the key (beforeWrite / provenNoEffect), also when a database conflict is translated. An unknown outcome keeps it.
4. Each act stores its own intent with person, school, act and content in the same transaction. The same intent with other content is refused, also without the header.
5. Only the newest draft, in the version that was read, is published, by another person; the screen offers no older one.
6. The acting school narrows every read and every update, also for a person with grants at two schools.
7. A guard of your own is registered: as decider in backend/src/common/tenancy/G3.3.catalogue-scope-census.spec-helper.ts, with a driven row in G3.3.first-half-operations.spec.ts and its operations in separation-of-duty.census.spec.ts. Each entry names merge-receipts/verifier-<your label>.json and 'supervisor ruling 2026-12-23, owner confirms before main'. `node scripts/census-pins.mjs --check` prints no REFUSED line (stale counts are fine; the landing tool writes them).

## The task
1. No approver named: the early check answers the service's stable refusal (the one that says to invite an approver), so the screen shows its invitation; the same request works after one was named.
2. The learner's menu entry follows the linked learner record (the projected "mine" of the server), not a role label; a linked person without a label sees and opens it, a person without a link does not. The release build still has no learner route.
3. The picker of subjects is empty because a school cannot create a subject version through the product: say exactly which row or cell refuses it in a non-release runtime, and compare with how other pending operations of the same area are admitted there. If it can be admitted in the same form without touching the requirement register, a release profile or a release list, do it; if not, change nothing and report the exact cell and what it waits for.

AC1. Linked learner without any role label: menu, page, choice, approval by the second person; red before the change.
AC2. No approver, refusal with the invitation, an approver is named, the same request succeeds once.
General: admission by the stored grant or the named holder, never a role label or an empty map; a second factor where the capability asks for it (step-up purpose SCHOOL_DUTY for school duties once it is on dev; no other new purpose). Screens are MUI, reached from the menu, every reference picked from a paged list that a product route fills, no typed identifier, files under 300 lines, new pages in NOT_IN_RELEASE_BUILD, nothing on a release list. New operations cite their own pending id and stay disabled. New migrations: next free numbers after dev's newest; they are renumbered at landing. Money and currency are typed columns, never JSON.
Decided, no question needed: if something is open, take the narrower choice (refuse, show less, two people), write it as PROVISIONAL in the report and go on; never end with a question. Changed clients: TypeScript by its writer; not the Dart client.

AC-A. For each item one test goes the whole way through the real HTTP route and guard chain with a person who has only the stored grant; refused, each with a test: no grant, role label only, other school, other tenant, support session, missing step-up where asked, the same person in both halves of a two-person act.
AC-B. After a refused step-up the same intent succeeds once; a repeated request leaves one effect.
AC-C. Both type checks 0 errors; lint clean on every changed file; no reds in the touched folders and src/release-catalogue that dev lacks, by name; admission census by its writer; migration, persistence, unbounded-queries and god-files checks pass; no doubled catalogue id. Never the whole suite.
AC-D. The four faults that sent back most lanes on 12-31; each has its own test in every lane that writes:
 1. Authority inside the write: after the lock, in the same transaction, the live grant, duty or ownership (and the current second factor where asked) is read again; a grant that ended while the request waited refuses with zero rows. Pattern: backend/src/auth/role-grants/platform-grant-revoke.helper.ts:116-128.
 2. A stored answer is authority too: the replay of an Idempotency-Key passes the same live read before it answers (a guard in front of the interceptor, or ReplayedThrough). A person who lost the grant, the school or the second factor gets the refusal, not the old answer.
 3. A refusal before the first write carries provenNoEffect, so the same key works again once the cause is gone; an error of the write itself or after it stays unknown.
 4. The form keeps ONE intent id for one content: through a second-factor step, a lost answer, a trimmed space and an edit that was undone; other content or another acting school gets a new id, and a page of a list is never mixed with one of another school.
Order: one item complete with its test, commit, then the next. Report: sha, per item FINAL yes or no and what is missing, PROVISIONAL lines, lines written by hand, reds by name.

