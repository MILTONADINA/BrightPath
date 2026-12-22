# Gate [11] deleted declarations — continuation c03

Status: PARTIAL. Continuation c03: exactly the six assigned files, in supplied order. Not completion of the 139-file programme.

Base: `6743a871c1499c1cf7385fac111bff9083cc9f2e`. Launch: `0ff3060c915a2bd9f4fa8607d38c026a0973b78b`. Branch: `test/gate11-deleted-tests-c03-20261222`.

Four totals classify declarations absent at launch; restored cases stay in DELETED WITHOUT REASON to preserve the before/after audit trail. Construction-only declarations are not behavioural folds. AST declarations count it.each/loop bodies once, not runtime rows. Unchanged retained declarations are listed separately.

Reviewed files: 1; left in c03: 5; FOLDED 6; RENAMED 1; DELETED WITH REASON 1; DELETED WITHOUT REASON 0; restored 0.

Detector count after: None. Floor, detector, baselines and ratchets remain outside the edit scope.

## backend/src/grades/assessments/assessments.controller.spec.ts

Declarations: base 18; launch 12; current 12.

### Base declarations

- L45: GradesAssessmentsController > should be defined [occurrence 0]
- L55: GradesAssessmentsController > create > should delegate to gradesService.createAssessment [occurrence 0]
- L68: GradesAssessmentsController > findAll > should list assessments with filters [occurrence 0]
- L88: GradesAssessmentsController > findOne > should return assessment by id [occurrence 0]
- L104: GradesAssessmentsController > update > should update assessment [occurrence 0]
- L117: GradesAssessmentsController > update > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L134: GradesAssessmentsController > remove > should delete assessment [occurrence 0]
- L147: GradesAssessmentsController > getStatistics > should return statistics [occurrence 0]
- L163: GradesAssessmentsController > updateStatus > should update status [occurrence 0]
- L175: GradesAssessmentsController > updateStatus > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L195: GradesAssessmentsController > forwards only route-authorized roles to assessment operations [occurrence 0]
- L235: GradesAssessmentsController > create — falsy tenant/sub [occurrence 0]
- L246: GradesAssessmentsController > findAll — falsy tenant/sub [occurrence 0]
- L259: GradesAssessmentsController > findOne — falsy tenant/sub [occurrence 0]
- L269: GradesAssessmentsController > update — falsy tenant/sub [occurrence 0]
- L281: GradesAssessmentsController > remove — falsy tenant/sub [occurrence 0]
- L291: GradesAssessmentsController > getStatistics — falsy tenant/sub [occurrence 0]
- L301: GradesAssessmentsController > updateStatus — falsy tenant/sub [occurrence 0]

### Current declarations

- L56: GradesAssessmentsController > create > should delegate to gradesService.createAssessment [occurrence 0]
- L69: GradesAssessmentsController > findAll > should list assessments with filters [occurrence 0]
- L89: GradesAssessmentsController > findOne > should return assessment by id [occurrence 0]
- L105: GradesAssessmentsController > update > should update assessment [occurrence 0]
- L118: GradesAssessmentsController > update > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L135: GradesAssessmentsController > remove > should delete assessment [occurrence 0]
- L148: GradesAssessmentsController > getStatistics > should return statistics [occurrence 0]
- L164: GradesAssessmentsController > updateStatus > should update status [occurrence 0]
- L176: GradesAssessmentsController > updateStatus > threads the caller (sub + roles) for object-level auth [occurrence 0]
- L196: GradesAssessmentsController > forwards only route-authorized roles to assessment operations [occurrence 0]
- L264: GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service [occurrence 0]
- L274: GradesAssessmentsController > create — falsy tenant/sub forwards only the subject; the service derives the tenant [occurrence 0]

### Absent-at-launch dispositions

- Base L45 `should be defined` — DELETED WITH REASON. Construction is exercised by the surviving create delegation test, which calls the injected controller and asserts the returned assessment and exact service arguments.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:56` — GradesAssessmentsController > create > should delegate to gradesService.createAssessment.
- Base L235 `create — falsy tenant/sub` — RENAMED. The renamed test still invokes create with falsy claims and now asserts the typed service refusal and exact empty-subject delegation instead of swallowing an error.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:274` — GradesAssessmentsController > create — falsy tenant/sub forwards only the subject; the service derives the tenant.
- Base L246 `findAll — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity using its current DTO signature and asserts ForbiddenException plus zero service calls; the original findAll extra positional arguments were not its real signature.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: findAllAssessments.
- Base L259 `findOne — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: findAssessmentById.
- Base L269 `update — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: updateAssessment.
- Base L281 `remove — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: deleteAssessment.
- Base L291 `getStatistics — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: getAssessmentStatistics.
- Base L301 `updateStatus — falsy tenant/sub` — FOLDED. The tenantRoutes row invokes the same handler with falsy identity and asserts ForbiddenException plus zero calls to every service mock.
  Surviving test: `backend/src/grades/assessments/assessments.controller.spec.ts:264` — GradesAssessmentsController > %s — falsy tenant/sub is 403 Tenant context required and never reaches the service. Row: updateAssessmentStatus.

## Executed verification

Command: `python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/grades/assessments/assessments.controller.spec.ts --maxWorkers=2 --colors=false --json --outputFile="$G11_C03_SCRATCH/grades.json"`

    Tests:       17 passed, 17 total

## Module coverage (diagnostic single-spec selectors)

No non-test production statements/functions were added or modified; uncovered changed production lines: none. Whole-backend canonical coverage is not claimed.

## Fixed-rule folded sample

None

Held: 0/20. Failing runs must name the selected tests and real matcher failures; runtime/import errors do not qualify.


## Follow-ups


## Unrun

- Whole backend suite, full CI, Docker, production, contract generation (outside this lane).

## LESSONS

- Paginated JSON was initially parsed as complete | read every page before parsing | scratch report.py:read_all, not a repository defect | reject empty intermediate pages and let JSON reject truncated input | full six-file inventory now parses; the initial truncated parse raised JSONDecodeError.
