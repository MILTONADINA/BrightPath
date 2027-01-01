import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { Test } from '@nestjs/testing';
import { approverOperation } from '../approver-grants/approver-families';
import {
  world,
  TENANT,
  FOREIGN,
  SCHOOL,
  SIBLING,
  ADMIN,
  PERSON,
  OTHER,
} from '../approver-grants/approver-grants.spec-helper';
import * as sessionProof from '../auth/mfa-session-proof.helper';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ACCESS_ADMISSION } from './access-grants/access-governance';
import { LmsAccessGrantsModule } from './access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from './evidence/lms-evidence.module';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_SOURCE,
  governanceOperation,
  type GovernanceFamily,
} from './governance/lms-governance.contract';
import { LmsGovernanceModule } from './governance/lms-governance.module';
import { LmsLifecycleEvidenceAuthority } from './lms-lifecycle-approvers';
import { memoryTable, type Row } from './lms-lifecycle.spec-helper';

export const STUDENT = '40000000-0000-4000-8000-000000000001';
export const MATERIAL = '50000000-0000-4000-8000-000000000001';
export const COURSE = '60000000-0000-4000-8000-000000000001';
export const UNIT = '70000000-0000-4000-8000-000000000001';

const FAMILIES: GovernanceFamily[] = [
  'lms_capability_profile',
  'lms_external_resource_registry',
  'lms_transfer_limits',
];
const APPROVER_FAMILIES = [
  'lms.external_resources',
  'lms.transfer_limits',
  'lms.guardian_access',
  'lms.accommodations',
  'lms.discussion_policy',
  'lms.completion_evidence',
  'lms.media_representations',
];
const LIVE = {
  effective_from: new Date('2020-01-01T00:00:00Z'),
  effective_until: new Date('2099-01-01T00:00:00Z'),
};

/** One row per read family: `version` is stored under every family's column name. */
function versioned(tenant: string, school: string, version: number): Row {
  return {
    id: `${tenant.slice(-1)}${school.slice(-1)}${String(version).padStart(6, '0')}-0000-4000-8000-000000000000`,
    tenant_id: tenant,
    organization_id: school,
    version,
    version_no: version,
    evidence_version: version,
  };
}

