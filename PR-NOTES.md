# PR notes: feature/p5-s23-20261110

## Test-count quotes

- Commit 047f59890 (feat(library): bind licence seat grant and release to intent_id, FR-003): the test counts quoted in its commit message were not verbatim jest output. Do not rely on them.
- Verbatim jest line for the seat-intent and licence specs, run this round with `npx jest src/library/library-seat-intent-fr-003.spec.ts src/library/library-licences-us-23-3.spec.ts --maxWorkers=3`: `Tests:       13 passed, 13 total`
- US-23.4 spec, run this round with `npx jest src/library/library-reservations-us-23-4.spec.ts --maxWorkers=3`: `Tests:       12 passed, 12 total`
- US-23.7 spec, run this round with `npx jest src/library/library-losses-us-23-7.spec.ts --maxWorkers=3`: `Tests:       12 passed, 12 total`
- Verbatim jest lines for the dual-read (US-23.5, FR-017) and US-23.7 correction specs, run this round: `npx jest src/library/library-loan-fr-017.spec.ts src/library/library-loan-dual-read-us-23-5.spec.ts --maxWorkers=3` gives `Tests:       17 passed, 17 total`; `npx jest src/library/library-losses-us-23-7.spec.ts --maxWorkers=3` gives `Tests:       16 passed, 16 total`.
- Verbatim jest output for the FR-014/FR-015 round (npx jest src/common/errors src/library/library-fine-appeal-fr-014.spec.ts src/library/library-fine-assess-fr-015.spec.ts --maxWorkers=3): "Tests:       31 passed, 31 total". Commit 047f59890 counts are not this output.

## CTO review: library-fine-test-db helper exports

- The eight flagged exports (OTHER_SCHOOL, ASSESSOR, REVIEWER, OTHER_LOAN, STAFF_LOAN, makeTable, buildFineDb, localDayOffset) are an in-memory Prisma fake and fixture ids for the FR-014/FR-015 specs, not product behaviour; no production caller is meant to exist. The behaviours they exercise (other-school refusal, staff-borrower refusal, assessor != reviewer, appeal window) are already wired in library-fine-assess.helper.ts, library-fine-appeal.helper.ts and their routes. No new route or migration was added for them.
- The real defect: the file was named `*.helper.ts`, so `tsconfig.build.json` did not exclude it and it shipped in `dist/`. It is now `library-fine-test-db.spec-helper.ts` (excluded by `**/*.spec-helper.ts`), and `library-test-support-build.spec.ts` guards that.
- Round a11: OTHER_SCHOOL and makeTable were exported but used only inside library-fine-test-db.spec-helper.ts, so they are no longer exported. ASSESSOR, REVIEWER, OTHER_LOAN, STAFF_LOAN, buildFineDb and localDayOffset are still imported by the FR-014/FR-015 specs, which drive the real services; they are test fixtures and stay test-only (no product caller is intended). The only library capability file is backend/src/library/library-capabilities.ts (the 10:20 note named src/common/capabilities); not moved this round.
