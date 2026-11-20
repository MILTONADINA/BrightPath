import { ExecutionContext, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  RELEASE_OPERATION_KEY,
  ReleaseOperation,
} from '../common/decorators/release-operation.decorator';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationAdmissionGuard } from '../common/guards/release-operation-admission.guard';
import { resolveAuthenticatedTenantId } from '../common/guards/subscription-tenant-resolver';
import type { PrismaService } from '../prisma/prisma.service';
import {
  PROFILE_ENABLED_OPERATIONS,
  RELEASE_OPERATION_CATALOGUE,
  ReleaseOperationAdmissionService,
} from './release-operation-admission.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

jest.mock('../common/guards/subscription-tenant-resolver', () => ({
  resolveAuthenticatedTenantId: jest.fn(),
}));

/**
 * Feature 08 FR-006 (BP-RELEASE-AC-001, INV-AUTHZ-028): the real global guard,
 * per-operation guard, admission service and decision run; only the Prisma
 * delegates and the bearer-to-tenant resolver (IO boundaries) are doubled.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const OP = 'attendance.mark';
const HOUR = 3_600_000;

function marked(operation: string, disabled = false) {
  class Controller {
    handler() {}
  }
  const d = Object.getOwnPropertyDescriptor(Controller.prototype, 'handler')!;
  if (disabled)
    ReleaseOperationDisabled(operation)(Controller.prototype, 'handler', d);
  else ReleaseOperation(operation)(Controller.prototype, 'handler', d);
  return {
    getType: () => 'http',
    getHandler: () => Controller.prototype.handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as unknown as ExecutionContext;
}

describe('BP-RELEASE-AC-001 FR-006', () => {
  const env = { ...process.env };
  const catalogue = RELEASE_OPERATION_CATALOGUE as Set<string>;
  const profile = PROFILE_ENABLED_OPERATIONS as Set<string>;

  afterEach(() => {
    process.env = { ...env };
    catalogue.clear();
    profile.clear();
  });

  it('BP-RELEASE-AC-001 FR-006: an operation is reachable only when the signed manifest, the catalogue and the profile all enable it, and a disabled row has no success path', async () => {
    process.env = {
      ...env,
      NODE_ENV: 'production',
      BRIGHTPATH_RELEASE_ENVIRONMENT: 'staging',
    };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    (resolveAuthenticatedTenantId as jest.Mock).mockResolvedValue(TENANT);

    const prisma = cohortProfilesPrismaDouble();
    const now = Date.now();
    const manifest = (over: Record<string, unknown> = {}) => ({
      state: 'ACTIVE',
      enabled_operations: [OP],
      not_before: new Date(now - HOUR),
      not_after: new Date(now + HOUR),
      ...over,
    });
    const setup = (cohort: string | null, m: unknown) => {
      prisma.cohort_members.findFirst.mockResolvedValue(
        cohort ? { cohort_key: cohort } : null,
      );
      prisma.release_manifests.findFirst.mockResolvedValue(m);
    };

    const reflector = new Reflector();
    const perOperation = new ReleaseOperationAdmissionGuard(
      reflector,
      new ReleaseOperationAdmissionService(prisma as never),
      prisma as unknown as PrismaService,
    );
    const global = new ReleaseAdmissionGuard(
      reflector,
      undefined,
      perOperation,
    );
    const refused = async () => {
      const outcome = await Promise.resolve(
        global.canActivate(marked(OP)),
      ).then(
        () => 'admitted',
        (e: {
          getStatus?: () => number;
          getResponse?: () => { code?: string };
        }) => `${e.getStatus?.()}:${e.getResponse?.().code}`,
      );
      return outcome;
    };
    const REFUSED = '503:RELEASE_AUTHORITY_UNAVAILABLE';

    // an ACTIVE manifest alone enables nothing (catalogue and profile empty)
    setup('cohort-a', manifest());
    expect(await refused()).toBe(REFUSED);
    // catalogue without profile, and profile without catalogue
    catalogue.add(OP);
    expect(await refused()).toBe(REFUSED);
    catalogue.clear();
    profile.add(OP);
    expect(await refused()).toBe(REFUSED);

    // all three enable it: admitted, scope server-derived with predicates
    catalogue.add(OP);
    expect(await refused()).toBe('admitted');
    expect(
      prisma.cohort_members.findFirst.mock.calls.at(-1)?.[0].where,
    ).toEqual({
      tenant_id: TENANT,
      status: 'ACTIVE',
    });
    expect(
      prisma.release_manifests.findFirst.mock.calls.at(-1)?.[0].where,
    ).toEqual({
      cohort_key: 'cohort-a',
      environment: 'staging',
      state: 'ACTIVE',
    });

    // each missing leg or bad manifest state is refused again
    setup('cohort-a', manifest({ enabled_operations: ['other.op'] }));
    expect(await refused()).toBe(REFUSED);
    setup('cohort-a', null);
    expect(await refused()).toBe(REFUSED);
    setup('cohort-a', manifest({ state: 'REVOKED' }));
    expect(await refused()).toBe(REFUSED);
    setup('cohort-a', manifest({ not_after: new Date(now - 1) }));
    expect(await refused()).toBe(REFUSED);
    setup(null, manifest());
    expect(await refused()).toBe(REFUSED);
    setup('cohort-a', manifest());
    prisma.release_manifests.findFirst.mockRejectedValue(new Error('down'));
    expect(await refused()).toBe(REFUSED);
    prisma.release_manifests.findFirst.mockResolvedValue(manifest());
    expect(await refused()).toBe('admitted');
    profile.clear();
    expect(await refused()).toBe(REFUSED);
    profile.add(OP);

    // an unmarked route, or one with a malformed id, is refused before any read
    prisma.cohort_members.findFirst.mockClear();
    const unmarked = marked(OP);
    Reflect.deleteMetadata(RELEASE_OPERATION_KEY, unmarked.getHandler());
    await expect(
      Promise.resolve().then(() => global.canActivate(unmarked)),
    ).rejects.toMatchObject({ status: 503 });
    expect(prisma.cohort_members.findFirst).not.toHaveBeenCalled();

    // a disabled row answers 404 before any read, in production and in test
    for (const nodeEnv of ['production', 'test']) {
      process.env.NODE_ENV = nodeEnv;
      expect(() => global.canActivate(marked(OP, true))).toThrow(
        NotFoundException,
      );
    }
    expect(prisma.cohort_members.findFirst).not.toHaveBeenCalled();
  });
});