export async function lifecycleApp({ realRolesGuard = false } = {}) {
  const w = world();
  if (!realRolesGuard)
    w.seed({
      role: 'teacher',
      principal_id: PERSON,
      operations: ['BP-TEACHING-001'],
    });
  const source = {
    load: jest.fn<Promise<object | null>, []>().mockResolvedValue(null),
  };
  for (const row of w.db.organizations.rows) row.archived_at = null;
  for (const row of w.db.profiles.rows) row.archived_at = null;
  for (const family of APPROVER_FAMILIES)
    w.nominated({
      operations: [approverOperation(family)],
      effective_to: null,
    });
  const tables = {
    lms_governance_versions: memoryTable(),
    lms_access_decision_drafts: memoryTable(),
    lms_governance_capability_entries: memoryTable(),
    lms_governance_resource_entries: memoryTable(),
    lms_governance_transfer_limit_entries: memoryTable(),
    lms_access_policy_versions: memoryTable(),
    lms_guardian_grant_decisions: memoryTable(),
    lms_accommodation_decisions: memoryTable(),
    lms_discussion_policy_versions: memoryTable(),
    lms_completion_evidence: memoryTable(),
    lms_media_representations: memoryTable(),
    students: memoryTable(),
    schools: memoryTable([{ tenant_id: TENANT, organization_id: SCHOOL }]),
  };
  Object.assign(w.db, tables);
  /** Own versions 1 and 2, then higher-numbered rows other scopes must hide. */
  const seed = () => {
    for (const [tenant, school, version] of [
      [TENANT, SCHOOL, 1],
      [TENANT, SCHOOL, 2],
      [FOREIGN, SCHOOL, 8],
      [TENANT, SIBLING, 9],
    ] as const) {
      const base = versioned(tenant, school, version);
      // Each version's one entry carries a marker naming its owner.
      const marker = `marker:${tenant}:${school}:${version}`;
      for (const [family, table, field] of [
        [FAMILIES[0], tables.lms_governance_capability_entries, 'capability'],
        [FAMILIES[1], tables.lms_governance_resource_entries, 'host'],
        [FAMILIES[2], tables.lms_governance_transfer_limit_entries, 'category'],
      ] as const)
        table.rows.push({
          tenant_id: tenant,
          organization_id: school,
          version_id: `${family}-${String(base.id)}`,
          position: 0,
          [field]: marker,
          link_checked_at: new Date('2026-01-01T00:00:00Z'),
          limit_bytes: 1n,
        });
      for (const family of FAMILIES)
        tables.lms_governance_versions.rows.push({
          ...base,
          id: `${family}-${String(base.id)}`,
          family,
          state: 'published',
          profile_version: 'profile-1',
          artifact_ref: 'artifact-1',
          source_ref: 'source-1',
          entry_count: 1,
          effective_from: LIVE.effective_from,
          effective_to: LIVE.effective_until,
          reason: 'private-reason',
        });
      for (const family of ['lms_guardian_material', 'lms_accommodation'])
        tables.lms_access_policy_versions.rows.push({
          ...base,
          ...LIVE,
          id: `${family}-${String(base.id)}`,
          family,
          purposes: [],
          projections: [],
          allowed_rules: [],
          request: 'sealed-request',
        });
      const decision = {
        ...base,
        ...LIVE,
        chain_id: STUDENT,
        state: 'approved',
        record_ref: base.id,
        request: JSON.stringify({
          input: { target: { evidenceState: 'clear' } },
        }),
      };
      tables.lms_accommodation_decisions.rows.push({ ...decision });
      tables.lms_guardian_grant_decisions.rows.push({
        ...decision,
        chain_id: JSON.stringify([MATERIAL, STUDENT, ADMIN, 'learning']),
      });
      tables.lms_discussion_policy_versions.rows.push({
        ...base,
        appeal_window_days: version,
        quarantine_hides_descendants: true,
      });
      tables.lms_completion_evidence.rows.push({
        ...base,
        course_id: COURSE,
        module_id: UNIT,
        learner_id: STUDENT,
        source: 'outcome',
        revoked_at: null,
      });
      tables.lms_media_representations.rows.push({
        ...base,
        material_id: MATERIAL,
        profile_id: 'profile-1',
        codec: 'none',
        container: 'pdf',
        byte_size: 12n,
      });
    }
  };
  const admitted = { value: true };
  const session = { user: { sub: PERSON, tenant_id: TENANT } as Row };
  jest
    .spyOn(LmsLifecycleEvidenceAuthority.prototype, 'isOperationAdmitted')
    .mockImplementation(() => Promise.resolve(admitted.value));
  // The publish route asks for the session's second factor.
  jest.spyOn(sessionProof, 'loadSessionElevation').mockResolvedValue({
    factorId: 'factor-1',
    elevatedAtMs: Date.now(),
    principalEpoch: 1,
  });
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest<Row>().user = { ...session.user };
      return true;
    },
  };
  const builder = Test.createTestingModule({
    imports: [LmsGovernanceModule, LmsAccessGrantsModule, LmsEvidenceModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideProvider(LMS_GOVERNANCE_ADMISSION)
    .useValue({
      current: () =>
        Promise.resolve(
          admitted.value
            ? {
                version: 'profile-1',
                artifactRef: 'artifact-1',
                operationIds: new Set(
                  FAMILIES.flatMap((family) => [
                    governanceOperation(family, 'read'),
                    governanceOperation(family, 'publish'),
                  ]),
                ),
              }
            : null,
        ),
    })
    .overrideProvider(LMS_GOVERNANCE_SOURCE)
    .useValue({
      load: source.load,
      isCurrent: () => Promise.resolve(true),
    })
    .overrideProvider(LMS_ACCESS_ADMISSION)
    .useValue({ isAdmitted: () => Promise.resolve(admitted.value) })
    .overrideGuard(SupabaseGuard)
    .useValue(signIn);
  // The stub only answers the label scope; `realRolesGuard` keeps the guard.
  if (!realRolesGuard)
    builder.overrideGuard(RolesGuard).useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<Row>().organizationScope = {
          tenantWide: false,
          organizationIds: [SCHOOL],
        };
        return true;
      },
    });
  const module = await builder.compile();
  const app: INestApplication = module.createNestApplication();
  // The same pipe backend/src/app-setup.ts installs.
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return { app, w, tables, seed, admitted, session, source };
}

export const OUTSIDERS: [string, Row][] = [
  ['another tenant', { sub: PERSON, tenant_id: FOREIGN }],
  ['an impersonator', { sub: PERSON, tenant_id: TENANT, actorSub: OTHER }],
];
export { TENANT, SCHOOL, SIBLING, ADMIN, PERSON, OTHER };
