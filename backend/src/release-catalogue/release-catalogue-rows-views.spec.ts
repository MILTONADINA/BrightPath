import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { AuditSearchAuthorityGuard } from '../audit/audit-search-authority.guard';
import { AuditSearchSnapshotController } from '../audit/audit-search-snapshot.controller';
import { MfaCeremonyController } from '../auth-ceremonies/mfa-ceremony.controller';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { BffMfaChallengeController } from '../auth/web-ceremonies/bff-mfa-challenge.controller';
import { ElevationCeremonyController } from '../auth/web-ceremonies/elevation-ceremony.controller';
import { WebSessionMfaCeremonyController } from '../auth/web-ceremonies/mfa-ceremony.controller';
import { grantedTenantIsolationCapabilities } from '../common/capabilities/tenant-isolation.capabilities';
import { scopeFromRoleRows } from '../common/organization-scope.helper';
import { SentryService } from '../common/monitoring/sentry.service';
import { LearnerBatchController } from '../enrollments/learner-batch/learner-batch.controller';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';
import { FinanceStudentsController } from '../finance/finance-students.controller';
import { FinanceStudentStatementGuard } from '../finance/finance-student-statement.guard';
import { LearnerOnboardController } from '../learner-onboard/learner-onboard.controller';
import { LogsController } from '../logs/logs.controller';
import { RecordBoundaryStatementCohortController } from '../record-boundaries/finance/statement-cohort.controller';
import { ReportProjectionController } from '../reports/report-projection.controller';
import {
  buildExecutionRegistry,
  executionOperationId,
} from '../release-authority/release-authority-execution-registry.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  handlerBindings,
  type DiscoveredController,
} from './release-catalogue-binding.helper';

/**
 * FIRST_SCHOOL_PORTAL_V1 rows 41, 43, 44, 45, 50, 51, 52, 53, 54 (views; P2
 * piece P1, CTO decisions OPEN-1 and OPEN-2 as corrected 2026-11-25). A route
 * is catalogued only when its handler predicates the session tenant and one
 * school; a pre-principal or platform-scoped route is not
 * TENANT_SCHOOL_RESOURCE. Row 50 is mapped by the CTO decision 2026-12-15;
 * SEC-127 maps the BFF MFA/elevation ceremonies; row 51's batch routes are mapped
 * since 2026-12-31 (own pending ids, on no release list, so a restricted runtime
 * still refuses them); the other rows remain NOT_MAPPED: no typed entry names
 * it, no entry binds any of its candidate routes, and the installed execution
 * registry declares none of their handlers. Each test below also pins the
 * source fact that makes the row NOT_MAPPED, so a change to that fact fails
 * here and the row must be re-examined.
 */

const statementCohort = RecordBoundaryStatementCohortController.prototype;
const financeStudents = FinanceStudentsController.prototype;
const reports = ReportProjectionController.prototype;
const auditSearch = AuditSearchSnapshotController.prototype;
const onboard = LearnerOnboardController.prototype;
const batches = LearnerBatchController.prototype;
const webMfa = WebSessionMfaCeremonyController.prototype;
/** Row 51 candidates that are catalogued, by exact handler. */
const BATCH_HANDLERS: ReadonlySet<unknown> = new Set([
  batches.create,
  batches.commit,
  batches.cancel,
  batches.get,
  batches.items,
]);
const bffMfa = BffMfaChallengeController.prototype;
const legacyMfa = MfaCeremonyController.prototype;
const elevation = ElevationCeremonyController.prototype;
const logs = LogsController.prototype;

