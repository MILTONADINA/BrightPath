# b0101 j111-round2: Finish J111: features and prices of a plan

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j111-round2-0101 at ea7a3d56a0. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j111-round2`. Report `docs/evidence/cloud-reports/b0101-j111-round2-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Write the failing test first. Commit and push after every finished part, so that a stop loses nothing.

Earlier work: this branch is the piece itself. The independent check said FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-j111-ea7a3d56a0-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show). Read it in full; every file:line is there.
PREDECESSOR-ANSWERED: none.
LIST-C-AUTHORIZED: none. Nothing is enabled or activated.
Items: J111

## Faults that almost every check finds (prove each one absent with a test, for every route that writes)
1. A stored answer (same key again) is given only after the same live read as a first write: school lock, database time, stored grant, this session's second factor, the acting school. Use @ReplayedThrough. A withdrawn grant, another school or a revoked record gets a refusal and no content.
2. Grant and second factor are read inside the transaction that writes, after the school grant lock. What was proven before the wait does not count. The live reader of this session's second factor is loadSessionAssurance (backend/src/auth/mfa-session-proof.helper.ts), called with the transaction; an example is authorize() in a guard that the service calls again after lockSchoolGrants.
3. A refusal before the first write releases the key (beforeWrite / provenNoEffect), also when a database conflict is translated. An unknown outcome keeps it.
4. Each act stores its own intent with person, school, act and content in the same transaction. The same intent with other content is refused, also without the header.
5. Only the newest draft, in the version that was read, is published, by another person; the screen offers no older one.
6. The acting school narrows every read and every update, also for a person with grants at two schools.
7. A guard of your own is registered: as decider in backend/src/common/tenancy/G3.3.catalogue-scope-census.spec-helper.ts, with a driven row in G3.3.first-half-operations.spec.ts and its operations in separation-of-duty.census.spec.ts. Each entry names merge-receipts/verifier-<your label>.json and 'supervisor ruling 2026-12-23, owner confirms before main'. `node scripts/census-pins.mjs --check` prints no REFUSED line (stale counts are fine; the landing tool writes them).

## The task (each with its failing test first)
1. HIGH, settlement: the single currency of the contract is checked inside the settlement transaction before the terms become active. On a mix the payment evidence is kept, the terms stay pending and the case is visible for reconciliation; nothing is dropped.
2. HIGH, meaning of stored money: templates and offers refer to the immutable priced feature version. A feature may not be published again in another currency while an active template uses it; a currency-only or status-only change never relabels an amount. The trigger covers each column alone. New migration only; no migration on dev changes.
3. HIGH, smallest unit: amounts are integers in the currency's own smallest unit (TND and the other three-decimal currencies with three, UGX with none) in the DTO, the builder, multiplication, discount, storage and display. TND 1500.51 x 1.5 gives 2250.765 a month and 27009.180 a year; TND 1.235 is accepted.
4. HIGH, stuck refusals: a refusal by a database rule whose transaction was rolled back (inactive tier, feature withdrawn before the first publication) frees the key; an uncertain outcome stays indeterminate.
5. MEDIUM: the staging projection carries the exact operation id of the plan list for the duty holder, with no release row; the offer list shows only what activation accepts; a plan with only a seat price stores its currency; the exact operator vocabulary in operatorPageAdmission.test.tsx gains the one reviewed entry, and the assertion stays exact.

AC1. Each HIGH through HTTP or the real callback path, with the persisted rows checked.
AC2. Feature to plan to offer to active contract through product routes only, by two operators, in KES and in TND.
AC3. Both type checks 0 errors, eslint clean on your files, no red in src/tenancy-lifecycle, src/platform, src/billing, src/auth and src/release-catalogue that dev lacks, by name; the portal tests of the builder and the operator pages.

