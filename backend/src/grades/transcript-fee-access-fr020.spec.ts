import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UnprocessableEntityException } from '@nestjs/common';
import { TranscriptFeeAccessService } from './transcript-fee-access.service';
import { TranscriptFeeController } from './transcript-fee.controller';
import { RetrievalAccessQueryDto } from './dto/transcript-fee.dto';

/**
 * FR-020 / US-90.10 (BP-BLUEPRINT-0588-001). The fee is an exact-money obligation that
 * never denies a protected right, and totals refuse mixed currencies. Exercised through
 * the service (tenant-scoped Prisma reads) and the controller route.
 */

const TENANT = 'tenant-A';
const REQUEST = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const STUDENT = '7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';
const USER = 'u1';

const row = (over: Record<string, unknown>) => ({
  request_id: REQUEST,
  amount: '500.00',
  currency: 'KES',
  schedule_version: 1,
  ...over,
});

function setup(opts: {
  request?: { id: string } | null;
  obligation?: { id: string } | null;
  requests?: { id: string }[];
  rows?: Record<string, unknown>[];
}) {
  const prisma = {
    // ADR-006: the school predicate reads the caller's staff rows (tenant-wide here).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'registrar', organization_id: null }]),
    },
    transcript_requests: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.request === undefined ? { id: REQUEST } : opts.request,
        ),
      findMany: jest.fn().mockResolvedValue(opts.requests ?? []),
    },
    transcript_fee_obligations: {
      findFirst: jest.fn().mockResolvedValue(opts.obligation ?? null),
      findMany: jest.fn().mockResolvedValue(opts.rows ?? []),
    },
  };
  return {
    service: new TranscriptFeeAccessService(prisma as never),
    prisma,
  };
}

describe('FR-020 retrieval access: a fee never silently denies a protected right', () => {
  it('FR-020 grants a protected right even when a fee obligation is outstanding', async () => {
    const { service } = setup({ obligation: { id: 'f1' } });
    await expect(
      service.decideRetrievalAccess(REQUEST, TENANT, USER, true),
    ).resolves.toEqual({
      request_id: REQUEST,
      access: 'granted',
      fee_status: 'outstanding',
    });
  });

  it('FR-020 holds an unprotected retrieval while the fee is outstanding', async () => {
    const { service } = setup({ obligation: { id: 'f1' } });
    await expect(
      service.decideRetrievalAccess(REQUEST, TENANT, USER, false),
    ).resolves.toMatchObject({ access: 'held', fee_status: 'outstanding' });
  });

  it('FR-020 grants an unprotected retrieval when no fee obligation is recorded', async () => {
    const { service } = setup({ obligation: null });
    await expect(
      service.decideRetrievalAccess(REQUEST, TENANT, USER, false),
    ).resolves.toMatchObject({ access: 'granted', fee_status: 'settled' });
  });

  it('FR-020 reads the request and obligation only within the caller tenant', async () => {
    const { service, prisma } = setup({ obligation: null });
    await service.decideRetrievalAccess(REQUEST, TENANT, USER, true);
    expect(prisma.transcript_requests.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: REQUEST, tenant_id: TENANT },
      }),
    );
    expect(prisma.transcript_fee_obligations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, request_id: REQUEST },
      }),
    );
  });

  it('FR-020 refuses an access decision for a request outside the tenant', async () => {
    const { service } = setup({ request: null });
    await expect(
      service.decideRetrievalAccess(REQUEST, TENANT, USER, true),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('FR-020 student fee total sums only same-currency current obligations', () => {
  it('FR-020 totals each request at its current schedule_version in exact decimal', async () => {
    const { service } = setup({
      requests: [{ id: REQUEST }, { id: 'req-2' }],
      rows: [
        row({ schedule_version: 2, amount: '500.00' }),
        row({ schedule_version: 1, amount: '100.00' }),
        row({ request_id: 'req-2', amount: '250.50' }),
      ],
    });
    await expect(
      service.totalCurrentObligations(STUDENT, TENANT, USER),
    ).resolves.toEqual({ currency: 'KES', amount: '750.50', request_count: 2 });
  });

  it('FR-020 refuses a total that mixes currencies and sums nothing', async () => {
    const { service } = setup({
      requests: [{ id: REQUEST }, { id: 'req-2' }],
      rows: [row({}), row({ request_id: 'req-2', currency: 'USD' })],
    });
    await expect(
      service.totalCurrentObligations(STUDENT, TENANT, USER),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(
      service.totalCurrentObligations(STUDENT, TENANT, USER),
    ).rejects.toMatchObject({
      response: { code: 'MONEY.CURRENCY.MISMATCH' },
    });
  });

  it('FR-020 reports no currency when the student has no transcript requests', async () => {
    const { service } = setup({ requests: [] });
    await expect(
      service.totalCurrentObligations(STUDENT, TENANT, USER),
    ).resolves.toEqual({ currency: null, amount: null, request_count: 0 });
  });

  it('FR-020 refuses a total over the 100-request page cap', async () => {
    const requests = Array.from({ length: 101 }, (_, i) => ({
      id: `r-${i}`,
    }));
    const { service } = setup({ requests });
    await expect(
      service.totalCurrentObligations(STUDENT, TENANT, USER),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.FEE.TOTAL_TOO_LARGE' },
    });
  });
});

describe('FR-020 routes pass the authenticated tenant to the access service', () => {
  it('FR-020 retrieval-access route maps protected_right=true to a protected decision', async () => {
    const feeAccess = {
      decideRetrievalAccess: jest.fn().mockResolvedValue({ access: 'granted' }),
      totalCurrentObligations: jest.fn(),
    };
    const controller = new TranscriptFeeController(
      {} as never,
      feeAccess as never,
    );
    await controller.retrievalAccess(REQUEST, { protected_right: 'true' }, {
      user: { tenant_id: TENANT, sub: 'u1' },
    } as never);
    expect(feeAccess.decideRetrievalAccess).toHaveBeenCalledWith(
      REQUEST,
      TENANT,
      USER,
      true,
    );
  });

  it('FR-020 fee-total route passes the student and tenant to the service', async () => {
    const feeAccess = {
      decideRetrievalAccess: jest.fn(),
      totalCurrentObligations: jest.fn().mockResolvedValue({}),
    };
    const controller = new TranscriptFeeController(
      {} as never,
      feeAccess as never,
    );
    await controller.feeTotal(STUDENT, {
      user: { tenant_id: TENANT, sub: 'u1' },
    } as never);
    expect(feeAccess.totalCurrentObligations).toHaveBeenCalledWith(
      STUDENT,
      TENANT,
      USER,
    );
  });

  it('FR-020 rejects a non-boolean protected_right at the DTO', async () => {
    const errors = await validate(
      plainToInstance(RetrievalAccessQueryDto, { protected_right: 'yes' }),
    );
    expect(errors.map((error) => error.property)).toEqual(['protected_right']);
  });
});
