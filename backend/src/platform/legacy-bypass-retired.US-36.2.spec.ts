/**
 * Feature 36 US-36.2 (FR-006, FR-007, FR-011, FR-012) with FR-021, FR-022 and
 * FR-024: the legacy platform writes that bypassed the catalogued lifecycle
 * operations are retired.
 *  (a) POST /platform/tenants/:tenantId/subscription set any status (default
 *      'active') and a hard-coded 30-day period/trial with no approved offer or
 *      evidence. It now refuses before reading a body and names the activation
 *      and trial operations.
 *  (b) PATCH /platform/tenants/:id no longer accepts domain, status or a plan
 *      tier (DTO + service guard).
 *  (c) Tenant create reserves and confirms a slug claim; there is no
 *      find-then-suffix loop.
 * Written per owner order 2026-11-10; not run until the platform is coded.
 */
import { HttpStatus } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { PlatformSubscriptionsController } from './platform-subscriptions.controller';
import { PlatformTenantsService } from './platform-tenants.service';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { LEGACY_REPLACEMENTS } from './platform-legacy-bypass.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const T0 = new Date('2026-11-12T08:00:00Z');

function caught(fn: () => unknown): DomainException {
  try {
    fn();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a DomainException');
}

async function rejection(promise: Promise<unknown>): Promise<DomainException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a DomainException');
}

function tenantsHarness() {
  const tenants = {
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: TENANT,
      ...data,
    })),
    update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: TENANT,
      ...data,
    })),
    findUnique: jest.fn(),
  };
  const tenantSubscription = {
    create: jest.fn(),
    update: jest.fn(),
    upsert: jest.fn(),
    findUnique: jest.fn(),
  };
  const tx = { tenants };
  const prisma = {
    tenants,
    tenant_subscription: tenantSubscription,
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const slugClaims = {
    reserveInTx: jest.fn(async () => ({ id: 'claim-1', state: 'reserved' })),
    transitionInTx: jest.fn(async () => ({
      id: 'claim-1',
      state: 'confirmed',
    })),
  };
  const service = new PlatformTenantsService(
    prisma as never,
    slugClaims as never,
  );
  return { tenants, tenantSubscription, prisma, slugClaims, service };
}