/** Each row and the candidate routes its effect would use, with their compiled binding. */
const ROWS = [
  {
    row: 41,
    requirement: 'BP-STATEMENT-VIEW-001',
    routes: [
      {
        controller: RecordBoundaryStatementCohortController,
        handler: statementCohort.page,
        binding: 'GET /api/v1/finance/statements/:studentId',
      },
      {
        controller: FinanceStudentsController,
        handler: financeStudents.statement,
        binding: 'GET /api/v1/finance/students/:studentId/statement',
      },
    ],
  },
  {
    row: 43,
    requirement: 'BP-REPORT-VIEW-001',
    routes: [
      {
        controller: ReportProjectionController,
        handler: reports.view,
        binding: 'GET /api/v1/reports/:projection',
      },
    ],
  },
  { row: 44, requirement: 'BP-AUDIT-WRITE-001', routes: [] },
  {
    row: 45,
    requirement: 'BP-AUDIT-SEARCH-001',
    routes: [
      {
        controller: AuditSearchSnapshotController,
        handler: auditSearch.search,
        binding: 'GET /api/v1/audit/search',
      },
      {
        controller: AuditSearchSnapshotController,
        handler: auditSearch.createSnapshot,
        binding: 'POST /api/v1/audit/search/snapshots',
      },
    ],
  },
  {
    row: 50,
    requirement: 'BP-LEARNER-ONBOARD-001',
    routes: [
      {
        controller: LearnerOnboardController,
        handler: onboard.onboard,
        binding: 'POST /api/v1/schools/:organizationId/learner-onboarding',
      },
    ],
  },
  {
    row: 51,
    requirement: 'BP-LEARNER-ONBOARD-BATCH-001',
    routes: [
      {
        controller: LearnerBatchController,
        handler: batches.create,
        binding: 'POST /api/v1/enrollments/batches',
      },
      {
        controller: LearnerBatchController,
        handler: batches.commit,
        binding: 'POST /api/v1/enrollments/batches/:batchId/commit',
      },
      {
        controller: LearnerBatchController,
        handler: batches.cancel,
        binding: 'POST /api/v1/enrollments/batches/:batchId/cancel',
      },
      {
        controller: LearnerBatchController,
        handler: batches.get,
        binding: 'GET /api/v1/enrollments/batches/:batchId',
      },
      {
        controller: LearnerBatchController,
        handler: batches.items,
        binding: 'GET /api/v1/enrollments/batches/:batchId/items',
      },
    ],
  },
  {
    row: 52,
    requirement: 'BP-IDENTITY-MFA-001',
    routes: [
      {
        controller: WebSessionMfaCeremonyController,
        handler: webMfa.enroll,
        binding: 'POST /api/v1/auth/web-session/mfa/enroll',
      },
      {
        controller: WebSessionMfaCeremonyController,
        handler: webMfa.replace,
        binding: 'POST /api/v1/auth/web-session/mfa/replace',
      },
      {
        controller: WebSessionMfaCeremonyController,
        handler: webMfa.verify,
        binding: 'POST /api/v1/auth/web-session/mfa/verify',
      },
      {
        controller: BffMfaChallengeController,
        handler: bffMfa.factors,
        binding: 'GET /api/v1/auth/web-session/mfa/factors',
      },
      {
        controller: BffMfaChallengeController,
        handler: bffMfa.challenge,
        binding: 'POST /api/v1/auth/web-session/mfa/challenge',
      },
      {
        controller: MfaCeremonyController,
        handler: legacyMfa.enrol,
        binding: 'POST /api/v1/auth/mfa/enroll',
      },
    ],
  },
  {
    row: 53,
    requirement: 'BP-SESSION-ELEVATE-001',
    routes: [
      {
        controller: ElevationCeremonyController,
        handler: elevation.elevate,
        binding: 'POST /api/v1/auth/web-session/elevate',
      },
    ],
  },
  {
    row: 54,
    requirement: 'BP-CRASH-EVENT-001',
    routes: [
      {
        controller: LogsController,
        handler: logs.logError,
        binding: 'POST /api/v1/logs/errors',
      },
    ],
  },
] as const;

const ROUTES = ROWS.flatMap((r) =>
  r.routes.map((route) => ({ row: r.row, ...route })),
);

const CONTROLLERS: readonly DiscoveredController[] = ROUTES.map((r) => ({
  metatype: r.controller,
  handlers: [r.handler],
}));

const VIEWS_HEADER =
  '// ------------- VIEWS (FIRST_SCHOOL_PORTAL_V1 rows 41, 43, 44, 45, 50, 51, 52, 53, 54)';

/** The generated static route inventory (scripts/generate-operation-catalogue.mjs). */
function inventoryIds(): Set<string> {
  const raw = readFileSync(
    join(__dirname, '..', '..', 'operation-catalogue.json'),
    'utf8',
  );
  const doc = JSON.parse(raw) as { operations: { id: string }[] };
  return new Set(doc.operations.map((op) => op.id));
}

