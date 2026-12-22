# Gate [11] deleted declarations — p3c

Status: PARTIAL. Reviewed 20 of 20 assigned files. No gate-pass, release or code-convergence claim.

Audit base: 6743a871c1499c1cf7385fac111bff9083cc9f2e. Launch: e0d561a051. The supplied p3c order overrides older partition lists.

FOLDED 20; RENAMED 9; DELETED WITH REASON 51; DELETED WITHOUT REASON 15; restored scenarios 15.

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

### backend/src/owner/owner.controller.spec.ts
Declarations base / launch / after: 50 / 41 / 41; rewritten retained callbacks: 0.
- Base :53 OwnerController > should be defined (occurrence 0): DELETED WITH REASON. Construction-only presence check is superseded by an actual organization read with exact tenant and actor arguments and returned organizations.
  Current backend/src/owner/owner.controller.spec.ts:75: OwnerController > findOrganizations > should return organizations scoped by tenant.
- Base :707 OwnerController > findOrganizations null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent findOrganizations is refused and never reaches the service.
- Base :712 OwnerController > findOrganization null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent findOrganization is refused and never reaches the service.
- Base :717 OwnerController > findOrganizationSchools null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent findOrganizationSchools is refused and never reaches the service.
- Base :725 OwnerController > createSchool null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent createSchool is refused and never reaches the service.
- Base :734 OwnerController > getAvailablePrincipals null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getAvailablePrincipals is refused and never reaches the service.
- Base :742 OwnerController > getNetworkStats null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getNetworkStats is refused and never reaches the service.
- Base :747 OwnerController > getNetworkSubscription null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getNetworkSubscription is refused and never reaches the service.
- Base :752 OwnerController > getAggregatedMetrics null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getAggregatedMetrics is refused and never reaches the service.
- Base :761 OwnerController > getOwnerContext null (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user absent getOwnerContext is refused and never reaches the service.
- Base :766 OwnerController > getOwnerContext user-empty (occurrence 0): FOLDED. The same request identity shape and handler are enumerated in CLAIMLESS × identityRoutes. The promise must reject with the handler-specific ForbiddenException/UnauthorizedException and its exact delegate must not run.
  Current backend/src/owner/owner.controller.spec.ts:815: OwnerController request with user empty getOwnerContext is refused and never reaches the service.

### backend/src/analytics/advanced-analytics.service.spec.ts
Declarations base / launch / after: 69 / 61 / 62; rewritten retained callbacks: 5.
- Base :59 AdvancedAnalyticsService > should be defined (occurrence 0): DELETED WITH REASON. Construction-only presence check is superseded by an exact result and scoped aggregate invocation.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:70: AdvancedAnalyticsService > getPerformanceTrends > should aggregate grades scoped by tenant_id (full set, DB-side).
- Base :1153 AdvancedAnalyticsService > getStudentsAtRisk — branch edge cases (occurrence 0): DELETED WITHOUT REASON → RESTORED. No retained test invoked getStudentsAtRisk with an omitted actor. Restored the omitted-argument call and asserted [] plus exact profile lookup and no student scan.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1149: AdvancedAnalyticsService > getStudentsAtRisk — omitted actor returns no students without a tenant lookup result.
- Base :1227 AdvancedAnalyticsService > identifyAtRiskStudents — risk level branches > handles null students array (|| []) (occurrence 0): DELETED WITH REASON. identifyAtRiskStudents is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:324: AdvancedAnalyticsService > getStudentsAtRisk > should return empty array when no students are active.
- Base :1247 AdvancedAnalyticsService > getInstitutionKPIs — || fallback branches > handles null marks_obtained and null max_marks and null total_amount (occurrence 0): DELETED WITH REASON. getInstitutionKPIs is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1080: AdvancedAnalyticsService > getAdvancedAnalytics > should handle zero grades.
- Base :1384 AdvancedAnalyticsService > getSchoolOverview — null marks fallbacks > handles grades with null marks_obtained and null max_marks (occurrence 0): DELETED WITH REASON. getSchoolOverview is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1486: AdvancedAnalyticsService > getAdvancedAnalytics — null aggregate fallbacks > should coalesce a null avg_gpa from the grade aggregate to 0.
- Base :1465 AdvancedAnalyticsService > branch coverage — fallback arms > getSchoolOverview with marks_obtained=0 and max_marks=0 (L359,L360,L389,L390) (occurrence 0): DELETED WITH REASON. getSchoolOverview is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1486: AdvancedAnalyticsService > getAdvancedAnalytics — null aggregate fallbacks > should coalesce a null avg_gpa from the grade aggregate to 0.
- Base :1486 AdvancedAnalyticsService > branch coverage — fallback arms > getSchoolOverview with total_amount=0 in invoices (L378,L383) (occurrence 0): DELETED WITH REASON. getSchoolOverview is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1511: AdvancedAnalyticsService > getAdvancedAnalytics — null aggregate fallbacks > should coalesce a null invoice sum to 0 collection rate.
- Base :1564 AdvancedAnalyticsService > calculateStatistics branch: empty scores > should handle empty scores array (occurrence 0): DELETED WITH REASON. getPerformanceAnalytics is not a method of AdvancedAnalyticsService at either audit base 6743a871c1 or launch e0d561a051; the direct nonexistent call only raised a swallowed TypeError. Spurious tests were removed in 24123aa241, not a product-method retirement. The named live test asserts the related real API result, not equivalence to the fictitious call.
  Current backend/src/analytics/advanced-analytics.service.spec.ts:1550: AdvancedAnalyticsService > getPerformanceTrends — empty scores array > should return 0 average when no scores exist for a course.

### backend/src/students/students.service.spec.ts
Declarations base / launch / after: 80 / 72 / 74; rewritten retained callbacks: 2.
- Base :168 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > should be defined (occurrence 0): DELETED WITH REASON. Construction-only presence check is replaced by an actual student create with exact result and seat reservation/commit assertions.
  Current backend/src/students/students.service.spec.ts:170: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create > should create a student with minimal data.
- Base :2223 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > findAll — branch edge cases (occurrence 0): RENAMED. The replacement invokes the same findAll() omitted-options call and asserts tenant refusal before any profile lookup.
  Current backend/src/students/students.service.spec.ts:2210: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > findAll edge case > refuses without querying when no actor is supplied.
- Base :2229 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > getStudentIdByProfile — branch edge cases (occurrence 0): DELETED WITHOUT REASON → RESTORED. Restored the omitted-arguments call, asserting null plus the complete profile/tenant/deleted_at lookup and select.
  Current backend/src/students/students.service.spec.ts:2237: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > getStudentIdByProfile — omitted arguments returns null for no matching student.
- Base :2237 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create — null field || fallbacks and if branches > resolves organization_id when not provided (occurrence 0): DELETED WITH REASON. The old arbitrary-school lookup fixture did not provide an authorized profile school or required dates. The current school authority contract refuses an unresolved organization, as the named typed-error test asserts; successful profile-school creation is asserted by should create a student with minimal data.
  Current backend/src/students/students.service.spec.ts:470: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create > throws DomainException when organization cannot be resolved (L37).
- Base :2273 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create — null field || fallbacks and if branches > creates guardian when not found (guardian not exists branch) (occurrence 0): DELETED WITHOUT REASON → RESTORED. No retained test asserted the null-phone/default-relationship guardian values. Restored this scenario with valid required dates and asserted exact scoped collision lookup, guardian/link writes, result, and no medical record.
  Current backend/src/students/students.service.spec.ts:2253: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create — null guardian phone and relationship use explicit defaults without a medical record.
- Base :2329 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > branch coverage — fallback arms > create with null organization_id resolves from DB (L44 if arm1) (occurrence 0): DELETED WITH REASON. The body organization_id, whether null or supplied, does not select school authority. The named test asserts exact profile-derived organization/tenant predicates and written organization_id; arbitrary tenant-only school fallback is not the current contract.
  Current backend/src/students/students.service.spec.ts:290: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create > ignores a client-supplied tenant_id and derives tenant from the caller profile.
- Base :2360 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > branch coverage — fallback arms > create with guardian not found creates new guardian (L134 if arm1) (occurrence 0): DELETED WITH REASON. The same missing-guardian branch creates and links a guardian, with an exact student result and explicit guardian/create-link call assertions.
  Current backend/src/students/students.service.spec.ts:589: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create > should create student with guardian data.
- Base :2402 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > branch coverage — fallback arms > findAll with undefined options (L241 || arm) (occurrence 0): DELETED WITH REASON. Explicit undefined options and omitted options enter the same missing-options refusal; the named test asserts its message and zero profile lookups.
  Current backend/src/students/students.service.spec.ts:2210: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > findAll edge case > refuses without querying when no actor is supplied.
- Base :2422 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > createStudent — falsy field fallbacks > should create guardian when not found (L134) (occurrence 0): DELETED WITH REASON. createStudent is not a StudentsService method at the audit base or launch. Its swallowed TypeError test was removed by c1d53f3e3e, not a product-method retirement. The actual create guardian path is asserted by the named test.
  Current backend/src/students/students.service.spec.ts:589: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create > should create student with guardian data.
- Base :2459 StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create branch: guardian found (L134 arm=1) > should skip guardian creation when existing guardian found (occurrence 0): DELETED WITH REASON. Automatic reuse by contact is forbidden by the existing guardian-link contract. The replacement asserts DomainException with the exact collision message instead of blessing silent identity linking.
  Current backend/src/students/students.service.spec.ts:2344: StudentsService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] > create branch: guardian found (L134 arm=1) > refuses to silently reuse an existing guardian matched by phone or email (the caller must select guardian_id).