describe('US-36.2 (a) the legacy subscription upsert cannot activate, trial or extend anything', () => {
  it('refuses with a typed 410 naming the activation and trial operations, without calling any service', () => {
    const platformService = {
      upsertTenantSubscription: jest.fn(),
      getTenantSubscription: jest.fn(),
    };
    const controller = new PlatformSubscriptionsController(
      platformService as never,
    );
    const error = caught(() => controller.upsertTenantSubscription(TENANT));
    expect(error.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
    expect(error.getStatus()).toBe(HttpStatus.GONE);
    expect(ERROR_STATUS_MAP[ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED]).toBe(
      410,
    );
    expect(error.details).toEqual(
      expect.objectContaining({
        replacements: [
          LEGACY_REPLACEMENTS.subscription,
          LEGACY_REPLACEMENTS.trial,
        ],
      }),
    );
    expect(platformService.upsertTenantSubscription).not.toHaveBeenCalled();
  });

  it('the hard-coded 30-day upsert no longer exists on the tenants service', () => {
    const { service, tenantSubscription } = tenantsHarness();
    expect(
      (service as unknown as Record<string, unknown>).upsertTenantSubscription,
    ).toBeUndefined();
    expect(tenantSubscription.create).not.toHaveBeenCalled();
    expect(tenantSubscription.update).not.toHaveBeenCalled();
  });

  it('tenant create refuses a client-chosen tier (plan text grants nothing, FR-006/FR-012)', async () => {
    const { prisma, service } = tenantsHarness();
    const denied = await rejection(
      service.createTenant(
        { name: 'Green Hill', country_code: 'ke', tier: 'premium' },
        ACTOR,
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('US-36.2 (b) PATCH tenant cannot bind a domain, change status or set a plan tier', () => {
  it.each(['domain', 'status', 'subscription_tier'])(
    'the DTO rejects `%s`',
    async (field) => {
      const dto = plainToInstance(UpdateTenantDto, {
        name: 'Green Hill',
        [field]: 'active',
      });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.map((e) => e.property)).toContain(field);
    },
  );

  it.each([
    [{ domain: 'school.example.org' }, [LEGACY_REPLACEMENTS.domain]],
    [
      { status: 'active' },
      [LEGACY_REPLACEMENTS.restrict, LEGACY_REPLACEMENTS.lift],
    ],
    [
      { status: 'suspended' },
      [LEGACY_REPLACEMENTS.restrict, LEGACY_REPLACEMENTS.lift],
    ],
    [
      { is_active: true },
      [LEGACY_REPLACEMENTS.restrict, LEGACY_REPLACEMENTS.lift],
    ],
    [{ slug: 'new-slug' }, [LEGACY_REPLACEMENTS.slug]],
    [
      { subscription_tier: 'enterprise' },
      [LEGACY_REPLACEMENTS.subscription, LEGACY_REPLACEMENTS.trial],
    ],
  ])(
    'the service refuses %j behind the DTO and writes nothing',
    async (body, replacements) => {
      const { tenants, service } = tenantsHarness();
      const denied = await rejection(
        service.updateTenant(TENANT, body as never),
      );
      expect(denied.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
      expect(denied.details).toEqual(expect.objectContaining({ replacements }));
      expect(tenants.update).not.toHaveBeenCalled();
    },
  );

  it('name and country still update, and nothing else reaches Prisma', async () => {
    const { tenants, service } = tenantsHarness();
    await service.updateTenant(TENANT, {
      name: 'Green Hill',
      country_code: 'UG',
    });
    expect(tenants.update).toHaveBeenCalledWith({
      where: { id: TENANT },
      data: { name: 'Green Hill', country_code: 'UG' },
    });
  });
});

describe('US-36.2 (c) tenant create uses the slug claim, not find-then-suffix', () => {
  it('reserves and confirms the exact slug inside the create transaction', async () => {
    const { tenants, slugClaims, service } = tenantsHarness();
    const tenant = await service.createTenant(
      { name: 'Green Hill', country_code: 'ke' },
      ACTOR,
      T0,
    );
    expect(tenant).toEqual(
      expect.objectContaining({
        slug: 'green-hill',
        domain: null,
        is_active: true,
      }),
    );
    expect(tenants.findUnique).not.toHaveBeenCalled();
    expect(slugClaims.reserveInTx).toHaveBeenCalledWith(
      expect.anything(),
      TENANT,
      ACTOR,
      expect.objectContaining({ slug: 'green-hill' }),
      T0,
    );
    expect(slugClaims.transitionInTx).toHaveBeenCalledWith(
      expect.anything(),
      'confirm',
      TENANT,
      'claim-1',
      ACTOR,
      expect.objectContaining({ intent_id: expect.any(String) }),
      T0,
    );
  });

  it('a unique violation on the tenant slug is the uniform slug conflict, with no suffix retry', async () => {
    const { tenants, prisma, service } = tenantsHarness();
    const { Prisma } = jest.requireActual('@prisma/client');
    tenants.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const denied = await rejection(
      service.createTenant(
        { name: 'Green Hill', country_code: 'ke' },
        ACTOR,
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.SLUG_CONFLICT);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tenants.create).toHaveBeenCalledTimes(1);
  });

  it('an inactive tenant at create is a restriction, not a flag (FR-022)', async () => {
    const { prisma, service } = tenantsHarness();
    const denied = await rejection(
      service.createTenant(
        { name: 'Green Hill', country_code: 'ke', active: false },
        ACTOR,
        T0,
      ),
    );
    expect(denied.code).toBe(ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
