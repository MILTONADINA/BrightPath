# b0101 j022-round3: Finish J022: research catalogue: proofs read after the last lock

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j022-round3-0101 at 2d69d5cbcd. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j022-round3`. Report `docs/evidence/cloud-reports/b0101-j022-round3-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Write the failing test first. Commit and push after every finished part, so that a stop loses nothing.

Earlier work: this branch is the piece itself. The independent check said FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-j022-2d69d5cbcd-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show). Read it in full; every file:line is there.
PREDECESSOR-ANSWERED: none.
LIST-C-AUTHORIZED: none. Nothing is enabled or activated.
Items: J022

1. (HIGH) backend/src/university/research-catalogue/research-catalogue-write.helper.ts: one function reads the nomination and the live second factor with the transaction AFTER the catalogue lock and before the first write; draft, activate and revoke all call it. Keep the lock order. HTTP cases first, red: the nomination expires, is withdrawn, or the factor ends while the lock is awaited, for all three writes: refused, nothing written, no audit fact, and the same key works once the authority is back.
2. (MEDIUM) research-catalogue.helper.ts near line 71: a failed read of the live factor before any write is marked provenNoEffect (beforeWrite helper), so the identical request works after the read recovers. Once a write may have happened the outcome stays indeterminate.
3. (MEDIUM) apps/portal/src/pages/university/research-catalogue/ResearchCatalogue.tsx: only the catalogue's own conflict codes settle the intent. A 409 that says in progress or outcome indeterminate keeps the pending intent and offers to check again with the same intent. Portal tests for both.
4. (MEDIUM) backend/src/common/tenancy/G3.3.research-catalogue-rows.spec-helper.ts: the draft row goes through the real route guards, the real reader of the stored nomination and a valid family, and a foreign tenant is REFUSED.
5. (LOW, same files) the fake in research-catalogue.spec-helper.ts orders drafts by revision, with a test where the newer draft has the smaller id.

