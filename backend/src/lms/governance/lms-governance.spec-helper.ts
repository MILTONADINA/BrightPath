import type { Prisma } from '@prisma/client';
import type {
  GovernanceActor,
  GovernanceCommand,
  GovernanceFamily,
  GovernanceSource,
  AdmittedLmsProfile,
} from './lms-governance.contract';
import { governanceOperation } from './lms-governance.contract';
import type {
  GovernanceAppend,
  GovernanceVersion,
} from './lms-governance-store.port';
import { LmsGovernanceService } from './lms-governance.service';

export const NOW = new Date('2026-12-22T12:00:00Z');
export const actor: GovernanceActor = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  schoolId: '20000000-0000-4000-8000-000000000001',
  personId: '30000000-0000-4000-8000-000000000001',
  scope: {
    tenantWide: false,
    organizationIds: ['20000000-0000-4000-8000-000000000001'],
  },
};
export const destination = {
  host: 'learning.example',
  path_prefix: '/',
  allow_subdomains: false,
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'approved',
  accessibility_status: 'approved',
  link_status: 'available',
  link_checked_at: '2026-12-22T10:00:00Z',
  alternative_url: null,
};
export const transfer = {
  category: 'approved-document',
  limit_bytes: 2048,
  resumable_approved: false,
  evidence_ref: 'measurement-1',
};
export const capability = {
  capability: 'materials',
  outcome_id: 'outcome-1',
  operation_id: 'materials.read',
  guardian_reads_enabled: false,
};

export function fixture(family: GovernanceFamily) {
  const command: GovernanceCommand = {
    family,
    intentId: 'intent-1',
    baseVersion: 0,
    sourceRef: 'published-source-1',
    reason: 'School approved version',
  };
  const source: GovernanceSource = {
    tenantId: actor.tenantId,
    schoolId: actor.schoolId,
    family,
    profileVersion: 'profile-1',
    artifactRef: 'artifact-1',
    subjectId: '40000000-0000-4000-8000-000000000001',
    effectiveFrom: new Date('2026-12-22T11:00:00Z'),
    effectiveTo: new Date('2026-12-23T11:00:00Z'),
    provenance: 'retained-review-1',
    state: 'published',
    values: {
      entries: [
        family === 'lms_capability_profile'
          ? capability
          : family === 'lms_external_resource_registry'
            ? destination
            : transfer,
      ],
    },
  };
  const profile: AdmittedLmsProfile = {
    version: source.profileVersion,
    artifactRef: source.artifactRef,
    operationIds: new Set([
      governanceOperation(family, 'publish'),
      governanceOperation(family, 'read'),
      'materials.read',
    ]),
  };
  const row: GovernanceVersion = {
    id: '50000000-0000-4000-8000-000000000001',
    tenant_id: actor.tenantId,
    organization_id: actor.schoolId,
    family,
    version_no: 1,
    intent_id: command.intentId,
    source_ref: command.sourceRef,
    actor_id: actor.personId,
    subject_id: source.subjectId,
    reason: command.reason,
    profile_version: source.profileVersion,
    artifact_ref: source.artifactRef,
    provenance: source.provenance,
    state: source.state,
    effective_from: source.effectiveFrom,
    effective_to: source.effectiveTo,
    values: JSON.parse(JSON.stringify(source.values)) as Prisma.JsonObject,
    operation_id: governanceOperation(family, 'publish'),
    created_at: NOW,
  };
  const store = {
    current: jest
      .fn<Promise<GovernanceVersion | null>, []>()
      .mockResolvedValue(row),
    findIntent: jest
      .fn<Promise<GovernanceVersion | null>, []>()
      .mockResolvedValue(null),
    append: jest
      .fn<
        Promise<GovernanceVersion>,
        [
          GovernanceActor,
          GovernanceCommand,
          GovernanceAppend,
          (transaction: Prisma.TransactionClient) => Promise<void>,
        ]
      >()
      .mockResolvedValue(row),
  };
  const admission = {
    current: jest
      .fn<Promise<AdmittedLmsProfile | null>, []>()
      .mockResolvedValue(profile),
  };
  const sources = {
    load: jest
      .fn<Promise<GovernanceSource | null>, []>()
      .mockResolvedValue(source),
    isCurrent: jest.fn().mockResolvedValue(true),
    assertApprovable: jest.fn().mockResolvedValue(undefined),
  };
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  const storage = {
    maxBytesFor: jest.fn<Promise<number | null>, []>().mockResolvedValue(2048),
  };
  const service = new LmsGovernanceService(
    store,
    admission,
    sources,
    approvers,
    storage,
  );
  return {
    command,
    source,
    row,
    profile,
    store,
    admission,
    sources,
    approvers,
    storage,
    service,
  };
}
