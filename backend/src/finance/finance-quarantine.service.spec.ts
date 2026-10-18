import { BadRequestException, ConflictException } from '@nestjs/common';
import { FinanceQuarantineService } from './finance-quarantine.service';

const TENANT = '22222222-2222-4222-8222-222222222222';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const CUTOFF = '44444444-4444-4444-8444-444444444444';
const STUDENT = '55555555-5555-4555-8555-555555555555';
const SCHOOL_B = '66666666-6666-4666-8666-666666666666';
const INVOICE = '77777777-7777-4777-8777-777777777777';

const materialized = (currency: unknown = 'KES') => ({
  rows: [
    {
      id: PAYMENT,
      tenant_id: TENANT,
      student_id: STUDENT,
      // A relation-poisoned school-B identity remains visible to the tenant
      // administrator; ordinary exact-relation readers intentionally reject it.
      organization_id: SCHOOL_B,
      amount: '100.00',
      currency,
      payment_method: 'stripe',
      payment_reference: 'pi_captured_1',
      status: 'completed',
      needs_review: true,
      review_reason: 'relation_integrity_failure',
      original_invoice_id: INVOICE,
      quarantined_at: '2026-08-26T12:00:00.000Z',
    },
  ],
  generation: '7',
  cutoff_id: CUTOFF,
  next_after_id: PAYMENT,
  has_more: true,
  total: 2,
});