### backend/src/export/export.service.spec.ts
Declarations base / launch / after: 39 / 33 / 34; rewritten retained callbacks: 0.
- Base :82 DataExportService > should be defined (occurrence 0): DELETED WITH REASON. Construction-only presence check is superseded by an actual export and exact CSV header/cell assertions.
  Current backend/src/export/export.service.spec.ts:83: DataExportService > exportToCSV > should export data to CSV format.
- Base :440 DataExportService > branch coverage — fallback arms > exportPdf with missing data key (L89 || arm) (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old exportPdf/generatePdf calls used nonexistent names or malformed signatures and swallowed the error. No retained test asserted these exact blank-cell projections. Restored the intended data/column scenario through the real exportToPDF API and assert the complete autoTable body.
  Current backend/src/export/export.service.spec.ts:290: DataExportService exportToPDF renders empty name as exact PDF table cells.
- Base :455 DataExportService > exportPdf — empty cell value > should use empty string when row value is falsy (L89) (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old exportPdf/generatePdf calls used nonexistent names or malformed signatures and swallowed the error. No retained test asserted these exact blank-cell projections. Restored the intended data/column scenario through the real exportToPDF API and assert the complete autoTable body.
  Current backend/src/export/export.service.spec.ts:290: DataExportService exportToPDF renders null and undefined values as exact PDF table cells.
- Base :475 DataExportService > generatePdf branch: missing data key > should default to empty string when row data key is missing (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old exportPdf/generatePdf calls used nonexistent names or malformed signatures and swallowed the error. No retained test asserted these exact blank-cell projections. Restored the intended data/column scenario through the real exportToPDF API and assert the complete autoTable body.
  Current backend/src/export/export.service.spec.ts:290: DataExportService exportToPDF renders missing name as exact PDF table cells.
- Base :488 DataExportService > exportToPdf — missing dataKey fallback > should use empty string when row value is missing (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old exportPdf/generatePdf calls used nonexistent names or malformed signatures and swallowed the error. No retained test asserted these exact blank-cell projections. Restored the intended data/column scenario through the real exportToPDF API and assert the complete autoTable body.
  Current backend/src/export/export.service.spec.ts:290: DataExportService exportToPDF renders missing age as exact PDF table cells.
- Base :505 DataExportService > generatePdf — missing data keys default to empty string > should use empty string for missing dataKey values (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old exportPdf/generatePdf calls used nonexistent names or malformed signatures and swallowed the error. No retained test asserted these exact blank-cell projections. Restored the intended data/column scenario through the real exportToPDF API and assert the complete autoTable body.
  Current backend/src/export/export.service.spec.ts:290: DataExportService exportToPDF renders missing email as exact PDF table cells.

### backend/src/users/users.controller.spec.ts
Declarations base / launch / after: 41 / 36 / 38; rewritten retained callbacks: 0.
- Base :124 UsersController > should be defined (occurrence 0): DELETED WITH REASON. Presence-only controller check is superseded by an actual profile call with exact actor and returned full_name.
  Current backend/src/users/users.controller.spec.ts:169: UsersController > getMyProfile > should call usersService.getProfile with user sub.
- Base :570 UsersController > getMyProfile — falsy tenant/sub (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old fixture passed a nested request where this handler takes a principal directly. The replacement bare empty-sub tests did not assert its undefined-actor behavior. Restored the exact malformed nested input and assert the precise undefined delegate arguments and result without inventing an identity.
  Current backend/src/users/users.controller.spec.ts:658: UsersController getMyProfile — legacy nested principal forwards no substituted actor.
- Base :580 UsersController > updateMyProfile — falsy tenant/sub (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old fixture passed a nested request where this handler takes a principal directly. The replacement bare empty-sub tests did not assert its undefined-actor behavior. Restored the exact malformed nested input and assert the precise undefined delegate arguments and result without inventing an identity.
  Current backend/src/users/users.controller.spec.ts:658: UsersController updateMyProfile — legacy nested principal forwards no substituted actor.
- Base :591 UsersController > updateMyConsents — falsy tenant/sub (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old fixture passed a nested request where this handler takes a principal directly. The replacement bare empty-sub tests did not assert its undefined-actor behavior. Restored the exact malformed nested input and assert the precise undefined delegate arguments and result without inventing an identity.
  Current backend/src/users/users.controller.spec.ts:658: UsersController updateMyConsents — legacy nested principal forwards no substituted actor.
- Base :602 UsersController > markOnboardingComplete — falsy tenant/sub (occurrence 0): DELETED WITHOUT REASON → RESTORED. The old fixture passed a nested request where this handler takes a principal directly. The replacement bare empty-sub tests did not assert its undefined-actor behavior. Restored the exact malformed nested input and assert the precise undefined delegate arguments and result without inventing an identity.
  Current backend/src/users/users.controller.spec.ts:658: UsersController markOnboardingComplete — legacy nested principal forwards no substituted actor.
- Base :612 UsersController > create — falsy tenant/sub (occurrence 0): DELETED WITH REASON. The retired create handler accepts no principal/body, and the named disabled-operation test proves it never delegates regardless of the ignored extra legacy arguments.
  Current backend/src/users/users.controller.spec.ts:606: UsersController > tenant-scoped admin handlers refuse a falsy tenant before any service call > create is disabled regardless of identity.
- Base :623 UsersController > findAll — falsy tenant/sub (occurrence 0): DELETED WITH REASON. Named equivalent missing-tenant refusal, not an exact-input fold. The handler matrix asserts the same tenant-context refusal and no delegation. Legacy nested principal yields an undefined top-level tenant; the row uses an empty top-level tenant. Both are missing-tenant boundary inputs; this is behavioral consolidation, not byte-identical principal input.
  Current backend/src/users/users.controller.spec.ts:613: UsersController tenant-scoped admin handlers refuse a falsy tenant before any service call findAll throws ForbiddenException(Tenant context required).
- Base :633 UsersController > findOne — falsy tenant/sub (occurrence 0): DELETED WITH REASON. Named equivalent missing-tenant refusal, not an exact-input fold. The handler matrix asserts the same tenant-context refusal and no delegation. Legacy nested principal yields an undefined top-level tenant; the row uses an empty top-level tenant. Both are missing-tenant boundary inputs; this is behavioral consolidation, not byte-identical principal input.
  Current backend/src/users/users.controller.spec.ts:613: UsersController tenant-scoped admin handlers refuse a falsy tenant before any service call findOne throws ForbiddenException(Tenant context required).
- Base :644 UsersController > update — falsy tenant/sub (occurrence 0): DELETED WITH REASON. Named equivalent missing-tenant refusal, not an exact-input fold. The handler matrix asserts the same tenant-context refusal and no delegation. Legacy nested principal yields an undefined top-level tenant; the row uses an empty top-level tenant. Both are missing-tenant boundary inputs; this is behavioral consolidation, not byte-identical principal input.
  Current backend/src/users/users.controller.spec.ts:613: UsersController tenant-scoped admin handlers refuse a falsy tenant before any service call update throws ForbiddenException(Tenant context required).
- Base :656 UsersController > remove — falsy tenant/sub (occurrence 0): DELETED WITH REASON. Named equivalent missing-tenant refusal, not an exact-input fold. The handler matrix asserts the same tenant-context refusal and no delegation. Legacy nested principal yields an undefined top-level tenant; the row uses an empty top-level tenant. Both are missing-tenant boundary inputs; this is behavioral consolidation, not byte-identical principal input.
  Current backend/src/users/users.controller.spec.ts:613: UsersController tenant-scoped admin handlers refuse a falsy tenant before any service call remove throws ForbiddenException(Tenant context required).
- Base :669 UsersController > updateAccessibility branch: null high_contrast (L305 arm=1) > should default high_contrast to false when null (occurrence 0): DELETED WITHOUT REASON → RESTORED. The existing all-true flag test did not cover null. Restored null DTO forwarding and assert the exact persistence arguments and persisted false result; the controller itself does not default it.
  Current backend/src/users/users.controller.spec.ts:702: UsersController > updateAccessibility — null high_contrast is forwarded unchanged and returns the persisted value.

### backend/src/activities/activities.service.spec.ts
Declarations base / launch / after: 78 / 74 / 74; rewritten retained callbacks: 0.
- Base :162 ActivitiesService > should be defined (occurrence 0): DELETED WITH REASON. The deleted check only asserted service presence; the named real list test asserts returned activities and scoped predicates.
  Current backend/src/activities/activities.service.spec.ts:163: ActivitiesService > findAllActivities > should return all activities for a tenant.
- Base :2030 ActivitiesService > branch coverage — fallback arms > findAll without fromDate filter (L234 if arm1) (occurrence 0): DELETED WITH REASON. findAll is not an ActivitiesService method at base or launch, so the optional call never ran. Removal is 9a97d75ea4, not a production-method retirement. The real unfiltered session API is exercised by the named test.
  Current backend/src/activities/activities.service.spec.ts:1008: ActivitiesService > findSessions [PENDING MIGRATION — NOT DEPLOYED: activity_session_attendance] > should return sessions for tenant with no filters.
- Base :2039 ActivitiesService > branch coverage — fallback arms > leaderboard with null totalPoints (L387 ?? arms) (occurrence 0): DELETED WITH REASON. getLeaderboard is absent from ActivitiesService at base and launch; the optional call never executed. Removal is 9a97d75ea4, not a method retirement. Named statistics assertions cover the real dashboard API, not this nonexistent leaderboard.
  Current backend/src/activities/activities.service.spec.ts:213: ActivitiesService > getActivitiesStats > should return activities statistics.
- Base :2053 ActivitiesService > getSessions — fromDate filter [PENDING MIGRATION — NOT DEPLOYED: activity_session_attendance] > should apply fromDate filter when provided (L234) (occurrence 0): DELETED WITH REASON. The same findSessions fromDate-only behavior is asserted with the exact session_date.gte filter in the named retained test; only placeholder tenant/date values differ.
  Current backend/src/activities/activities.service.spec.ts:1171: ActivitiesService > findSessions [PENDING MIGRATION — NOT DEPLOYED: activity_session_attendance] > should filter by fromDate only.

### backend/src/enrollments/enrollments.service.spec.ts
Declarations base / launch / after: 125 / 121 / 123; rewritten retained callbacks: 3.
- Base :179 EnrollmentsService > should be defined (occurrence 0): DELETED WITH REASON. Construction-only check is superseded by the actual scoped enrollment list and exact result assertions.
  Current backend/src/enrollments/enrollments.service.spec.ts:181: EnrollmentsService > findAll > should return enrollments for a tenant.
- Base :3418 EnrollmentsService > batchWithdraw — branch edge cases (occurrence 0): DELETED WITHOUT REASON → RESTORED. Restored the omitted-arguments batchWithdraw call and assert typed rejection, transaction entry and no enrollment query/update.
  Current backend/src/enrollments/enrollments.service.spec.ts:3447: EnrollmentsService > batchWithdraw — omitted arguments rejects before any enrollment query or write.
- Base :3432 EnrollmentsService > branch coverage — fallback arms > bulkEnroll catches non-Error (L596 arm1) (occurrence 0): DELETED WITH REASON. The legacy minimal row/extra arguments do not exercise a catch branch: bulkEnroll takes complete enrollment rows and propagates errors. The named restored real-signature test asserts the intended non-Error propagation with no transaction/write.
  Current backend/src/enrollments/enrollments.service.spec.ts:3460: EnrollmentsService > bulkEnroll — propagates a non-Error target lookup rejection without inserting.
- Base :3475 EnrollmentsService > bulkEnroll branch: non-Error thrown > should handle non-Error during bulk enrollment (occurrence 0): DELETED WITHOUT REASON → RESTORED. The removed class_enrollments double did not drive the real student_enrollments bulk path. Restored the intended non-Error case at an actual scoped lookup, asserting rejected-value identity and no insert.
  Current backend/src/enrollments/enrollments.service.spec.ts:3460: EnrollmentsService > bulkEnroll — propagates a non-Error target lookup rejection without inserting.

### backend/src/common/guards/subscription.guard.spec.ts
Declarations base / launch / after: 37 / 34 / 34; rewritten retained callbacks: 0.
- Base :87 SubscriptionGuard > should be defined (occurrence 0): DELETED WITH REASON. Presence-only guard construction is superseded by the active-subscription test, which invokes canActivate and asserts true.
  Current backend/src/common/guards/subscription.guard.spec.ts:141: SubscriptionGuard > when tenant has active subscription > should allow access.
- Base :622 SubscriptionGuard > memory cache eviction > should evict oldest entry when cache exceeds 10000 (occurrence 0): RENAMED. Replaced the misleading three-entry/presence test by a real 10,000-entry overflow. The named test asserts first-key removal, new-key retention and the cache cap.
  Current backend/src/common/guards/subscription.guard.spec.ts:618: SubscriptionGuard > memory cache eviction > actually evicts the first key when memoryCache exceeds 10_000 entries.
- Base :740 SubscriptionGuard > evictCache branch: empty cache > should handle empty cache when evicting (occurrence 0): DELETED WITH REASON. clearCache is not a SubscriptionGuard API, so this optional call never executed. The spurious block was removed in aec5e17c33. Real eviction only runs after a set (not on an empty cache) and is asserted by the named overflow test.
  Current backend/src/common/guards/subscription.guard.spec.ts:618: SubscriptionGuard > memory cache eviction > actually evicts the first key when memoryCache exceeds 10_000 entries.

### backend/src/alumni/alumni.service.spec.ts
Declarations base / launch / after: 79 / 77 / 77; rewritten retained callbacks: 2.
- Base :193 AlumniService > should be defined (occurrence 0): DELETED WITH REASON. Presence-only service check is superseded by a real alumni read and exact result assertions.
  Current backend/src/alumni/alumni.service.spec.ts:194: AlumniService > findAllAlumni > should return all alumni.
- Base :1467 AlumniService > branch coverage — fallback arms > getContributions without date filters (L168,L169 if arm1) (occurrence 0): DELETED WITH REASON. getContributions is absent from the facade; its optional call never ran. Spurious declaration removal is b1b221f58f, not a production-method retirement. The real no-date contribution list is asserted by the named test.
  Current backend/src/alumni/alumni.service.spec.ts:1473: AlumniService > findContributions — date filters under the tenant predicate > without dates: tenant predicate, no contribution_date, take 100.
- Base :1479 AlumniService > no date filter fallbacks > getContributions without dates (L168,L169) (occurrence 0): RENAMED. Same findContributions(t1,{}) call now asserts [] plus tenant predicate, absence of a date condition and the bounded take.
  Current backend/src/alumni/alumni.service.spec.ts:1473: AlumniService > findContributions — date filters under the tenant predicate > without dates: tenant predicate, no contribution_date, take 100.
- Base :1491 AlumniService > getContributions — with date filters > should apply fromDate and toDate (L168,L169) (occurrence 0): RENAMED. Same tenant and two dates now assert exact gte/lte contribution_date filters under the tenant predicate.
  Current backend/src/alumni/alumni.service.spec.ts:1483: AlumniService > findContributions — date filters under the tenant predicate > applies fromDate and toDate as gte/lte.

### backend/src/institution/services/jss.service.spec.ts
Declarations base / launch / after: 93 / 91 / 91; rewritten retained callbacks: 0.
- Base :105 JssService > should be defined (occurrence 0): DELETED WITH REASON. Construction-only check is superseded by an actual assessment list, exact tenant predicate and result.
  Current backend/src/institution/services/jss.service.spec.ts:105: JssService > findAllAssessments scopes to tenant.
- Base :1866 JssService > VALUES — branch edge cases (occurrence 0): DELETED WITH REASON. VALUES is SQL syntax, not a JssService method at the audit base or launch; the removed call only raised a swallowed TypeError. Spurious-test removal is eeec9b453b. The named real career-interest operation asserts its result and raw SQL call; it is not a VALUES API.
  Current backend/src/institution/services/jss.service.spec.ts:1249: JssService > recordCareerInterest > returns success when raw SQL executes.

### backend/src/alumni/alumni-contributions.controller.spec.ts
Declarations base / launch / after: 26 / 25 / 25; rewritten retained callbacks: 0.
- Base :65 AlumniContributionsController > should be defined (occurrence 0): DELETED WITH REASON. The removed declaration checked construction/handler presence only. The named test asserts exact POST/GET metadata on all three real handlers.
  Current backend/src/alumni/alumni-contributions.controller.spec.ts:68: AlumniContributionsController > routes addContribution as POST and the two reads as GET.
- Base :69 AlumniContributionsController > should expose handlers (occurrence 0): DELETED WITH REASON. The removed declaration checked construction/handler presence only. The named test asserts exact POST/GET metadata on all three real handlers.
  Current backend/src/alumni/alumni-contributions.controller.spec.ts:68: AlumniContributionsController > routes addContribution as POST and the two reads as GET.
- Base :245 AlumniContributionsController > addContribution > addContribution null (occurrence 0): RENAMED. The same absent-user handler call now asserts ForbiddenException and no relevant service/index read. DTO construction changes no pre-refusal behavior.
  Current backend/src/alumni/alumni-contributions.controller.spec.ts:253: AlumniContributionsController > addContribution > addContribution with no user at all → 403 before any read.
- Base :315 AlumniContributionsController > findContributions > findContributions null (occurrence 0): RENAMED. The same absent-user handler call now asserts ForbiddenException and no relevant service/index read. DTO construction changes no pre-refusal behavior.
  Current backend/src/alumni/alumni-contributions.controller.spec.ts:328: AlumniContributionsController > findContributions > findContributions with no user at all → 403 before any read.
- Base :349 AlumniContributionsController > getStats > getStats null (occurrence 0): RENAMED. The same absent-user handler call now asserts ForbiddenException and no relevant service/index read. DTO construction changes no pre-refusal behavior.
  Current backend/src/alumni/alumni-contributions.controller.spec.ts:363: AlumniContributionsController > getStats > getStats with no user at all → 403 before any read.

### backend/src/boarding/boarding-mess.controller.spec.ts
Declarations base / launch / after: 12 / 11 / 11; rewritten retained callbacks: 2.
- Base :48 BoardingMessController > should be defined (occurrence 0): DELETED WITH REASON. Construction-only check is superseded by a real bill create with exact stamped tenant, bill fields and school scope arguments.
  Current backend/src/boarding/boarding-mess.controller.spec.ts:61: BoardingMessController > createMessBill > should call service with tenant_id merged into data.

### backend/src/communication/communication.controller.spec.ts
Declarations base / launch / after: 42 / 41 / 41; rewritten retained callbacks: 7.
- Base :105 CommunicationController > should be defined (occurrence 0): DELETED WITH REASON. The deleted construction check is superseded by a real message read asserting exact tenant, actor, query and returned envelope.
  Current backend/src/communication/communication.controller.spec.ts:107: CommunicationController > getMessages > should call service with tenant_id, userId, query, and pagination defaults.

### backend/src/financial/financial.controller.spec.ts
Declarations base / launch / after: 62 / 61 / 61; rewritten retained callbacks: 30.
- Base :81 FinancialController > should be defined (occurrence 0): DELETED WITH REASON. The deleted construction check is superseded by fee creation asserting exact tenant/school delegation and returned id.
  Current backend/src/financial/financial.controller.spec.ts:108: FinancialController > createFeeStructure > should delegate to service.

### backend/src/logs/logs.controller.spec.ts
Declarations base / launch / after: 12 / 11 / 11; rewritten retained callbacks: 0.
- Base :45 LogsController > should be defined (occurrence 0): DELETED WITH REASON. Presence-only controller check is superseded by a real logError call asserting success and persistence.
  Current backend/src/logs/logs.controller.spec.ts:48: LogsController > logError > should log error to database.
- Base :197 LogsController > logError — falsy tenant/sub (occurrence 0): RENAMED. The missing-tenant logError scenario now asserts its exact success/note envelope and no persistence. The diagnostic payload is nonempty rather than the old empty object.
  Current backend/src/logs/logs.controller.spec.ts:197: LogsController > logError — falsy tenant/sub degrades to a console log and persists nothing.
- Base :208 LogsController > logError — error handler non-Error (occurrence 0): DELETED WITH REASON. The old declaration contained only a comment and called no code. Its intended non-Error persistence fault is now actually injected and asserted as a typed 503 with the exact error response.
  Current backend/src/logs/logs.controller.spec.ts:208: LogsController > logError — a non-Error persistence fault is still 503 ERROR_LOG_PERSISTENCE_FAILED.
- Base :212 LogsController > logDebug — falsy tenant/sub (occurrence 0): RENAMED. The same falsy identity logDebug path now asserts exact success, one console call with the frontend message shape, and no database call. Tagged message replaces the empty payload.
  Current backend/src/logs/logs.controller.spec.ts:220: LogsController > logDebug — falsy tenant/sub logs to stdout only, never the database.

### backend/src/parents/parents.controller.spec.ts
Declarations base / launch / after: 31 / 30 / 30; rewritten retained callbacks: 14.
- Base :63 ParentsController > should be defined (occurrence 0): DELETED WITH REASON. The construction-only check is superseded by an authorized children read asserting the exact tenant/parent arguments and returned child id.
  Current backend/src/parents/parents.controller.spec.ts:65: ParentsController > getChildren > should call parentsService.getParentChildren after access validation.

### backend/src/settings/settings.service.spec.ts
Declarations base / launch / after: 62 / 61 / 61; rewritten retained callbacks: 14.
- Base :114 SettingsService > should be defined (occurrence 0): DELETED WITH REASON. The construction-only check is superseded by a tenant-scoped AI settings read asserting the returned list length and tenant predicate.
  Current backend/src/settings/settings.service.spec.ts:115: SettingsService > findAISettings > should return AI settings for a tenant.

### backend/src/transport/transport-routes.controller.spec.ts
Declarations base / launch / after: 28 / 27 / 27; rewritten retained callbacks: 5.
- Base :69 TransportRoutesController > should be defined (occurrence 0): DELETED WITH REASON. The construction-only check is superseded by a real route create asserting the complete server-stamped organization/tenant payload and actor id.
  Current backend/src/transport/transport-routes.controller.spec.ts:70: TransportRoutesController > createRoute > should call service with tenant_id + server-resolved organization_id.

### backend/src/library/library-fines.controller.spec.ts
Declarations base / launch / after: 9 / 9 / 9; rewritten retained callbacks: 0.
- Base :39 LibraryFinesController > should be defined (occurrence 0): DELETED WITH REASON. Presence-only controller check is superseded by an actual fine list with exact tenant, actor, filters and returned [] assertions.
  Current backend/src/library/library-fines.controller.spec.ts:71: LibraryFinesController > fines > should list fines with filters.
- Base :118 LibraryFinesController > findFines — user absent (occurrence 0): FOLDED. The explicit CLAIMLESS × identityRoutes row invokes findFines with the same absent/falsy user shape and asserts ForbiddenException plus no delegate. The old null title also passed an absent user, not a literal null request.
  Current backend/src/library/library-fines.controller.spec.ts:173: LibraryFinesController request with user absent findFines is refused and never reaches the service.
- Base :123 LibraryFinesController > findFines — falsy tenant/sub (occurrence 0): FOLDED. The explicit CLAIMLESS × identityRoutes row invokes findFines with the same absent/falsy user shape and asserts ForbiddenException plus no delegate. The old null title also passed an absent user, not a literal null request.
  Current backend/src/library/library-fines.controller.spec.ts:173: LibraryFinesController request with falsy tenant/sub findFines is refused and never reaches the service.
- Base :128 LibraryFinesController > findFines null (occurrence 0): FOLDED. The explicit CLAIMLESS × identityRoutes row invokes findFines with the same absent/falsy user shape and asserts ForbiddenException plus no delegate. The old null title also passed an absent user, not a literal null request.
  Current backend/src/library/library-fines.controller.spec.ts:173: LibraryFinesController request with user absent findFines is refused and never reaches the service.

## Verification
Detector count after: 175 (ceiling 175; floor unchanged).

    nice -n 10 pnpm --filter backend exec jest src/alumni/alumni.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-1.json
    Tests:       38 passed, 38 total

    nice -n 10 pnpm --filter backend exec jest src/owner/owner.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-2.json
    Tests:       69 passed, 69 total

    nice -n 10 pnpm --filter backend exec eslint src/analytics/advanced-analytics.service.spec.ts --max-warnings=0
    G11 ESLINT advanced-analytics.service.spec.ts PASS

    nice -n 10 pnpm --filter backend exec jest src/analytics/advanced-analytics.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-3.json
    Tests:       62 passed, 62 total

    nice -n 10 pnpm --filter backend exec eslint src/students/students.service.spec.ts --max-warnings=0
    G11 ESLINT students.service.spec.ts PASS

    nice -n 10 pnpm --filter backend exec jest src/students/students.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-4.json
    Tests:       79 passed, 79 total

    nice -n 10 pnpm --filter backend exec eslint src/export/export.service.spec.ts --max-warnings=0
    G11 ESLINT export.service.spec.ts PASS

    nice -n 10 pnpm --filter backend exec jest src/export/export.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-5.json
    Tests:       38 passed, 38 total

    nice -n 10 pnpm --filter backend exec eslint src/users/users.controller.spec.ts --max-warnings=0
    G11 ESLINT users.controller.spec.ts PASS

    nice -n 10 pnpm --filter backend exec jest src/users/users.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-6.json
    Tests:       52 passed, 52 total

    nice -n 10 pnpm --filter backend exec jest src/activities/activities.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-7.json
    Tests:       74 passed, 74 total

    nice -n 10 pnpm --filter backend exec eslint src/enrollments/enrollments.service.spec.ts --max-warnings=0
    G11 ESLINT enrollments.service.spec.ts PASS

    nice -n 10 pnpm --filter backend exec jest src/enrollments/enrollments.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-8.json
    Tests:       123 passed, 123 total

    nice -n 10 pnpm --filter backend exec jest src/common/guards/subscription.guard.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-9.json
    Tests:       34 passed, 34 total

    nice -n 10 pnpm --filter backend exec jest src/alumni/alumni.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-10.json
    Tests:       77 passed, 77 total

    nice -n 10 pnpm --filter backend exec jest src/institution/services/jss.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-11.json
    Tests:       91 passed, 91 total

    nice -n 10 pnpm --filter backend exec jest src/alumni/alumni-contributions.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-12.json
    Tests:       25 passed, 25 total

    nice -n 10 pnpm --filter backend exec jest src/boarding/boarding-mess.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-13.json
    Tests:       11 passed, 11 total

    nice -n 10 pnpm --filter backend exec jest src/communication/communication.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-14.json
    Tests:       41 passed, 41 total

    nice -n 10 pnpm --filter backend exec jest src/financial/financial.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-15.json
    Tests:       61 passed, 61 total

    nice -n 10 pnpm --filter backend exec jest src/logs/logs.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-16.json
    Tests:       15 passed, 15 total

    nice -n 10 pnpm --filter backend exec jest src/parents/parents.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-17.json
    Tests:       38 passed, 38 total

    nice -n 10 pnpm --filter backend exec jest src/settings/settings.service.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-18.json
    Tests:       61 passed, 61 total

    nice -n 10 pnpm --filter backend exec jest src/transport/transport-routes.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-19.json
    Tests:       27 passed, 27 total

    python3 scripts/count-assertion-free-specs.py backend/src 800 0
    175

    nice -n 10 pnpm --filter backend exec jest src/library/library-fines.controller.spec.ts --runTestsByPath --maxWorkers=2 --colors=false --json --outputFile=/Users/milton/.hermes/cache/scratch/g11-p3c.JqUnbH/test-20.json
    Tests:       11 passed, 11 total

## Folded mutation sample
First twenty FOLDED declarations, in the supplied p3c file order then original declaration line; repeated folds that reference the same runtime row are retained as declaration mappings, not independent runtime scenarios.
Held: 0/20.

## Files left

## Follow-ups
[]

## Unrun
Whole-backend suite, Docker, production build, whole-module coverage comparison: no non-test source changes; bounded single-spec runs only.

## LESSONS
Shell TMPDIR differed from declared Hermes scratch root. | Removed the newly created empty directory and explicitly exported TMPDIR=/Users/milton/.hermes/cache/scratch before writing any scratch data. | Shell inherited TMPDIR, not the runtime description. | Scratch runner refuses paths outside /Users/milton/.hermes/cache/scratch. | Explicit scratch path and runner path assertion.
A long parameterized-test callback failed Prettier after its behavioral run passed. | Applied the formatter-requested line breaks/indentation only. | users.controller.spec.ts parameterized callback layout. | Per-package ESLint before each spec commit; no suppressions. | 52 tests passed; subsequent G11 ESLINT users.controller.spec.ts PASS.
