# b0101 j168-round3: Finish J168: duty rules: every answered intent is stored

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j168-round3-0101 at dcb38f3ca9. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j168-round3`. Report `docs/evidence/cloud-reports/b0101-j168-round3-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Write the failing test first. Commit and push after every finished part, so that a stop loses nothing.

Earlier work: this branch is the piece itself. The independent check said FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-j168-dcb38f3ca9-FIX.txt (on origin/chore/b86-cloud-briefs-20261222, read with git show). Read it in full; every file:line is there.
PREDECESSOR-ANSWERED: none.
LIST-C-AUTHORIZED: none. Nothing is enabled or activated.
Items: J168

1. (HIGH) duty-rules.service.ts:80-86 and duty-rules-school.repository.ts:50-62: an append-only table binds each answered intent to its draft (tenant, school, person, act, content digest; row security as the neighbouring tables; migration after dev's newest). Written under the school lock, also when equal content answers an existing draft. The same intent with other content is refused, with and without the Idempotency-Key header; the same intent with its own content is answered again. Tests: draft A; equal content under B; B with changed pairs refused; B again answered; both with the real interceptor.
2. (MEDIUM) DutyRulesPage.tsx:76-79: a new draft starts from the published pairs that are still current; pairs with a retired duty are listed apart as "No longer available, not carried over". History keeps them. Test from a publication with a retired pair to a saved draft.
3. (MEDIUM) dto/duty-rules.dto.ts:27-32: the retired-duty refusal releases the key: check it where the tracked write begins (beforeWrite / provenNoEffect), not in the DTO. The corrected form works with the same key.
4. (LOW, small) when equal content answers a draft that a newer one replaced, the answer says so and the screen asks the person to open the newest draft instead of "Saved".

