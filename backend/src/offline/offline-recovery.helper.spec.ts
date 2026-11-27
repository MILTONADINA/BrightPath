// Spec: features/feature-28-offline-recovery.md (FR-003, FR-005, FR-006).
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../common/errors/domain.exception';
import {
  FIRST_SCHOOL_PORTAL_V1,
  OFFLINE_RECOVERY_OPERATIONS,
  OFFLINE_RECOVERY_POLICY_INPUT,
  type OfflineRecoveryAdmissionTuple,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import { ModuleRef } from '@nestjs/core';
import {
  OFFLINE_RECOVERY_OPERATION_KEY,
  OfflineRecoveryAdmissionGuard,
  ProfileAdmissionPolicy,
  deriveOfflineRecoveryProfileKeys,
  offlineRecoveryBoundaryForActor,
  pageOfflineRecoveryAdmissions,
  type OfflineRecoveryPrisma,
} from './offline-recovery.helper';

const NOW = new Date('2026-11-10T08:00:00.000Z');
const TENANT = 'tenant-ke';
const ORG = 'org-leaf-1';
const ACTOR = 'user-1';

const COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic fixture',
};
const TUPLE: OfflineRecoveryAdmissionTuple = {
  profileId: 'FIXTURE_KE_V1',
  countryCode: 'KE',
  institutionType: 'primary_day',
  operation: 'offline.preload',
  evidenceCohortId: COHORT.cohortId,
  effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
  effectiveTo: null,
  profileGeneration: 2,
};
const ACTIVE: OfflineRecoveryPolicyInput = {
  version: 1,
  profileId: 'FIXTURE_KE_V1',
  activating: true,
  profileGeneration: 2,
  tuples: [TUPLE],
  cohorts: [COHORT],
};

function prismaDouble(
  overrides: {
    country?: string | null;
    roles?: { role: string; organization_id: string | null }[];
    schools?: { organization_id: string; type: string | null }[];
  } = {},
) {
  return {
    tenants: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          overrides.country === null
            ? null
            : { country_code: overrides.country ?? 'KE' },
        ),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          overrides.roles ?? [{ role: 'teacher', organization_id: ORG }],
        ),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          overrides.schools ?? [{ organization_id: ORG, type: 'primary_day' }],
        ),
      findFirst: jest.fn().mockResolvedValue({ type: 'primary_day' }),
    },
  };
}
const asPrisma = (p: ReturnType<typeof prismaDouble>) =>
  p as unknown as OfflineRecoveryPrisma;

/** Test seam: a guard whose policy input is a fixture instead of V1. */
class FixtureGuard extends OfflineRecoveryAdmissionGuard {
  constructor(
    prisma: unknown,
    private readonly fixture: OfflineRecoveryPolicyInput,
  ) {
    super(new Reflector(), { get: () => prisma } as unknown as ModuleRef);
  }
  protected policyInput(): OfflineRecoveryPolicyInput {
    return this.fixture;
  }
}
const guardFor = (
  prisma: unknown,
  input: OfflineRecoveryPolicyInput = OFFLINE_RECOVERY_POLICY_INPUT,
) => new FixtureGuard(prisma, input);

function contextFor(
  operation: unknown,
  req: Record<string, unknown>,
): ExecutionContext {
  const handler = () => undefined;
  Reflect.defineMetadata(OFFLINE_RECOVERY_OPERATION_KEY, operation, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

async function codeOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    return error instanceof DomainException ? error.getResponse() : error;
  }
}

const UNAVAILABLE_BODY = {
  code: 'RELEASE.OPERATION.DISABLED',
  message: 'This operation is not available.',
  details: null,
};

