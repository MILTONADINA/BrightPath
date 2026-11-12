import {
  admitReleaseOperation,
  buildReleaseAdmissionState,
  isManifestInForce,
  UNAVAILABLE_RELEASE_ADMISSION_INPUTS,
  type ActiveReleaseManifest,
  type ReleaseTrustAdmissionInputs,
} from '../common/release-trust-admission.helper';
import {
  PROFILE_ENABLED_OPERATIONS,
  RELEASE_OPERATION_CATALOGUE,
  ReleaseOperationAdmissionService,
} from './release-operation-admission.service';
import { UNCONFIGURED_RELEASE_ENVIRONMENT } from './release-environment';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/**
 * Feature 08 FR-006 (BP-RELEASE-AC-001, INV-AUTHZ-028): release admission
 * fails closed from the stored manifest, the catalogue and the profile.
 */
const OP = 'ATTENDANCE_SESSION_OPEN';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const DISABLED = {
  admitted: false,
  code: 'RELEASE.OPERATION.DISABLED',
  status: 404,
};
const UNAVAILABLE = {
  admitted: false,
  code: 'RELEASE.AUTHORITY.UNAVAILABLE',
  status: 503,
};

const manifest = (
  over: Partial<ActiveReleaseManifest> = {},
): ActiveReleaseManifest => ({
  state: 'ACTIVE',
  enabled_operations: [OP],
  not_before: new Date('2026-11-01T00:00:00.000Z'),
  not_after: new Date('2026-12-01T00:00:00.000Z'),
  ...over,
});

const inputs = (
  over: Partial<ReleaseTrustAdmissionInputs> = {},
): ReleaseTrustAdmissionInputs => ({
  activeManifest: manifest(),
  catalogueOperations: [OP],
  profileEnabledOperations: [OP],
  authorityAvailable: true,
  ...over,
});

describe('FR-006 release trust admission helper', () => {
  it('admits only when the manifest in force, the catalogue and the profile all enable the operation', () => {
    expect(admitReleaseOperation(OP, inputs(), NOW)).toEqual({
      admitted: true,
    });
  });

  it.each<[string, Partial<ReleaseTrustAdmissionInputs>]>([
    ['there is no active manifest', { activeManifest: null }],
    [
      'the manifest is not ACTIVE',
      { activeManifest: manifest({ state: 'SUSPENDED' }) },
    ],
    [
      'the manifest window has not started',
      {
        activeManifest: manifest({
          not_before: new Date('2026-11-13T00:00:00.000Z'),
        }),
      },
    ],
    [
      'the manifest window has ended',
      {
        activeManifest: manifest({
          not_after: new Date('2026-11-12T09:59:59.000Z'),
        }),
      },
    ],
    [
      'the manifest does not enable the operation',
      { activeManifest: manifest({ enabled_operations: [] }) },
    ],
    ['the catalogue does not list the operation', { catalogueOperations: [] }],
    ['the profile row is not enabled', { profileEnabledOperations: [] }],
  ])('answers RELEASE.OPERATION.DISABLED when %s', (_name, over) => {
    expect(admitReleaseOperation(OP, inputs(over), NOW)).toEqual(DISABLED);
  });

  it('answers RELEASE.AUTHORITY.UNAVAILABLE when the authority could not be read, whatever else is present', () => {
    expect(
      admitReleaseOperation(OP, inputs({ authorityAvailable: false }), NOW),
    ).toEqual(UNAVAILABLE);
    expect(
      admitReleaseOperation(OP, UNAVAILABLE_RELEASE_ADMISSION_INPUTS, NOW),
    ).toEqual(UNAVAILABLE);
  });

  it('builds a state with no manifest operations unless the manifest is in force', () => {
    expect(
      buildReleaseAdmissionState(inputs({ activeManifest: null }), NOW)
        .manifestEnabledOperations,
    ).toBeNull();
    expect(
      buildReleaseAdmissionState(inputs(), NOW).manifestEnabledOperations,
    ).toEqual(new Set([OP]));
    expect(
      isManifestInForce(
        manifest({ not_after: new Date('invalid') }),
        NOW,
      ),
    ).toBe(false);
  });
});

describe('FR-006 release operation admission service', () => {
  const ACTIVE_ROW = manifest();

  it('keeps every operation denied while the catalogue and profile enablement are empty', async () => {
    expect(RELEASE_OPERATION_CATALOGUE.size).toBe(0);
    expect(PROFILE_ENABLED_OPERATIONS.size).toBe(0);
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'pilot' });
    prisma.release_manifests.findFirst.mockResolvedValue(ACTIVE_ROW);
    const service = new ReleaseOperationAdmissionService(prisma as never);
    await expect(service.decideForTenant('tenant-1', OP, NOW)).resolves.toEqual(
      DISABLED,
    );
  });

  it('derives the cohort from the tenant and the environment from the deployment, with explicit predicates', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockResolvedValue({ cohort_key: 'pilot' });
    const service = new ReleaseOperationAdmissionService(prisma as never);
    await service.decideForTenant('tenant-1', OP, NOW);
    expect(prisma.cohort_members.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-1', status: 'ACTIVE' },
      }),
    );
    expect(prisma.release_manifests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          cohort_key: 'pilot',
          environment: UNCONFIGURED_RELEASE_ENVIRONMENT,
          state: 'ACTIVE',
        },
      }),
    );
  });

  it('answers disabled without reading a manifest when the tenant is in no cohort', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const service = new ReleaseOperationAdmissionService(prisma as never);
    await expect(service.decideForTenant('tenant-1', OP, NOW)).resolves.toEqual(
      DISABLED,
    );
    expect(prisma.release_manifests.findFirst).not.toHaveBeenCalled();
  });

  it('answers disabled for an empty tenant id without any read', async () => {
    const prisma = cohortProfilesPrismaDouble();
    const service = new ReleaseOperationAdmissionService(prisma as never);
    await expect(service.decideForTenant('', OP, NOW)).resolves.toEqual(
      DISABLED,
    );
    expect(prisma.cohort_members.findFirst).not.toHaveBeenCalled();
  });

  it('answers RELEASE.AUTHORITY.UNAVAILABLE when the manifest store cannot be read', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.cohort_members.findFirst.mockRejectedValue(new Error('pool down'));
    const service = new ReleaseOperationAdmissionService(prisma as never);
    await expect(service.decideForTenant('tenant-1', OP, NOW)).resolves.toEqual(
      UNAVAILABLE,
    );
  });
});
