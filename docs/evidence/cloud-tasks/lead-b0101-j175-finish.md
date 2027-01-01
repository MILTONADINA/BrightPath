# b0101 j175-finish: Restricted funds, the last two points (J175)

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j175-finish-0101 at 5c5d2e37b5. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j175-finish`. Report `docs/evidence/cloud-reports/b0101-j175-finish-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Commit and push after every finished part.

The base holds the second round: one balance for refund and allocation, the lost answer, the history of allocations, the purpose limit, nine driven guard rows. It is done; do not do it again.

## The task (each with its failing test first)
1. `alumni.contribution.link-finance` has an empty role map (backend/src/common/capabilities/alumni-contribution.capabilities.ts:41), so nobody can link a contribution. Decided (PROVISIONAL): it is a named school capability admitted by a stored grant at the contribution's own school (`@AdmitsSchoolGrant`, feature 30), with a label in the approvers panel's vocabulary, never by a role. Look at how another capability that started with an empty map was opened on dev and do it the same way, its census rows included.
2. The journey test goes through HTTP only: a contribution is recorded, linked by the holder through the real route and guard chain, found in the settlement picker, allocated, corrected; the refund in the balance test is asked for over its HTTP route too. No direct call of linkFinanceContribution or FinanceRefundsLedgerService in it (backend/src/finance/restricted-fund-routes.http.spec.ts:112 and :262).
3. The screen: the holder finds the link action from the menu, picks the payment from a paged list; a person without the grant does not see it.
4. The ten red portal tests of the base (navigation bindings, capability census, accessibility, teacher declarations): name each, say which are red on origin/dev too, repair the others. Never lower a list or a count by hand to make one pass.

AC1. Refused, each with a test: no grant, a role label only, other school, other tenant, support session, missing step-up.
AC2. The same request twice links once; a refusal before the write frees the key; a contribution already linked is refused with a sentence.
AC3. Both type checks 0 errors, eslint clean on your files, no red in src/finance, src/alumni, src/common/tenancy and src/release-catalogue that dev lacks, by name.
