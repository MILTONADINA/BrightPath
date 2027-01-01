# Rules for the sessions that resume on 2027-01-01 (they win over every older rule here)

Who decides: every open question of your earlier session is ruled in your brief. Each ruling is PROVISIONAL (the owner may change it before main). **Never end a turn with a question and never stop to ask.** Something new and open: take the narrower choice (refuse, show less, two people), write it as PROVISIONAL in the report and go on.

## Start
1. `git fetch origin`; your branch is NEW: `git switch -c <deliver branch> origin/dev`. If it is already on origin, continue it.
2. Bring over only your item's own files from the earlier branch your brief names: the files changed by its own commits (`git log --first-parent --no-merges --name-only <merge base>..<earlier head>`). Dev's newer rule wins where both changed a line; a union list keeps both sides. Never merge the earlier branch itself when its brief says COPY ONLY.
3. Generated files (operation catalogue, openapi.json, shared TypeScript projection, portal capability ids, admission census, census pins, wire inventory) are dev's first and then rewritten by their own writers, never merged by hand. The Dart clients are NOT regenerated (a later step). Census pins and migration numbers move at landing: do not stop for a red that is only a pin count, name it in the report.
4. New migrations: any provisional version after dev's newest; they are renumbered at landing. Never edit a migration dev has.

## What dev already has (do not build it again, do not wait for it)
Staff admission by stored grant (`@AdmitsSchoolGrant`, feature 30); the second factor passed by every stored-grant reader (INV-AUTHZ-610) and asked for by the shared portal transport on `SECURITY.STEP_UP.REQUIRED`, which then sends the same request once more: a screen needs no dialog of its own and no message telling people to step up elsewhere. The approvers panel; the signed operator roster.

## Bar for every item
- Admission by a stored grant at the record's own school, a named holder, or (platform) the signed roster duty plus the live operator grant. Never a role label, never an empty map.
- Every screen is MUI, reached from the menu by a person who holds only the grant; every reference is picked from a paged list (100 at most) that a product route fills; nothing typed or pasted; files under 300 lines; a new page goes into NOT_IN_RELEASE_BUILD and on no release list.
- A new operation cites its own pending id, stays disabled; a platform operator row no list names has `deny_only: true`.
- Money and currency are typed columns. Tables: tenant_id, row security, no client role writes.
- Two-person acts: the approval carries the version reviewed, compared under the lock (409 if changed); every editor is an author and cannot approve.
- Whole way test per item: real HTTP route and guard chain, a person with only the grant; refused, each with a test: no grant, label only, other school, other tenant, support session, missing step-up, the same person in both halves.
- The four faults that sent back most lanes, each with its own test: (1) after the lock, in the writing transaction, the live grant and its second factor are read again; (2) a stored answer passes the same live read (`@ReplayedThrough`); (3) a refusal before the first write carries `provenNoEffect: true`; (4) the form keeps one intent id for one content and school, through step-up, a lost answer and an undone edit, and never shows a page of another school's list.
- Both type checks 0 errors, lint clean on changed files, no red in the touched folders, `src/release-catalogue` and the portal suite that dev lacks, by name.

## Never
An edit to a gate, workflow, baseline, allowlist, release profile, `enabled-screens.ts`, the requirement register or `docs/product/receipts`; an applicability cell set to APPLIES anywhere (also in code, such as LOCALE_POLICY_APPLICABILITY): a cell is the owner's signature, a new or pending requirement id has every cell PENDING and its operations are refused until the owner signs; a new entry in an exception list (report it as missing instead); push to dev or main; pull request; amend, rebase, force push; a secret, key or personal data in any file (the repository is public); a merge or cherry-pick of a head containing 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. Before each push `gitleaks git --log-opts=origin/dev..HEAD` exits 0. Push after every finished item.

## Report
`docs/evidence/cloud-reports/<brief name>-report.json`: verdict DONE or PARTIAL, head, per item FINAL yes or no with what is missing (file:line), tests with last lines, PROVISIONAL points, hand-written lines, reds by name. No questions field.

## Added 2027-01-01 00:25: what every check of the night found
- The session's second factor is read again after the lock with `loadSessionAssurance` or `loadSessionElevation` (backend/src/auth/mfa-session-proof.helper.ts) and the transaction; the request's snapshot is not proof. A proof that ran out during the wait refuses, with no row and a free key.
- Each act (draft, publish, end) stores its own intent with person, school, act and content in the writing transaction; the same intent with other content is refused, also without the header.
- Only the newest draft in the version that was read is published, by another person; the screen offers no older one. The acting school narrows every read and update, also for a person with grants at two schools. Where a stored person (learner, applicant, party) equals the actor, they never decide their own case, also when an optional link is empty.
- A guard of your own is registered as decider (backend/src/common/tenancy/G3.3.catalogue-scope-census.spec-helper.ts) with a driven row in G3.3.first-half-operations.spec.ts and its operations in separation-of-duty.census.spec.ts; each entry says "no accepted review on file" and "ledger BM-402", and names no review file, because none exists when you write it. `node scripts/census-pins.mjs --check` prints no REFUSED line.
- Never start jest or vitest from `node -e`.
