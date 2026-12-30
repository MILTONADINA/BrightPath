# Gate [53] non-vacuity floor re-key — INV-CONTRACT-009 (2026-11-27)

Scanner: `scripts/scan-query-contract-drift.mjs`. Gate: section `[53]` of
`scripts/ci-local-gates.sh` (`--selftest` then the scan).

## Problem

The floor `apiQueryNames: 90` counted only `@ApiQuery({ name })` decorators read
from controllers. On the dev tip the scan read 86 and exited 2 ("scan is
VACUOUS — it stopped reading the code: @ApiQuery names 86 < 90") although it
was still reading the code. The count fell because query DTO classes
correctly replaced `@ApiQuery` decorators, not because the scan lost coverage.
The floor is not lowered here; it is re-keyed to count what the scan reads.

## 1. Old state reproduced (c29d40b099, #493)

`git archive c29d40b099 backend/src backend/openapi.json backend/tsconfig.json
scripts` was extracted into a scratch directory outside the repository (node
modules symlinked), and that tree's own scanner was run:

    INV-CONTRACT-009: 487 controller files, 1766 routes, 366 query handlers, 94 @ApiQuery names, 1036 openapi query params (363 operations matched), 1036 advertised keys examined
    OK: 0 advertised-but-rejected query keys (baseline 0)

## 2. The decorator names that disappeared, and where each is read now

Comparing the (handler, name) multiset that `apiQueryNamesOf` returns at
c29d40b099 with HEAD: 20 names disappeared and 12 were added (the 12 are export
`purpose`/`recipient_id`/`studentId`/`termId`, `BoardingReturnReconciliation
Controller.listDiscrepancies ?limit` and `RecruitmentRequisitionReviewController
.reviewStatus ?reviewed_revision`), so 94 - 20 + 12 = 86.

Every disappeared name is now a class-validator property of the query DTO the
handler binds with a keyless `@Query()`, is published by `backend/openapi.json`
for that operation, and gets the OK verdict. The scanner reads and verifies it
through this path:

- binding: `scanProgram` sets `wholeQueryType` for a keyless `@Query()` and
  computes `accepted = hasWhole ? whitelistedNames(checker, wholeQueryType) : …`
  (`whitelistedNames` walks properties and base types; `typeWhitelists` /
  `symbolIsValidated` require a decorator that resolves into class-validator);
- publication: `correlate` records every `in: query` row of `openapi.json`
  against its handler (`record(owner, row.name, 'openapi.json')`);
- verification: `if (handler.accepted.has(key)) { … tally.OK += 1 }`, otherwise
  REJECTED.

| Handler | Key | Bound query DTO | Declared at |
| --- | --- | --- | --- |
| CourseMaterialsController.byClass | classId | CourseMaterialsByClassQueryDto | backend/src/academic/dto/course-materials-by-courses.dto.ts:90 |
| CourseMaterialsController.byCourses | courseIds | CourseMaterialsByCoursesQueryDto | backend/src/academic/dto/course-materials-by-courses.dto.ts:21 |
| FinanceFeeRemindersController.listLogs | limit | FeeReminderLogsQueryDto (inherits CursorListQueryDto.limit) | backend/src/common/dto/cursor-list-query.dto.ts:30 |
| FinanceFeeRemindersController.listLogs | ruleId | FeeReminderLogsQueryDto | backend/src/finance/dto/fee-reminder-logs-query.dto.ts:9 |
| FinanceMessageTemplatesController.list | type | MessageTemplatePageQueryDto | backend/src/finance/dto/message-template-page-query.dto.ts:19 |
| FinanceProcurementController.listRequisitions | limit | RequisitionPageQueryDto | backend/src/finance/dto/requisition-page-query.dto.ts:20 |
| FinanceSubscriptionsController.payments | status | PaymentPageQueryDto | backend/src/finance/dto/payment-page-query.dto.ts:11 |
| LibraryCirculationController.findBorrowings | bookId | LibraryBorrowingListQueryDto | backend/src/library/dto/library-list-query.dto.ts:49 |
| LibraryCirculationController.findBorrowings | borrowerId | LibraryBorrowingListQueryDto | backend/src/library/dto/library-list-query.dto.ts:44 |
| LibraryCirculationController.findBorrowings | borrowerType | LibraryBorrowingListQueryDto | backend/src/library/dto/library-list-query.dto.ts:54 |
| LibraryCirculationController.findBorrowings | status | LibraryBorrowingListQueryDto | backend/src/library/dto/library-list-query.dto.ts:62 |
| LibraryCirculationController.findReservations | studentId | LibraryStudentListQueryDto | backend/src/library/dto/library-list-query.dto.ts:69 |
| LibraryController.findAllBooks | available | LibraryBookListQueryDto | backend/src/library/dto/library-list-query.dto.ts:28 |
| LibraryController.findAllBooks | category | LibraryBookListQueryDto | backend/src/library/dto/library-list-query.dto.ts:20 |
| LibraryController.findAllBooks | search | LibraryBookListQueryDto | backend/src/library/dto/library-list-query.dto.ts:37 |
| LibraryFinesController.findFines | status | LibraryFineListQueryDto | backend/src/library/dto/library-list-query.dto.ts:76 |
| LibraryFinesController.findFines | studentId | LibraryFineListQueryDto (inherits LibraryStudentListQueryDto.studentId) | backend/src/library/dto/library-list-query.dto.ts:69 |
| LmsController.getMaterialsDetailed | classId | LmsMaterialsDetailedQueryDto | backend/src/lms/dto/lms-materials-detailed.dto.ts:22 |
| PlatformAdminController.getAuditLogs | limit | PlatformPaginationQueryDto | backend/src/platform/dto/platform-tenants-query.dto.ts:7 |
| UniversityExamInvigilatorsReadController.listInvigilators | timetableId | ListInvigilatorsQueryDto | backend/src/university/dto/university-exam-invigilator-list.dto.ts:16 |

A probe that imports the scanner's own `scanBackend`, `openApiQueryAdvertisements`
and `correlate` and checks, for each row, that the handler binds a whole DTO,
that `accepted` contains the key, that `openapi.json` publishes it and that no
finding names it, printed `moved names verified from DTO: 20/20`. No name is
unaccounted for, so no scanner coverage was lost and no reader extension was
needed.

## 3. New floor

`FLOORS.apiQueryNames` is removed and replaced by
`FLOORS.publishedKeysReadFromCode`. `correlate` attributes each advertised
(handler, key) pair to the reader that declared it:

- decorator: the pair's origins include `@ApiQuery` (read by `apiQueryNamesOf`);
- query-DTO property: the handler binds a whole, validated DTO whose
  `accepted` whitelist (read by `whitelistedNames`) contains the key.

A pair counts once if either reader declared it; a key that only `openapi.json`
publishes, with neither behind it, does not count. At HEAD (after the
detailed-grades DTO fix):

    1880 published keys read from code (decorator-only=84 dto-property-only=1794 both=2)

The floor is set to that total, 1880. For comparison, the same re-keyed scanner
run over the c29d40b099 tree reads 898 (decorator-only=92 dto-property-only=804
both=2). The `@ApiQuery` reader keeps its own proof in `--selftest`: the check
"decorator reader reads every @ApiQuery name in the fixture" demands the exact
nine fixture names, and "published keys are counted by the reader that declared
them" demands `{ decoratorOnly: 5, dtoPropertyOnly: 1, both: 4, total: 10 }`.

## 4. Mutation proof

Scanner sha256 under test: `b55315f8ead9be9de88c7a8c2a3912d5a06b7bbdea456777a56fe3b8dd1182a2`.
Each mutation was run through `run-gate-section-v1.py <clone> 53` and then the
scan alone; the file was restored to that sha after each.

A. `apiQueryNamesOf` returns `[]` (decorator reader stubbed):

    FAIL  decorator reader reads every @ApiQuery name in the fixture
    SECTION [53]: FAIL
    published query keys read from code (@ApiQuery or query-DTO property) 1796 < 1880   (scan exit 2)

B. `whitelistedNames` returns `new Set()` (query-DTO reader stubbed):

    FAIL  published keys are counted by the reader that declared them
    SECTION [53]: FAIL
    published query keys read from code (@ApiQuery or query-DTO property) 86 < 1880   (scan exit 2)
    keys actually compared against a whitelist 0 < 400

Unmutated: `SECTION [53]: PASS`. The same two mutations are repeated after
commit, restoring with `git show HEAD:scripts/scan-query-contract-drift.mjs`.

## 5. Remaining UNBOUND rows (not ratcheted, not changed here)

`ExportController.getStudentsJson`, `ExportController.getStaffJson` and
`ExportStudentsController.exportStudents` publish `?purpose` and
`?recipient_id` through `@ApiQuery` and bind no `@Query()`; the keys are read
by `ExportLifecycleGuard` from `req.query`. They reach the code that consumes
them, but no pipe rejects unknown keys on those routes. Binding a DTO there
changes the export surface's request validation and is left as an open
decision.
