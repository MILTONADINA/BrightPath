import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../common/decorators/release-authority-probe.decorator';
import {
  RELEASE_OPERATION_KEY,
  ReleaseOperation,
} from '../common/decorators/release-operation.decorator';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationAdmissionGuard } from '../common/guards/release-operation-admission.guard';
import { resolveAuthenticatedTenantId } from '../common/guards/subscription-tenant-resolver';
import {
  admitReleaseOperation,
  type ActiveReleaseManifest,
  type ReleaseTrustAdmissionInputs,
} from '../common/release-trust-admission.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  findActiveCohortKey,
  findActiveManifest,
} from './release-control-read.helper';
import {
  RELEASE_OPERATION_CATALOGUE,
  ReleaseOperationAdmissionService,
} from './release-operation-admission.service';

jest.mock('../common/guards/subscription-tenant-resolver', () => ({
  resolveAuthenticatedTenantId: jest.fn(),
}));
jest.mock('./release-control-read.helper', () => ({
  findActiveCohortKey: jest.fn(),
  findActiveManifest: jest.fn(),
}));

/**
 * Feature 08 FR-006 (BP-RELEASE-AC-001, INV-AUTHZ-028): per-operation release
 * admission. In a release-restricted runtime a route passes only when it is a
 * marked probe, or carries a catalogue id that the ACTIVE signed manifest, the
 * catalogue and the profile all enable for the verified tenant. Every other
 * outcome answers the single registered 503 RELEASE_AUTHORITY_UNAVAILABLE.
 */
