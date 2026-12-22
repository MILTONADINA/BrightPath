# Gate [11] deleted declarations — p3c

Status: PARTIAL. Reviewed 1 of 20 assigned files. No gate-pass, release or code-convergence claim.

Audit base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch: e0d561a051. The supplied p3c order overrides older partition lists.

FOLDED 7; RENAMED 0; DELETED WITH REASON 6; DELETED WITHOUT REASON 0; restored scenarios 0.

The JSON inventories every declaration at base, launch and reviewed head. Rewrite counts compare retained callback text; they are not behavior-equivalence counts. Identity folds preserve the handler, exact request identity shape and refusal before delegation, not irrelevant placeholder DTO/id values. Deleted presence tests are justified only by named behavioral or route-verb assertions. No test count is a coverage proof.

## Per-file decisions

### backend/src/alumni/alumni.controller.spec.ts
Declarations base / launch / after: 35 / 25 / 25; rewritten retained callbacks: 0.
- Base :103 AlumniController > should be defined (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :107 AlumniController > should have GET methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :113 AlumniController > should have POST methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :119 AlumniController > should have PATCH methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :123 AlumniController > should have DELETE methods (occurrence 0): DELETED WITH REASON. The removed declaration only checked construction or method presence. The named test asserts the exact HTTP verb on every corresponding real handler.
  Current backend/src/alumni/alumni.controller.spec.ts:108: AlumniController > routes each alumni handler under its HTTP verb.
- Base :384 AlumniController > findAllAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write findAllAlumni — user absent → ForbiddenException(Tenant context required).
- Base :389 AlumniController > findAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write findAlumni — user absent → ForbiddenException(Tenant context required).
- Base :394 AlumniController > updateAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write updateAlumni — user absent → ForbiddenException(Tenant context required).
- Base :399 AlumniController > deleteAlumni null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write deleteAlumni — user absent → ForbiddenException(Tenant context required).
- Base :404 AlumniController > convertToAlumni null (occurrence 0): DELETED WITH REASON. The removed third request argument is not part of the current disabled two-argument conversion API; the named live test asserts the operation-disabled refusal and no conversion. This job keeps it disabled.
  Current backend/src/alumni/alumni.controller.spec.ts:445: AlumniController > missing or falsy identity is refused before any read or write > convertToAlumni is a disabled operation, refused before any write.
- Base :409 AlumniController > addContribution null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write addContribution — user absent → ForbiddenException(Tenant context required).
- Base :414 AlumniController > findContributions null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write findContributions — user absent → ForbiddenException(Tenant context required).
- Base :419 AlumniController > getStats null (occurrence 0): FOLDED. The same absent-user handler call is in the explicit handler matrix and asserts ForbiddenException, exact message and no service/index read.
  Current backend/src/alumni/alumni.controller.spec.ts:424: AlumniController missing or falsy identity is refused before any read or write getStats — user absent → ForbiddenException(Tenant context required).

## Verification
Detector count after: None (ceiling 175; floor unchanged).

    nice -n 10 pnpm --filter backend exec jest src/alumni/alumni.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-1.json
    Tests:       38 passed, 38 total

## Folded mutation sample
First twenty FOLDED declarations, in the supplied p3c file order then original declaration line; repeated folds that reference the same runtime row are retained as declaration mappings, not independent runtime scenarios.
Held: 0/20.

## Files left
backend/src/owner/owner.controller.spec.ts
backend/src/analytics/advanced-analytics.service.spec.ts
backend/src/students/students.service.spec.ts
backend/src/export/export.service.spec.ts
backend/src/users/users.controller.spec.ts
backend/src/activities/activities.service.spec.ts
backend/src/enrollments/enrollments.service.spec.ts
backend/src/common/guards/subscription.guard.spec.ts
backend/src/alumni/alumni.service.spec.ts
backend/src/institution/services/jss.service.spec.ts
backend/src/alumni/alumni-contributions.controller.spec.ts
backend/src/boarding/boarding-mess.controller.spec.ts
backend/src/communication/communication.controller.spec.ts
backend/src/financial/financial.controller.spec.ts
backend/src/logs/logs.controller.spec.ts
backend/src/parents/parents.controller.spec.ts
backend/src/settings/settings.service.spec.ts
backend/src/transport/transport-routes.controller.spec.ts
backend/src/library/library-fines.controller.spec.ts

## Follow-ups
[]

## Unrun
Whole-backend suite, Docker, production build, whole-module coverage comparison: no non-test source changes; bounded single-spec runs only.

## LESSONS
Shell TMPDIR differed from declared Hermes scratch root. | Removed the newly created empty directory and explicitly exported TMPDIR=/Users/milton/.hermes/cache/scratch before writing any scratch data. | Shell inherited TMPDIR, not the runtime description. | Scratch runner refuses paths outside /Users/milton/.hermes/cache/scratch. | Explicit scratch path and runner path assertion.
