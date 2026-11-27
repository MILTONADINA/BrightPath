import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TranscriptFeeService } from './transcript-fee.service';
import { TranscriptFeeController } from './transcript-fee.controller';
import { RecordTranscriptFeeDto } from './dto/transcript-fee.dto';

/**
 * FR-020 / US-90.10 (BP-BLUEPRINT-0588-001). A transcript fee is an exact-money
 * obligation, never a Boolean; supersession needs a higher schedule_version and keeps
 * the superseded row. Exercised through the service and the controller route.
 */

const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const REQUEST = '3b9e5d1a-2c4f-4a7b-9d8e-1f2a3b4c5d6e';
const TENANT = 'tenant-A';
const USER = 'registrar-1';

const dto = (over: Partial<RecordTranscriptFeeDto> = {}) =>
  ({
    intent_id: INTENT,
    amount: '500.00',
    currency: 'KES',
    minor_unit_exponent: 2,
    schedule_version: 1,
    ...over,
  }) as RecordTranscriptFeeDto;

function setup(
  opts: {
    request?: { id: string } | null;
    current?: Record<string, unknown> | null;
    replay?: Record<string, unknown> | null;
    createError?: unknown;
  } = {},
) {
  const created = (data: Record<string, unknown>) => ({ id: 'f1', ...data });
  const tx = {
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
    },
    transcript_fee_obligations: {
      findFirst: jest.fn().mockResolvedValue(opts.current ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          opts.createError
            ? Promise.reject(opts.createError)
            : Promise.resolve(created(data)),
        ),
    },
  };
  const prisma = {
    // ADR-006: the read routes scope the request by the caller's staff rows too.
    user_roles: tx.user_roles,
    transcript_requests: tx.transcript_requests,
    transcript_fee_obligations: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id) return Promise.resolve(opts.replay ?? null);
        return Promise.resolve(opts.current ?? null);
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new TranscriptFeeService(prisma as never, audit as never);
  return { service, prisma, tx, audit };
}

describe('FR-020 transcript fee is an exact-money obligation', () => {
  it('FR-020 records an exact-money obligation with audit in the same transaction', async () => {
    const { service, tx, audit } = setup();
    const row = await service.recordObligation(REQUEST, TENANT, USER, dto());
    expect(row).toMatchObject({
      amount: '500.00',
      currency: 'KES',
      minor_unit_exponent: 2,
      schedule_version: 1,
    });
    expect(
      tx.transcript_fee_obligations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      request_id: REQUEST,
      amount: '500.00',
      recorded_by: USER,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'TranscriptFeeObligation',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-020 never persists a Boolean fee_paid and refuses a numeric amount', async () => {
    const { service, tx } = setup();
    const booleanShape = { ...dto(), fee_paid: true } as never;
    await expect(
      service.recordObligation(REQUEST, TENANT, USER, booleanShape),
    ).resolves.toBeDefined();
    expect(
      tx.transcript_fee_obligations.create.mock.calls[0][0].data,
    ).not.toHaveProperty('fee_paid');
    const numeric = dto({ amount: 500 as never });
    await expect(
      service.recordObligation(REQUEST, TENANT, USER, numeric),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('FR-020 refuses an amount with more decimal places than the currency minor unit', async () => {
    const { service, tx } = setup();
    const error = await service
      .recordObligation(REQUEST, TENANT, USER, dto({ amount: '500.001' }))
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'MONEY.AMOUNT.INVALID',
      },
    );
    expect(tx.transcript_fee_obligations.create).not.toHaveBeenCalled();
  });

  it('FR-020 refuses a request outside the caller tenant with no obligation written', async () => {
    const { service, tx, audit } = setup({ request: null });
    await expect(
      service.recordObligation(REQUEST, 'tenant-other', USER, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.transcript_fee_obligations.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-020 supersedes only with a strictly higher schedule_version and records the superseded row', async () => {
    const prior = { id: 'f0', schedule_version: 1, amount: '500.00' };
    const { service, tx } = setup({ current: prior });
    await expect(
      service.recordObligation(
        REQUEST,
        TENANT,
        USER,
        dto({ schedule_version: 1 }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.transcript_fee_obligations.create).not.toHaveBeenCalled();
    await service.recordObligation(
      REQUEST,
      TENANT,
      USER,
      dto({ schedule_version: 2, amount: '650.00' }),
    );
    expect(
      tx.transcript_fee_obligations.create.mock.calls[0][0].data,
    ).toMatchObject({
      schedule_version: 2,
      amount: '650.00',
    });
  });

  it('FR-020 replays the same intent without a second obligation', async () => {
    const original = {
      request_id: REQUEST,
      amount: '500.00',
      currency: 'KES',
      schedule_version: 1,
      id: 'f1',
    };
    const { service, tx, audit } = setup({ replay: original });
    await expect(
      service.recordObligation(REQUEST, TENANT, USER, dto()),
    ).resolves.toBe(original);
    expect(tx.transcript_fee_obligations.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-020 refuses reuse of an intent_id for a different amount', async () => {
    const original = {
      request_id: REQUEST,
      amount: '500.00',
      currency: 'KES',
      schedule_version: 1,
      id: 'f1',
    };
    const { service } = setup({ replay: original });
    await expect(
      service.recordObligation(
        REQUEST,
        TENANT,
        USER,
        dto({ amount: '999.00' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-020 maps a concurrent duplicate schedule_version (P2002) to a conflict', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service } = setup({ createError: p2002 });
    await expect(
      service.recordObligation(REQUEST, TENANT, USER, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-020 route: POST records and GET reads the current obligation for the authenticated tenant', async () => {
    const { service } = setup({ current: { amount: '500.00' } });
    const record = jest
      .spyOn(service, 'recordObligation')
      .mockResolvedValue({ id: 'f1' } as never);
    const current = jest
      .spyOn(service, 'getCurrentObligation')
      .mockResolvedValue({ id: 'f1' } as never);
    // The two routes under test call only the fee service; feeAccess is not reached here.
    const controller = new TranscriptFeeController(service, {} as never);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await controller.recordObligation(REQUEST, dto(), req as never);
    await controller.currentObligation(REQUEST, req as never);
    expect(record).toHaveBeenCalledWith(
      REQUEST,
      TENANT,
      USER,
      expect.any(Object),
    );
    expect(current).toHaveBeenCalledWith(REQUEST, TENANT, USER);
  });

  it('FR-020 read refuses with 404 when no obligation is recorded', async () => {
    const { service } = setup({ current: null });
    await expect(
      service.getCurrentObligation(REQUEST, TENANT, USER),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