describe('FR-006 per-operation release admission guard', () => {
  const originalEnvironment = { ...process.env };
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OPERATION = 'attendance.mark';
  const NOW = new Date();
  const HOUR = 60 * 60 * 1000;

  const tenantResolver = resolveAuthenticatedTenantId as jest.Mock;
  const cohortKey = findActiveCohortKey as jest.Mock;
  const manifestRead = findActiveManifest as jest.Mock;

  let metadata: Record<string, unknown>;
  let reflector: Reflector;
  let decideForTenant: jest.Mock;
  let guard: ReleaseOperationAdmissionGuard;
  const prisma = {} as PrismaService;

  function activeManifest(
    overrides: Partial<ActiveReleaseManifest> = {},
  ): ActiveReleaseManifest {
    return {
      state: 'ACTIVE',
      enabled_operations: [OPERATION],
      not_before: new Date(NOW.getTime() - HOUR),
      not_after: new Date(NOW.getTime() + HOUR),
      ...overrides,
    };
  }

  function inputs(
    overrides: Partial<ReleaseTrustAdmissionInputs> = {},
  ): ReleaseTrustAdmissionInputs {
    return {
      activeManifest: activeManifest(),
      catalogueOperations: [OPERATION],
      profileEnabledOperations: [OPERATION],
      authorityAvailable: true,
      ...overrides,
    };
  }

  function useDecision(admissionInputs: ReleaseTrustAdmissionInputs): void {
    decideForTenant.mockImplementation((_tenant: string, operation: string) =>
      Promise.resolve(admitReleaseOperation(operation, admissionInputs, NOW)),
    );
  }

  function context(type = 'http'): ExecutionContext {
    return {
      getType: () => type,
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization: 'Bearer test' } }),
      }),
    } as unknown as ExecutionContext;
  }

  async function expectRefused(promise: Promise<boolean>): Promise<void> {
    await expect(promise).rejects.toBeInstanceOf(ServiceUnavailableException);
    await promise.catch((error: ServiceUnavailableException) => {
      expect(error.getStatus()).toBe(503);
      expect(error.getResponse()).toEqual(
        expect.objectContaining({ code: 'RELEASE_AUTHORITY_UNAVAILABLE' }),
      );
    });
  }

  beforeEach(() => {
    process.env = { ...originalEnvironment, NODE_ENV: 'production' };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    metadata = { [RELEASE_OPERATION_KEY]: OPERATION };
    reflector = {
      getAllAndOverride: jest.fn((key: string) => metadata[key]),
    } as unknown as Reflector;
    decideForTenant = jest.fn();
    useDecision(inputs());
    tenantResolver.mockReset().mockResolvedValue(TENANT);
    cohortKey.mockReset();
    manifestRead.mockReset();
    guard = new ReleaseOperationAdmissionGuard(
      reflector,
      { decideForTenant } as unknown as ReleaseOperationAdmissionService,
      prisma,
    );
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it('decorator stores the catalogue id under the release-operation key', () => {
    const target = { handler() {} };
    ReleaseOperation(OPERATION)(
      target,
      'handler',
      Object.getOwnPropertyDescriptor(target, 'handler')!,
    );
    expect(Reflect.getMetadata(RELEASE_OPERATION_KEY, target.handler)).toBe(
      OPERATION,
    );
  });

  it('admits a fully admitted operation (catalogue + manifest + profile)', async () => {
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(decideForTenant).toHaveBeenCalledWith(TENANT, OPERATION);
  });

  it('denies a route that carries no operation id, before any read', async () => {
    delete metadata[RELEASE_OPERATION_KEY];
    await expectRefused(guard.canActivate(context()));
    expect(tenantResolver).not.toHaveBeenCalled();
    expect(decideForTenant).not.toHaveBeenCalled();
  });

  it('denies a malformed operation id', async () => {
    metadata[RELEASE_OPERATION_KEY] = 'Attendance Mark; DROP';
    await expectRefused(guard.canActivate(context()));
    expect(decideForTenant).not.toHaveBeenCalled();
  });

  it('denies an operation that is catalogued but not profile-enabled', async () => {
    useDecision(inputs({ profileEnabledOperations: [] }));
    await expectRefused(guard.canActivate(context()));
  });

  it('denies an operation outside an empty catalogue', async () => {
    useDecision(inputs({ catalogueOperations: [] }));
    await expectRefused(guard.canActivate(context()));
  });

  it('denies when no manifest is active', async () => {
    useDecision(inputs({ activeManifest: null }));
    await expectRefused(guard.canActivate(context()));
  });

  it('denies a revoked manifest', async () => {
    useDecision(
      inputs({ activeManifest: activeManifest({ state: 'REVOKED' }) }),
    );
    await expectRefused(guard.canActivate(context()));
  });

  it('denies a manifest outside its signed window', async () => {
    useDecision(
      inputs({
        activeManifest: activeManifest({
          not_after: new Date(NOW.getTime() - 1),
        }),
      }),
    );
    await expectRefused(guard.canActivate(context()));
  });

  it('denies while the release authority is unavailable', async () => {
    useDecision(inputs({ authorityAvailable: false }));
    await expectRefused(guard.canActivate(context()));
  });

  it('denies when the admission service throws', async () => {
    decideForTenant.mockRejectedValue(new Error('store down for 10.0.0.1'));
    await expectRefused(guard.canActivate(context()));
  });

  it('denies when no verified tenant can be resolved', async () => {
    tenantResolver.mockResolvedValue(undefined);
    await expectRefused(guard.canActivate(context()));
    expect(decideForTenant).not.toHaveBeenCalled();
  });

  it('denies when the bearer cannot be verified', async () => {
    tenantResolver.mockRejectedValue(new Error('unverifiable'));
    await expectRefused(guard.canActivate(context()));
    expect(decideForTenant).not.toHaveBeenCalled();
  });

  it('denies a non-HTTP execution context', async () => {
    await expectRefused(guard.canActivate(context('rpc')));
  });

  it('admits a marked probe without any admission read', async () => {
    delete metadata[RELEASE_OPERATION_KEY];
    metadata[RELEASE_AUTHORITY_PROBE_KEY] = true;
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(tenantResolver).not.toHaveBeenCalled();
    expect(decideForTenant).not.toHaveBeenCalled();
  });

  it.each([
    ['production NODE_ENV', { NODE_ENV: 'production' }],
    ['Vercel runtime', { NODE_ENV: 'test', VERCEL: '1' }],
    ['Vercel environment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])('applies admission in a %s', async (_label, environment) => {
    Object.assign(process.env, environment);
    delete metadata[RELEASE_OPERATION_KEY];
    await expectRefused(guard.canActivate(context()));
  });

  it('leaves a development/test runtime untouched', async () => {
    process.env.NODE_ENV = 'test';
    delete metadata[RELEASE_OPERATION_KEY];
    useDecision(inputs({ authorityAvailable: false }));
    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(reflector.getAllAndOverride).not.toHaveBeenCalled();
    expect(decideForTenant).not.toHaveBeenCalled();
  });

  describe('with the real admission service (empty catalogue and profile)', () => {
    beforeEach(() => {
      guard = new ReleaseOperationAdmissionGuard(
        reflector,
        new ReleaseOperationAdmissionService(prisma),
        prisma,
      );
    });

    it('keeps the owner-pending catalogue empty', () => {
      expect(RELEASE_OPERATION_CATALOGUE.size).toBe(0);
    });

    it('denies even with an ACTIVE manifest enabling the operation', async () => {
      cohortKey.mockResolvedValue('cohort-a');
      manifestRead.mockResolvedValue(activeManifest());
      await expectRefused(guard.canActivate(context()));
    });

    it('denies when the tenant has no cohort', async () => {
      cohortKey.mockResolvedValue(null);
      await expectRefused(guard.canActivate(context()));
      expect(manifestRead).not.toHaveBeenCalled();
    });

    it('denies when the release tables are schema-pending', async () => {
      cohortKey.mockRejectedValue(
        Object.assign(new Error('relation does not exist'), {
          code: 'P2021',
        }),
      );
      await expectRefused(guard.canActivate(context()));
    });
  });

  describe('global ReleaseAdmissionGuard delegation', () => {
    // The guard's optional collaborators are (evidence reader, operation
    // admitter); this suite exercises the admitter with no evidence reader.
    const NO_EVIDENCE_READER = undefined;
    it('delegates a non-probe route to the per-operation admitter', async () => {
      const blanket = new ReleaseAdmissionGuard(
        reflector,
        NO_EVIDENCE_READER,
        guard,
      );
      await expect(blanket.canActivate(context())).resolves.toBe(true);
      expect(decideForTenant).toHaveBeenCalledWith(TENANT, OPERATION);
    });

    it('refuses through the admitter when the operation is not admitted', async () => {
      useDecision(inputs({ profileEnabledOperations: [] }));
      const blanket = new ReleaseAdmissionGuard(
        reflector,
        NO_EVIDENCE_READER,
        guard,
      );
      await expectRefused(
        Promise.resolve(blanket.canActivate(context())) as Promise<boolean>,
      );
    });

    it('keeps the blanket refusal when no admitter is provided', () => {
      const blanket = new ReleaseAdmissionGuard(reflector);
      expect(() => blanket.canActivate(context())).toThrow(
        ServiceUnavailableException,
      );
    });

    it('still admits a marked probe without delegating', () => {
      metadata[RELEASE_AUTHORITY_PROBE_KEY] = true;
      const blanket = new ReleaseAdmissionGuard(
        reflector,
        NO_EVIDENCE_READER,
        guard,
      );
      expect(blanket.canActivate(context())).toBe(true);
      expect(decideForTenant).not.toHaveBeenCalled();
    });

    it('leaves a development/test runtime untouched', () => {
      process.env.NODE_ENV = 'test';
      const blanket = new ReleaseAdmissionGuard(
        reflector,
        NO_EVIDENCE_READER,
        guard,
      );
      expect(blanket.canActivate(context())).toBe(true);
    });
  });
});
