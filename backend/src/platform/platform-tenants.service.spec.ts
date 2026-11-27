import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PlatformTenantsService } from './platform-tenants.service';
import { PrismaService } from '../prisma/prisma.service';
import { SlugClaimService } from './tenant-lifecycle/slug-claim.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';

const ACTOR = 'actor-1';

/**
 * Feature 36 (FR-006, FR-020, FR-022, FR-024): tenant create reserves and
 * confirms a slug claim in the create transaction (no find-then-suffix), the
 * status/decommission/subscription-upsert bypasses are retired in favour of the
 * catalogued lifecycle operations (legacy-bypass-retired.US-36.2.spec.ts).
 */
describe('PlatformTenantsService create/update', () => {
  let service: PlatformTenantsService;
  let slugClaims: { reserveInTx: jest.Mock; transitionInTx: jest.Mock };
  let prisma: {
    tenants: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
      update: jest.Mock;
    };
    tenant_subscription: {
      findUnique: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        delete: jest.fn(),
      },
      tenant_subscription: {
        findUnique: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(prisma),
    );
    slugClaims = {
      reserveInTx: jest
        .fn()
        .mockResolvedValue({ id: 'claim-1', state: 'reserved' }),
      transitionInTx: jest
        .fn()
        .mockResolvedValue({ id: 'claim-1', state: 'confirmed' }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTenantsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SlugClaimService, useValue: slugClaims },
      ],
    }).compile();
    service = module.get(PlatformTenantsService);
  });

  it('derives a slug from the name and creates with sane defaults', async () => {
    prisma.tenants.create.mockImplementation(({ data }) => ({
      id: 't-1',
      ...data,
    }));

    const res = await service.createTenant(
      { name: 'Bright Academy!!', country_code: 'ke' },
      ACTOR,
    );

    const arg = prisma.tenants.create.mock.calls[0][0].data;
    expect(arg.slug).toBe('bright-academy');
    expect(arg.country_code).toBe('KE');
    expect(arg.currency).toBe('KES');
    expect(arg.type).toBe('k12');
    expect(arg.domain).toBeNull();
    expect(res.id).toBe('t-1');
    // FR-024: the exact slug is reserved and confirmed in the same transaction.
    expect(slugClaims.reserveInTx).toHaveBeenCalledWith(
      prisma,
      't-1',
      ACTOR,
      expect.objectContaining({ slug: 'bright-academy' }),
      expect.any(Date),
    );
    expect(slugClaims.transitionInTx).toHaveBeenCalledWith(
      prisma,
      'confirm',
      't-1',
      'claim-1',
      ACTOR,
      expect.objectContaining({ intent_id: expect.any(String) }),
      expect.any(Date),
    );
  });

  it('answers a taken slug with the uniform 409 slug conflict and never suffixes it', async () => {
    prisma.tenants.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    const error = await service
      .createTenant({ name: 'Acme', country_code: 'KE' }, ACTOR)
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).getStatus()).toBe(409);
    expect((error as DomainException).code).toBe(ErrorCode.SLUG_CONFLICT);
    expect(prisma.tenants.create).toHaveBeenCalledTimes(1);
    expect(prisma.tenants.create.mock.calls[0][0].data.slug).toBe('acme');
  });

  it('refuses a slug that cannot be a DNS label before any write', async () => {
    await expect(
      service.createTenant({ name: '!!', country_code: 'KE' }, ACTOR),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.tenants.create).not.toHaveBeenCalled();
  });

  it.each([['active'], ['suspended']])(
    'FR-022: refuses a direct status write (%s) and writes nothing',
    async (status) => {
      await expect(
        service.updateTenant('t-1', { status } as unknown as { name?: string }),
      ).rejects.toMatchObject({
        code: ErrorCode.PLATFORM_LEGACY_OPERATION_RETIRED,
      });
      expect(prisma.tenants.update).not.toHaveBeenCalled();
    },
  );

  it('does not touch is_active when the caller is not changing status', async () => {
    prisma.tenants.update.mockResolvedValue({ id: 't-1' });

    await service.updateTenant('t-1', { name: 'Renamed' });

    const data = prisma.tenants.update.mock.calls.at(-1)![0].data;
    expect(data).toEqual({ name: 'Renamed' });
    expect(data).not.toHaveProperty('is_active');
  });

  it('FR-020: exposes no hard-delete or decommission write (retain-and-restrict)', () => {
    const surface = service as unknown as Record<string, unknown>;
    expect(surface.deleteTenant).toBeUndefined();
    expect(prisma.tenants.delete).not.toHaveBeenCalled();
  });

  it('FR-006: exposes no direct subscription upsert that could activate a plan', () => {
    const surface = service as unknown as Record<string, unknown>;
    expect(surface.upsertTenantSubscription).toBeUndefined();
  });

  it('cursor-paginates tenants and signals a multi-page first result', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      id: `t-${index + 1}`,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    }));
    prisma.tenants.findMany.mockResolvedValue(rows);
    prisma.tenants.count.mockResolvedValue(250);

    const result = await service.getTenants(100);

    expect(result.data).toHaveLength(100);
    expect(result.data.at(-1)?.id).toBe('t-100');
    expect(result.meta).toMatchObject({
      total: 250,
      limit: 100,
      hasMore: true,
    });
    expect(result.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101, where: {} }),
    );
  });

  it('honours an explicit limit, search, and cursor on an empty page', async () => {
    prisma.tenants.count.mockResolvedValue(40);
    const after = encodeCreatedAtCursor({
      id: 't-37',
      created_at: new Date('2026-01-02T00:00:00.000Z'),
    });

    const result = await service.getTenants(37, 'academy', after);

    expect(result.data).toEqual([]);
    expect(result.meta).toEqual({
      total: 40,
      limit: 37,
      hasMore: false,
      nextCursor: null,
    });
    expect(prisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 38,
        where: { name: { contains: 'academy', mode: 'insensitive' } },
        cursor: { id: 't-37' },
        skip: 1,
      }),
    );
  });

  it('preserves a single-page tenant result', async () => {
    prisma.tenants.findMany.mockResolvedValue([{ id: 'only' }]);
    prisma.tenants.count.mockResolvedValue(1);
    await expect(service.getTenants()).resolves.toEqual({
      data: [{ id: 'only' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
  });
});
