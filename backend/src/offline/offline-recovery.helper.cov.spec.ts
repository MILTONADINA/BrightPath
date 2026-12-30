import type { ExecutionContext } from '@nestjs/common';
import type { ModuleRef, Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import {
  OFFLINE_RECOVERY_POLICY_INPUT,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import {
  OFFLINE_RECOVERY_OPERATION_KEY,
  OfflineRecoveryAdmissionGuard,
  ProfileAdmissionPolicy,
  type OfflineRecoveryPrisma,
} from './offline-recovery.helper';

const COHORT = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic' as const,
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic fixture',
};
const ACTIVE: OfflineRecoveryPolicyInput = {
  version: 1,
  profileId: 'FIXTURE_KE_V1',
  activating: true,
  profileGeneration: 2,
  tuples: [
    {
      profileId: 'FIXTURE_KE_V1',
      countryCode: 'KE',
      institutionType: 'primary_day',
      operation: 'offline.preload',
      evidenceCohortId: COHORT.cohortId,
      effectiveFrom: new Date('2026-11-01T00:00:00.000Z'),
      effectiveTo: null,
      profileGeneration: 2,
    },
  ],
  cohorts: [COHORT],
};

function expectDisabled(promise: Promise<unknown>) {
  return expect(promise).rejects.toMatchObject({
    code: ErrorCode.RELEASE_OPERATION_DISABLED,
  });
}

describe('offline recovery admission remaining branches', () => {
  it('denies a single-school assert when the policy has no tuple for the operation', async () => {
    const prisma = { tenants: { findUnique: jest.fn() } };
    const policy = new ProfileAdmissionPolicy(
      prisma as unknown as OfflineRecoveryPrisma,
      OFFLINE_RECOVERY_POLICY_INPUT,
    );
    await expectDisabled(policy.assert('tenant-1', 'org-1', 'offline.preload'));
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('denies a single-school assert when the school type cannot be resolved', async () => {
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
      schools: { findFirst: jest.fn().mockResolvedValue({ type: '  ' }) },
    };
    const policy = new ProfileAdmissionPolicy(
      prisma as unknown as OfflineRecoveryPrisma,
      ACTIVE,
      () => new Date('2026-11-10T08:00:00.000Z'),
    );
    await expectDisabled(policy.assert('tenant-1', 'org-1', 'offline.preload'));
    expect(prisma.schools.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', organization_id: 'org-1' },
      select: { type: true },
    });
  });

  it('denies an actor assert when no tenant or actor identifies the caller', async () => {
    const prisma = {
      tenants: { findUnique: jest.fn() },
      user_roles: { findMany: jest.fn() },
      schools: { findMany: jest.fn() },
    };
    const policy = new ProfileAdmissionPolicy(
      prisma as unknown as OfflineRecoveryPrisma,
      ACTIVE,
    );
    await expectDisabled(policy.assertForActor(null, null, 'offline.preload'));
    expect(prisma.schools.findMany).not.toHaveBeenCalled();
  });

  it('fails closed when the guard cannot resolve Prisma', async () => {
    class ActiveGuard extends OfflineRecoveryAdmissionGuard {
      protected policyInput(): OfflineRecoveryPolicyInput {
        return ACTIVE;
      }
    }
    const reflector = { get: jest.fn().mockReturnValue('offline.preload') };
    const moduleRef = {
      get: jest.fn(() => {
        throw new Error('no provider');
      }),
    };
    const guard = new ActiveGuard(
      reflector as unknown as Reflector,
      moduleRef as unknown as ModuleRef,
    );
    const context = {
      getHandler: () => 'handler',
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: 'user-1', tenant_id: 'tenant-1' } }),
      }),
    } as unknown as ExecutionContext;
    await expectDisabled(guard.canActivate(context));
    expect(reflector.get).toHaveBeenCalledWith(
      OFFLINE_RECOVERY_OPERATION_KEY,
      'handler',
    );
    expect(moduleRef.get).toHaveBeenCalled();
  });
});