describe('FR-005 the governing profile is derived on the server', () => {
  it('derives country from the tenant and institution type from the leaf school, with tenant and school predicates', async () => {
    const prisma = prismaDouble();
    await expect(
      deriveOfflineRecoveryProfileKeys(asPrisma(prisma), TENANT, ACTOR, 'P1'),
    ).resolves.toEqual([
      { countryCode: 'KE', institutionType: 'primary_day', profileId: 'P1' },
    ]);
    expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
      where: { id: TENANT },
      select: { country_code: true },
    });
    expect(prisma.schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: { in: [ORG] } },
        take: 101,
      }),
    );
  });

  it('client-supplied country header and locale cannot select the profile', async () => {
    const spoof = {
      headers: { 'x-country': 'KE', 'accept-language': 'sw-KE' },
      query: { country: 'KE', profile_id: 'FIXTURE_KE_V1' },
      body: { country_code: 'KE', institution_type: 'primary_day' },
    };
    const baseReq = { user: { sub: ACTOR, tenant_id: TENANT } };
    // A Ugandan tenant spoofing Kenyan values answers exactly as without them.
    const plain = await codeOf(
      guardFor(prismaDouble({ country: 'UG' }), ACTIVE).canActivate(
        contextFor('offline.preload', baseReq),
      ),
    );
    const spoofed = await codeOf(
      guardFor(prismaDouble({ country: 'UG' }), ACTIVE).canActivate(
        contextFor('offline.preload', { ...baseReq, ...spoof }),
      ),
    );
    expect(plain).toEqual(UNAVAILABLE_BODY);
    expect(spoofed).toEqual(plain);
    // A Kenyan tenant spoofing another country is still admitted.
    const kenyaSpoofed = await codeOf(
      guardFor(prismaDouble(), ACTIVE).canActivate(
        contextFor('offline.preload', {
          ...baseReq,
          headers: { 'x-country': 'UG', 'accept-language': 'en-UG' },
        }),
      ),
    );
    expect(kenyaSpoofed).toBe('resolved');
  });

  it('denies (null) on anything unresolved', async () => {
    const run = (p: ReturnType<typeof prismaDouble>, tenant = TENANT) =>
      deriveOfflineRecoveryProfileKeys(asPrisma(p), tenant, ACTOR, 'P1');
    await expect(run(prismaDouble(), '')).resolves.toBeNull();
    await expect(run(prismaDouble({ country: null }))).resolves.toBeNull();
    await expect(run(prismaDouble({ roles: [] }))).resolves.toBeNull();
    await expect(run(prismaDouble({ schools: [] }))).resolves.toBeNull();
    await expect(
      run(prismaDouble({ schools: [{ organization_id: ORG, type: ' ' }] })),
    ).resolves.toBeNull();
    await expect(
      run(
        prismaDouble({
          roles: [
            { role: 'teacher', organization_id: ORG },
            { role: 'teacher', organization_id: 'org-without-leaf' },
          ],
        }),
      ),
    ).resolves.toBeNull();
    const many = Array.from({ length: 101 }, (_, i) => ({
      organization_id: `org-${i}`,
      type: 'primary_day',
    }));
    await expect(
      run(
        prismaDouble({
          roles: [{ role: 'admin', organization_id: null }],
          schools: many,
        }),
      ),
    ).resolves.toBeNull();
  });

  it('a tenant-wide actor is bound by every leaf school of the tenant', async () => {
    const prisma = prismaDouble({
      roles: [{ role: 'admin', organization_id: null }],
      schools: [
        { organization_id: 'a', type: 'primary_day' },
        { organization_id: 'b', type: 'university' },
      ],
    });
    await expect(
      new ProfileAdmissionPolicy(
        asPrisma(prisma),
        ACTIVE,
        () => NOW,
      ).assertForActor(TENANT, ACTOR, 'offline.preload'),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('FR-003 every offline-recovery route fails closed with the typed outcome', () => {
  it('denies every operation under FIRST_SCHOOL_PORTAL_V1 without any read', async () => {
    expect(OFFLINE_RECOVERY_POLICY_INPUT.profileId).toBe(
      FIRST_SCHOOL_PORTAL_V1,
    );
    for (const operation of OFFLINE_RECOVERY_OPERATIONS) {
      const prisma = prismaDouble();
      const guard = guardFor(prisma);
      await expect(
        codeOf(
          guard.canActivate(
            contextFor(operation, { user: { sub: ACTOR, tenant_id: TENANT } }),
          ),
        ),
      ).resolves.toEqual(UNAVAILABLE_BODY);
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    }
  });

  it('answers 404 with a body identical for unknown and unadmitted operations', async () => {
    const guard = guardFor(prismaDouble());
    const req = { user: { sub: ACTOR, tenant_id: TENANT } };
    let unknownError: unknown;
    try {
      await guard.canActivate(contextFor('OP-X', req));
    } catch (error) {
      unknownError = error;
    }
    let unadmittedError: unknown;
    try {
      await guard.canActivate(contextFor('sync.replay', req));
    } catch (error) {
      unadmittedError = error;
    }
    expect(unknownError).toBeInstanceOf(DomainException);
    expect((unknownError as DomainException).getStatus()).toBe(404);
    expect((unadmittedError as DomainException).getStatus()).toBe(404);
    expect((unknownError as DomainException).getResponse()).toEqual(
      (unadmittedError as DomainException).getResponse(),
    );
  });

  it('admits only the exact evidenced tuple and refuses a stale generation', async () => {
    const policy = new ProfileAdmissionPolicy(
      asPrisma(prismaDouble()),
      ACTIVE,
      () => NOW,
    );
    await expect(
      policy.assertForActor(TENANT, ACTOR, 'offline.preload'),
    ).resolves.toBeUndefined();
    await expect(
      policy.assertForActor(TENANT, ACTOR, 'sync.replay'),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      new ProfileAdmissionPolicy(
        asPrisma(prismaDouble({ country: 'UG' })),
        ACTIVE,
        () => NOW,
      ).assertForActor(TENANT, ACTOR, 'offline.preload'),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      policy.assert(TENANT, ORG, 'offline.preload'),
    ).resolves.toBeUndefined();
  });

  it('the same tuples under a non-activating input admit nothing', async () => {
    await expect(
      new ProfileAdmissionPolicy(
        asPrisma(prismaDouble()),
        { ...ACTIVE, activating: false },
        () => NOW,
      ).assertForActor(TENANT, ACTOR, 'offline.preload'),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('FR-006 boundary statement and operator read', () => {
  it("states 'none' for FIRST_SCHOOL_PORTAL_V1 without reading tenant data", async () => {
    const prisma = prismaDouble();
    await expect(
      offlineRecoveryBoundaryForActor(asPrisma(prisma), TENANT, ACTOR),
    ).resolves.toEqual({
      profile_id: FIRST_SCHOOL_PORTAL_V1,
      profile_generation: OFFLINE_RECOVERY_POLICY_INPUT.profileGeneration,
      offline_capable_portion: 'none',
      recovery_point: 'none',
      attention_states_owner: 'BPB-API-SYNC',
      evidence_cohort_ids: [],
    });
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('names the admitted portion and cohort for an evidenced profile only', async () => {
    await expect(
      offlineRecoveryBoundaryForActor(
        asPrisma(prismaDouble()),
        TENANT,
        ACTOR,
        ACTIVE,
        NOW,
      ),
    ).resolves.toMatchObject({
      offline_capable_portion: ['offline.preload'],
      evidence_cohort_ids: [COHORT.cohortId],
    });
    await expect(
      offlineRecoveryBoundaryForActor(
        asPrisma(prismaDouble({ country: 'UG' })),
        TENANT,
        ACTOR,
        ACTIVE,
        NOW,
      ),
    ).resolves.toMatchObject({ offline_capable_portion: 'none' });
  });

  it('pages admitted tuples at most 100 per page and marks superseded cohorts stale', () => {
    expect(
      pageOfflineRecoveryAdmissions(
        OFFLINE_RECOVERY_POLICY_INPUT,
        500,
        undefined,
        NOW,
      ),
    ).toEqual({ data: [], next_cursor: null });
    const page = pageOfflineRecoveryAdmissions(
      { ...ACTIVE, cohorts: [{ ...COHORT, supersededAt: NOW }] },
      1,
      undefined,
      NOW,
    );
    expect(page.next_cursor).toBeNull();
    expect(page.data).toEqual([
      expect.objectContaining({
        catalogue_operation_id: 'offline.preload',
        evidence_cohort_id: COHORT.cohortId,
        stale: true,
      }),
    ]);
  });
});
