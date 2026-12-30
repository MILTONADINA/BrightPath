import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceFeeItemService } from './finance-fee-item.service';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';

/**
 * Feature 19 row proof, US-19.1 (BP-FEE-ITEM-001): create/supersede one fee
 * item with exact currency, applicability and due rule. Stale version, a
 * wrong school/cohort move, a currency change, overlapping applicability and
 * an in-use lineage all refuse with the prior row untouched; nothing is ever
 * edited in place. Real service and real write helpers; only the database is
 * an in-memory double.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '23232323-2323-4323-8323-232323232323';
const YEAR = '33333333-3333-4333-8333-333333333333';
const GRADE = '44444444-4444-4444-8444-444444444444';
const OTHER_GRADE = '45454545-4545-4545-8545-454545454545';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const ITEM = '66666666-6666-4666-8666-666666666666';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

const createDto = {
  intent_id: '77777777-7777-4777-8777-777777777777',
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  cohort_grade_level_id: GRADE,
  name: 'Tuition',
  category: 'tuition',
  amount: '1500.00',
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 5,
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
    due_rule: 'day_of_month',
    due_offset: 5,
    semantic_digest: 'x'.repeat(64),
    ...overrides,
  };
}

function harness(opts: { inUse?: number; overlap?: boolean } = {}) {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({ id: YEAR }),
    },
    terms: { findFirst: jest.fn() },
    grade_levels: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.id === GRADE ? { id: GRADE } : null,
      ),
    },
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
  tx.finance_fee_items.findFirst.mockImplementation(
    ({ where }: { where: Record<string, unknown> }) => {
      if (where.intent_id) return Promise.resolve(null); // replay lookup
      if (where.id === ITEM) return Promise.resolve(currentRow()); // prior
      if (where.item_key) return Promise.resolve(null); // supersede overlap
      return Promise.resolve(opts.overlap ? { id: 'other-item' } : null); // create overlap
    },
  );
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { service: new FinanceFeeItemService(prisma as never), tx };
}

const supersede = (
  service: FinanceFeeItemService,
  dto: Record<string, unknown> = {},
) =>
  service.supersede(ITEM, TENANT, scope, ACTOR, {
    intent_id: '88888888-8888-4888-8888-888888888888',
    expected_version: 1,
    organization_id: SCHOOL,
    cohort_grade_level_id: GRADE,
    currency: 'KES',
    name: 'Tuition',
    category: 'tuition',
    amount: '1600.00',
    due_rule: 'day_of_month',
    due_offset: 5,
    ...dto,
  } as never);

describe('US-19.1 BP-FEE-ITEM-001 fee items and drafts under an exact scope', () => {
  it('US-19.1 BP-FEE-ITEM-001 a stale expected_version supersedes nothing and the prior row stays current', async () => {
    const { service, tx } = harness();
    await expect(
      supersede(service, { expected_version: 7 }),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT,
    });
    expect(tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('US-19.1 BP-FEE-ITEM-001 a supersede cannot move the item to a sibling school or another cohort', async () => {
    const moved = harness();
    // A sibling outside the caller's scope is a uniform not-found before any
    // transaction; the in-scope cohort move is refused as scope-invalid.
    await expect(
      supersede(moved.service, { organization_id: SIBLING }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(moved.tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
    const cohort = harness();
    await expect(
      supersede(cohort.service, { cohort_grade_level_id: OTHER_GRADE }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SCOPE_INVALID });
    expect(cohort.tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('US-19.1 BP-FEE-ITEM-001 a supersede cannot change the currency of an issued interpretation', async () => {
    const { service, tx } = harness();
    await expect(supersede(service, { currency: 'UGX' })).rejects.toMatchObject(
      {
        code: ErrorCode.FINANCE_CURRENCY_MISMATCH,
      },
    );
    expect(tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('US-19.1 BP-FEE-ITEM-001 an in-use lineage (a version behind an issued obligation) cannot be superseded', async () => {
    const { service, tx } = harness({ inUse: 1 });
    await expect(supersede(service)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_ITEM_IN_USE,
    });
    // The prior interpretation is preserved: nothing retired, nothing appended.
    expect(tx.finance_fee_items.updateMany).not.toHaveBeenCalled();
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('US-19.1 BP-FEE-ITEM-001 overlapping applicability is refused at create', async () => {
    const { service, tx } = harness({ overlap: true });
    await expect(
      service.create(TENANT, scope, ACTOR, createDto),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_ITEM_OVERLAP,
    });
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('US-19.1 BP-FEE-ITEM-001 an unsupported currency or a float amount is refused before any write', async () => {
    const { service, tx } = harness();
    await expect(
      service.create(TENANT, scope, ACTOR, { ...createDto, currency: 'ZZZ' }),
    ).rejects.toBeDefined();
    await expect(
      service.create(TENANT, scope, ACTOR, { ...createDto, amount: '1500.5' }),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('US-19.1 BP-FEE-ITEM-001 a valid supersede appends version 2 by compare-and-set and never edits the prior row in place', async () => {
    const { service, tx } = harness();
    const result = await supersede(service);
    expect(result).toMatchObject({ version: 2, status: 'current' });
    const retire = tx.finance_fee_items.updateMany.mock.calls[0][0];
    expect(retire.where).toMatchObject({
      id: ITEM,
      tenant_id: TENANT,
      status: 'current',
      version: 1,
    });
    expect(retire.data).toMatchObject({ status: 'superseded' });
    const appended = tx.finance_fee_items.create.mock.calls[0][0].data;
    expect(appended).toMatchObject({
      version: 2,
      supersedes_id: ITEM,
      currency: 'KES',
      amount: new Prisma.Decimal('1600.00'),
    });
  });
});