describe('FinanceQuarantineService', () => {
  const tenantWide = { tenantWide: true, organizationIds: [] };
  const restrictedA = {
    tenantWide: false,
    organizationIds: ['11111111-1111-4111-8111-111111111111'],
  };

  it('makes a still-poisoned captured-cash row reachable only to tenant-wide admin scope', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ page: materialized() }]);
    const service = new FinanceQuarantineService({
      $queryRaw: queryRaw,
    } as never);

    await expect(
      service.page(TENANT, restrictedA, { limit: 1 }),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(queryRaw).not.toHaveBeenCalled();

    const page = await service.page(TENANT, tenantWide, { limit: 1 });
    expect(page.data).toEqual([
      expect.objectContaining({
        id: PAYMENT,
        organization_id: SCHOOL_B,
        review_reason: 'relation_integrity_failure',
        original_invoice_id: INVOICE,
      }),
    ]);
    expect(page.meta).toMatchObject({
      total: 2,
      hasMore: true,
      generation: '7',
    });
    expect(page.meta.nextCursor).toEqual(expect.any(String));

    // A continuation cannot be replayed after authority narrows to school A.
    await expect(
      service.page(TENANT, restrictedA, {
        limit: 1,
        after: page.meta.nextCursor!,
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('binds a continuation to the exact RPC after/cutoff/generation tuple', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ page: materialized() }])
      .mockResolvedValueOnce([
        {
          page: {
            ...materialized(),
            rows: [],
            next_after_id: null,
            has_more: false,
          },
        },
      ]);
    const service = new FinanceQuarantineService({
      $queryRaw: queryRaw,
    } as never);
    const first = await service.page(TENANT, tenantWide, { limit: 1 });
    await service.page(TENANT, tenantWide, {
      limit: 1,
      after: first.meta.nextCursor!,
    });
    expect(queryRaw.mock.calls[1][0].values).toEqual([
      TENANT,
      PAYMENT,
      CUTOFF,
      '7',
      1,
    ]);
  });

  it('keeps poisoned local money visible without bricking a valid neighbor', async () => {
    const page = materialized();
    const poisoned = { ...page.rows[0], amount: '-1.00', currency: 'kes' };
    const valid = {
      ...page.rows[0],
      id: '88888888-8888-4888-8888-888888888888',
      amount: '100.00',
      currency: 'KES',
    };
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockResolvedValue([
        {
          page: {
            ...page,
            rows: [poisoned, valid],
            cutoff_id: valid.id,
            next_after_id: valid.id,
            has_more: false,
            total: 2,
          },
        },
      ]),
    } as never);
    await expect(
      service.page(TENANT, tenantWide, { limit: 2 }),
    ).resolves.toMatchObject({
      data: [
        { id: PAYMENT, amount: '-1.00', currency: 'kes' },
        { id: valid.id, amount: '100.00', currency: 'KES' },
      ],
    });

    const zero = materialized(null);
    zero.rows[0].amount = '0.00';
    zero.has_more = false;
    const zeroService = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockResolvedValue([{ page: zero }]),
    } as never);
    await expect(
      zeroService.page(TENANT, tenantWide, { limit: 1 }),
    ).resolves.toMatchObject({ data: [{ amount: '0.00', currency: null }] });
  });

  it.each([
    ['null review reason', { review_reason: null }],
    ['null timestamp', { quarantined_at: null }],
    ['loose timestamp', { quarantined_at: '2026-08-26' }],
    ['extra row field', { private_note: 'must not escape' }],
  ])('fails closed on %s', async (_case, mutation) => {
    const page = materialized();
    page.rows[0] = { ...page.rows[0], ...mutation };
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockResolvedValue([{ page }]),
    } as never);
    await expect(
      service.page(TENANT, tenantWide, { limit: 1 }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it.each([
    ['extra envelope field', { private_total: 1 }],
    ['wrong next identity', { next_after_id: STUDENT }],
    ['missing nonempty cutoff', { cutoff_id: null }],
    ['noncanonical generation', { generation: '07' }],
  ])('rejects an inexact %s', async (_case, mutation) => {
    const service = new FinanceQuarantineService({
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ page: { ...materialized(), ...mutation } }]),
    } as never);
    await expect(
      service.page(TENANT, tenantWide, { limit: 1 }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it('rejects noncanonical or extended cursor tuples before database access', async () => {
    const queryRaw = jest.fn();
    const service = new FinanceQuarantineService({
      $queryRaw: queryRaw,
    } as never);
    const extended = Buffer.from(
      JSON.stringify({
        version: 1,
        kind: 'finance-quarantine',
        after_id: PAYMENT,
        cutoff_id: CUTOFF,
        generation: '7',
        organization_id: SCHOOL_B,
      }),
    ).toString('base64url');
    await expect(
      service.page(TENANT, tenantWide, { after: extended }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.page(TENANT, tenantWide, { after: `${extended}=` }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.page(TENANT, tenantWide, { after: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    const reordered = Buffer.from(
      JSON.stringify({
        kind: 'finance-quarantine',
        version: 1,
        generation: '7',
        cutoff_id: CUTOFF,
        after_id: PAYMENT,
      }),
    ).toString('base64url');
    await expect(
      service.page(TENANT, tenantWide, { after: reordered }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('translates generation drift into an explicit restart conflict', async () => {
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockRejectedValue({
        code: 'P2010',
        meta: { code: '40001' },
      }),
    } as never);
    await expect(
      service.page(TENANT, tenantWide, { limit: 1 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an oversized cursor before reaching the materialization', async () => {
    const queryRaw = jest.fn();
    const service = new FinanceQuarantineService({
      $queryRaw: queryRaw,
    } as never);

    await expect(
      service.page(TENANT, tenantWide, { after: 'a'.repeat(4097) }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('fails closed when the materialization returns no page object', async () => {
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockResolvedValue([]),
    } as never);

    await expect(
      service.page(TENANT, tenantWide, { limit: 1 }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it.each([
    ['invalid row identity', { id: 'not-a-uuid' }],
    ['cross-tenant row', { tenant_id: SCHOOL_B }],
    ['wrong state cohort', { status: 'pending' }],
    ['missing review marker', { needs_review: false }],
    ['noncanonical stored money', { amount: '1' }],
  ])('rejects a materialized row with %s', async (_case, mutation) => {
    const page = materialized();
    page.rows[0] = { ...page.rows[0], ...mutation };
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockResolvedValue([{ page }]),
    } as never);

    await expect(
      service.page(TENANT, tenantWide, { limit: 1 }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it('rejects unsafe pagination cardinality from the materialization', async () => {
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockResolvedValue([
        {
          page: {
            ...materialized(),
            total: Number.MAX_SAFE_INTEGER + 1,
          },
        },
      ]),
    } as never);

    await expect(
      service.page(TENANT, tenantWide, { limit: 1 }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it('rejects a continuation that repeats or moves behind its after identity', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValueOnce([{ page: materialized() }])
      .mockResolvedValueOnce([{ page: materialized() }]);
    const service = new FinanceQuarantineService({
      $queryRaw: queryRaw,
    } as never);
    const first = await service.page(TENANT, tenantWide, { limit: 1 });

    await expect(
      service.page(TENANT, tenantWide, {
        limit: 1,
        after: first.meta.nextCursor!,
      }),
    ).rejects.toMatchObject({ status: 500 });
  });

  it('rethrows a non-generation database failure unchanged', async () => {
    const storageError = new Error('quarantine database unavailable');
    const service = new FinanceQuarantineService({
      $queryRaw: jest.fn().mockRejectedValue(storageError),
    } as never);

    await expect(service.page(TENANT, tenantWide, { limit: 1 })).rejects.toBe(
      storageError,
    );
  });
});
