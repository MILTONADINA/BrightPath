import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceFeeItemService } from './finance-fee-item.service';
import { createDigest } from './finance-fee-item-write.helper';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';

/**
 * FR-014 / BP-FEE-ITEM-AC-001: create/supersede one fee item with exact
 * currency, applicability and due rule. Stale version, wrong school, cohort
 * or currency, overlapping applicability and an in-use item preserve the
 * prior interpretation and never mutate issued obligations.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '23232323-2323-4323-8323-232323232323';
const YEAR = '33333333-3333-4333-8333-333333333333';
const GRADE = '44444444-4444-4444-8444-444444444444';
const OTHER_GRADE = '45454545-4545-4545-8545-454545454545';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const ITEM = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

const createDto = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  cohort_grade_level_id: GRADE,
  name: 'Tuition',
  category: 'tuition',
  amount: '1500.00',
  currency: 'KES',
  due_rule: 'days_after_issue' as const,
  due_offset: 30,
};

function currentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ITEM,
    item_key: ITEM,
    version: 1,
    status: 'current',
    supersedes_id: null,
    organization_id: SCHOOL,
    academic_year_id: YEAR,
    term_id: null,
    cohort_grade_level_id: GRADE,
    name: 'Tuition',
    category: 'tuition',
    amount: new Prisma.Decimal('1500.00'),
    currency: 'KES',
    due_rule: 'days_after_issue',
    due_offset: 30,
    semantic_digest: 'x'.repeat(64),
    ...overrides,
  };
}

function harness(
  opts: { prior?: Record<string, unknown> | null; inUse?: number } = {},
) {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: YEAR }) },
    terms: { findFirst: jest.fn().mockResolvedValue({ id: 't' }) },
    grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: GRADE }) },
    finance_fee_items: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([{ id: ITEM }]),
      create: jest.fn(({ data }) =>
        Promise.resolve({ ...currentRow(), ...data }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    finance_obligation_batch_items: {
      count: jest.fn().mockResolvedValue(opts.inUse ?? 0),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsTableFake(),
  };
  // findFirst calls: replay lookup, then prior lookup (supersede), then overlap.
  tx.finance_fee_items.findFirst.mockImplementation(({ where }) => {
    if (where.intent_id) return Promise.resolve(null);
    if (where.id === ITEM) {
      return Promise.resolve(
        opts.prior === undefined ? currentRow() : opts.prior,
      );
    }
    return Promise.resolve(null);
  });
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { service: new FinanceFeeItemService(prisma as never), tx, prisma };
}

const supersedeDto = (overrides: Record<string, unknown> = {}) => ({
  intent_id: '88888888-8888-4888-8888-888888888888',
  expected_version: 1,
  organization_id: SCHOOL,
  cohort_grade_level_id: GRADE,
  currency: 'KES',
  name: 'Tuition',
  category: 'tuition',
  amount: '1600.00',
  due_rule: 'days_after_issue' as const,
  due_offset: 30,
  ...overrides,
});

describe('FR-014 fee item create and supersede', () => {
  it('creates version 1 under an exact scope with its audit fact in the same transaction', async () => {
    const { service, tx } = harness();
    const result = await service.create(TENANT, scope, ACTOR, createDto);
    expect(result.version).toBe(1);
    expect(result.amount).toBe('1500.00');
    const data = tx.finance_fee_items.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      cohort_grade_level_id: GRADE,
      currency: 'KES',
      status: 'current',
    });
    expect(data.item_key).toBe(data.id);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'finance.fee.drafted' }),
    });
  });

  // Feature 15 FR-002/FR-003: the fee item write appends one chained fact in
  // its transaction, ids only; a failed fact write fails the create.
  it('appends one chained MUTATION fact for finance.fee_item.create, without amount or name', async () => {
    const { service, tx } = harness();
    await service.create(TENANT, scope, ACTOR, createDto);
    expect(tx.audit_facts.create).toHaveBeenCalledTimes(1);
    const fact = tx.audit_facts.create.mock.calls[0][0].data;
    expect(fact).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      fact_class: 'MUTATION',
      catalogue_operation_id: 'finance.fee_item.create',
      intent_id: createDto.intent_id,
      principal_id: ACTOR,
    });
    const text = JSON.stringify(fact, (_k, v: unknown) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    expect(text).not.toContain('1500.00');
    expect(text).not.toContain('Tuition');
  });

  it('fails the create with AUDIT_WRITE_FAILED when the chained fact write fails', async () => {
    const { service, tx } = harness();
    tx.audit_facts.create.mockRejectedValue(new Error('injected'));
    await expect(
      service.create(TENANT, scope, ACTOR, createDto),
    ).rejects.toMatchObject({ code: 'AUDIT.WRITE.FAILED' });
  });

  it('replays the same intent without a second row and refuses a changed request', async () => {
    const { service, tx } = harness();
    const stored = currentRow({ semantic_digest: createDigest(createDto) });
    tx.finance_fee_items.findFirst.mockResolvedValueOnce(stored);
    await service.create(TENANT, scope, ACTOR, createDto);
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();

    tx.finance_fee_items.findFirst.mockResolvedValueOnce(stored);
    await expect(
      service.create(TENANT, scope, ACTOR, { ...createDto, amount: '1.00' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a school outside the caller scope with a uniform not-found', async () => {
    const { service, prisma } = harness();
    await expect(
      service.create(TENANT, scope, ACTOR, {
        ...createDto,
        organization_id: SIBLING,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a stale version and leaves the prior row untouched', async () => {
    const { service, tx } = harness({ prior: currentRow({ version: 2 }) });
    await expect(
      service.supersede(ITEM, TENANT, scope, ACTOR, supersedeDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT,
    });
    expect(tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('refuses a supersede that changes currency or cohort', async () => {
    const a = harness();
    await expect(
      a.service.supersede(
        ITEM,
        TENANT,
        scope,
        ACTOR,
        supersedeDto({ currency: 'UGX' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CURRENCY_MISMATCH });
    const b = harness();
    await expect(
      b.service.supersede(
        ITEM,
        TENANT,
        scope,
        ACTOR,
        supersedeDto({ cohort_grade_level_id: OTHER_GRADE }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SCOPE_INVALID });
    expect(a.tx.finance_fee_items.create).not.toHaveBeenCalled();
    expect(b.tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('refuses any change to an item behind an issued obligation (409)', async () => {
    const { service, tx } = harness({ inUse: 1 });
    await expect(
      service.supersede(ITEM, TENANT, scope, ACTOR, supersedeDto()),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_FEE_ITEM_IN_USE });
    expect(tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an overlapping current item of the same identity', async () => {
    const { service, tx } = harness({ prior: currentRow() });
    tx.finance_fee_items.findFirst.mockImplementation(({ where }) => {
      if (where.intent_id) return Promise.resolve(null);
      if (where.id === ITEM) return Promise.resolve(currentRow());
      return Promise.resolve({ id: 'other-current-item' });
    });
    await expect(
      service.supersede(ITEM, TENANT, scope, ACTOR, supersedeDto()),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_FEE_ITEM_OVERLAP });
  });

  it('supersedes by compare-and-set and appends version 2, never editing in place', async () => {
    const { service, tx } = harness();
    const result = await service.supersede(
      ITEM,
      TENANT,
      scope,
      ACTOR,
      supersedeDto(),
    );
    expect(tx.finance_fee_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: ITEM,
          status: 'current',
          version: 1,
        }),
        data: expect.not.objectContaining({ amount: expect.anything() }),
      }),
    );
    const data = tx.finance_fee_items.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      item_key: ITEM,
      version: 2,
      supersedes_id: ITEM,
      currency: 'KES',
    });
    expect(result.amount).toBe('1600.00');
  });

  it('turns a lost compare-and-set into a version conflict', async () => {
    const { service, tx } = harness();
    tx.finance_fee_items.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.supersede(ITEM, TENANT, scope, ACTOR, supersedeDto()),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT,
    });
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });
});