function heldByAnyRole(capability: string): boolean {
  return Object.values(ROLE_CAPABILITIES).some((caps) =>
    (caps as readonly string[]).includes(capability),
  );
}

const registry = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES, CONTROLLERS);

describe('FIRST_SCHOOL_PORTAL_V1 rows 41, 43-45, 50-54 (views) release-catalogue entries', () => {
  it('the views block is present and holds no entry', () => {
    const source = readFileSync(
      join(__dirname, 'release-catalogue.entries.ts'),
      'utf8',
    );
    const start = source.indexOf(VIEWS_HEADER);
    expect(start).toBeGreaterThanOrEqual(0);
    const rest = source.slice(start + VIEWS_HEADER.length);
    const block = rest.slice(0, rest.indexOf('// -------------'));
    expect(block.length).toBeGreaterThan(0);
    expect(block).not.toContain('catalogue_operation_id');
    for (const { requirement } of ROWS) expect(block).toContain(requirement);
  });

  it.each(ROWS)(
    'row $row $requirement has only its explicitly mapped entries',
    ({ requirement }) => {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.requirement_id === requirement,
        ).map((entry) => entry.catalogue_operation_id),
      ).toEqual(
        requirement === 'BP-LEARNER-ONBOARD-001'
          ? ['learner.onboard.create']
          : requirement === 'BP-IDENTITY-MFA-001'
            ? [
                'auth.bff.web_session_mfa_factors',
                'auth.bff.web_session_mfa_enroll',
                'auth.bff.web_session_mfa_replace',
              ]
            : [],
      );
    },
  );

  it.each(ROUTES)(
    'row $row candidate $binding is mounted with only explicit BFF execution authority',
    ({ controller, handler, binding }) => {
      expect(handlerBindings(controller, handler)).toEqual([binding]);
      expect(inventoryIds().has(executionOperationId(binding))).toBe(true);
      const entry = RELEASE_CATALOGUE_ENTRIES.find(
        (e) => e.binding === binding,
      );
      const prerequisite = [
        'POST /api/v1/auth/web-session/mfa/verify',
        'POST /api/v1/auth/web-session/mfa/challenge',
        'POST /api/v1/auth/web-session/elevate',
      ].includes(binding);
      const schoolBff =
        prerequisite ||
        [
          'POST /api/v1/auth/web-session/mfa/enroll',
          'POST /api/v1/auth/web-session/mfa/replace',
          'GET /api/v1/auth/web-session/mfa/factors',
        ].includes(binding);
      expect(entry !== undefined).toBe(
        schoolBff ||
          handler === onboard.onboard ||
          BATCH_HANDLERS.has(handler) ||
          // b0101 screens finance: a deny-only pending-id row (ruled).
          handler === financeStudents.statement,
      );
      if (prerequisite) {
        expect(entry).toMatchObject({
          requirement_id: 'BP-RELEASE-TCB-001',
          scope_kind: 'TENANT_SCHOOL',
          operation_class: 'AUTHENTICATION_BFF',
          authentication_class: 'USER',
          boot_rule: 'TCB_ONLY',
          control_plane: { kind: 'PREREQUISITE' },
        });
      }
      expect(registry.definitions.has(handler)).toBe(
        schoolBff ||
          handler === onboard.onboard ||
          BATCH_HANDLERS.has(handler) ||
          // b0101 screens finance: a deny-only pending-id row (ruled).
          handler === financeStudents.statement,
      );
    },
  );

  it('the execution registry declares exactly the six SCHOOL BFF ceremonies, the single-learner onboarding handler the five batch handlers and the deny-only statement read, never other business rows', () => {
    expect(registry.definitions.size).toBe(13);
    for (const handler of BATCH_HANDLERS)
      expect(registry.definitions.has(handler as never)).toBe(true);
    expect(registry.definitions.has(onboard.onboard)).toBe(true);
  });

  it('row 41: both statement reads require school grants; an admin label still yields no statement authority', () => {
    // OWNER_DECISIONS_2026-10-07.md:699 (authority is per catalogued operation): the school-scoped read
    // and the per-student read both use school grants, never tenant-wide labels.
    // Catalogue admission remains independently pinned above.
    expect(
      Reflect.getMetadata(ROLES_KEY, statementCohort.page),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, statementCohort.page),
    ).toEqual(['BP-STATEMENT-VIEW-001']);
    expect(
      Reflect.getMetadata(ROLES_KEY, financeStudents.statement),
    ).toBeUndefined();
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, financeStudents.statement),
    ).toEqual(['BP-STATEMENT-VIEW-001']);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, financeStudents.statement),
    ).toEqual([FinanceStudentStatementGuard]);
    expect(FinanceStudentStatementGuard.prototype).toBeInstanceOf(
      SchoolCapabilityGuard,
    );
    expect(
      Reflect.getMetadata(GUARDS_METADATA, FinanceStudentsController),
    ).not.toContain(RolesGuard);
    const tenantId = '00000000-0000-4000-8000-000000000001';
    const scope = scopeFromRoleRows([{ role: 'admin', organization_id: null }]);
    expect(scope.tenantWide).toBe(true);
    expect(invoiceOrganizationWhere(scope, tenantId)).toEqual(
      invoiceOrganizationWhere(undefined, tenantId),
    );
    const school = '00000000-0000-4000-8000-000000000002';
    expect(
      invoiceOrganizationWhere(
        { tenantWide: false, organizationIds: [school] },
        tenantId,
      ),
    ).not.toEqual(invoiceOrganizationWhere(undefined, tenantId));
  });

  it('row 43: the report view is role-grant gated (no label) and a label confers no capability', () => {
    expect(Reflect.getMetadata(ROLES_KEY, reports.view)).toBeUndefined();
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, ReportProjectionController),
    ).toEqual(['BP-REPORT-VIEW-001']);
    expect(grantedTenantIsolationCapabilities()).toEqual([]);
  });

  it('row 44: the audit write is no role capability and has no route of its own', () => {
    expect(heldByAnyRole('BP-AUDIT-WRITE-001')).toBe(false);
  });

  it('row 45: the audit-search bindings also admit the platform-operator lane', () => {
    expect(AuditSearchAuthorityGuard.prototype).toBeInstanceOf(
      SchoolCapabilityGuard,
    );
    expect(
      (ROLE_CAPABILITIES.platform_operator as readonly string[]).includes(
        'BP-AUDIT-SEARCH-001',
      ),
    ).toBe(true);
  });

  it('rows 50 and 51: the routes require their distinct school capabilities', () => {
    expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, onboard.onboard)).toEqual(
      ['BP-LEARNER-ONBOARD-001'],
    );
    expect(
      Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, LearnerBatchController),
    ).toEqual(['BP-LEARNER-ONBOARD-BATCH-001']);
    // The register and PRODUCT_SPEC.md half of rows 50 and 51 reads docs/, outside the
    // canonical backend mount: release-catalogue-rows-views.repo-contract.test.ts (gate [84]).
  });

  it('rows 52 and 53: MFA and elevation are principal ceremonies no role holds', () => {
    expect(heldByAnyRole('BP-IDENTITY-MFA-001')).toBe(false);
    expect(heldByAnyRole('BP-SESSION-ELEVATE-001')).toBe(false);
    for (const handler of [
      webMfa.enroll,
      webMfa.replace,
      webMfa.verify,
      bffMfa.factors,
      bffMfa.challenge,
      elevation.elevate,
    ]) {
      expect(
        Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler),
      ).toBeUndefined();
    }
  });

  it('row 54: the only error-report route is public (pre-principal) and no role holds the crash row', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, logs.logError)).toBe(true);
    expect(heldByAnyRole('BP-CRASH-EVENT-001')).toBe(false);
  });

  it('row 54: the crash report is an in-process emission with no route (SentryService is no controller)', () => {
    expect(Reflect.getMetadata(PATH_METADATA, SentryService)).toBeUndefined();
    for (const name of Object.getOwnPropertyNames(SentryService.prototype)) {
      const member = Object.getOwnPropertyDescriptor(
        SentryService.prototype,
        name,
      )?.value as unknown;
      if (typeof member !== 'function') continue;
      expect(Reflect.getMetadata(PATH_METADATA, member)).toBeUndefined();
      expect(Reflect.getMetadata(METHOD_METADATA, member)).toBeUndefined();
    }
  });
});
