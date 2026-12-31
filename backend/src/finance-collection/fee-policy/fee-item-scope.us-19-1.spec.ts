import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceFeeItemCreateDto } from './finance-fee-item.dto';
import { FinanceFeeItemService } from './finance-fee-item.service';
import { FeePolicyService } from '../../finance/fee-policy.service';
import { FeePolicyPublishService } from '../../finance/fee-policy-publish.service';
import { feeGrantRows } from '../../finance/fee-grant.spec-helper';
jest.mock('../../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import { feePolicyAmbiguities } from '../../finance/fee-policy-validation.helper';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('../../finance/fee-structure-organization-scope.helper', () => ({
  resolveFeeStructureCreateOrganization: jest
    .fn()
    .mockResolvedValue('22222222-2222-4222-8222-222222222222'),
}));

/**
 * US-19.1 / BP-BLUEPRINT-0250-R01-AC-001: two sibling-school items with
 * different currencies stay in their own school and cohort; nothing applies
 * to all students by default and no staff-child discount can be applied.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const S1 = '22222222-2222-4222-8222-222222222222';
const S2 = '23232323-2323-4323-8323-232323232323';
const YEAR = '33333333-3333-4333-8333-333333333333';
const GRADE = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';

const base = {
  intent_id: '77777777-7777-4777-8777-777777777777',
  organization_id: S1,
  academic_year_id: YEAR,
  cohort_grade_level_id: GRADE,
  name: 'Tuition',
  category: 'tuition',
  amount: '1500.00',
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 5,
};

function harness(gradeInSchool = true) {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: YEAR }) },
    terms: { findFirst: jest.fn() },
    grade_levels: {
      findFirst: jest
        .fn()
        .mockResolvedValue(gradeInSchool ? { id: GRADE } : null),
    },
    finance_fee_items: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) =>
        Promise.resolve({ supersedes_id: null, ...data }),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsTableFake(),
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { service: new FinanceFeeItemService(prisma as never), tx };
}

async function errorsOf(payload: Record<string, unknown>) {
  const dto = plainToInstance(FinanceFeeItemCreateDto, payload);
  return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
}

describe('US-19.1 fee items under an exact scope', () => {
  it('requires a cohort and a currency: nothing applies to all students by default', async () => {
    const { cohort_grade_level_id: _c, ...noCohort } = base;
    const { currency: _k, ...noCurrency } = base;
    expect((await errorsOf(noCohort)).map((e) => e.property)).toContain(
      'cohort_grade_level_id',
    );
    expect((await errorsOf(noCurrency)).map((e) => e.property)).toContain(
      'currency',
    );
  });

  it('has no discount field, so a staff-child discount cannot be applied silently', async () => {
    const errors = await errorsOf({
      ...base,
      discount: 'staff_child',
      discount_amount: '10.00',
    });
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['discount', 'discount_amount']),
    );
  });

  it('refuses a float or rounded amount string', async () => {
    expect(
      (await errorsOf({ ...base, amount: '1500.5' })).length,
    ).toBeGreaterThan(0);
    expect((await errorsOf({ ...base, amount: 1500 })).length).toBeGreaterThan(
      0,
    );
  });

  it('keeps each sibling school to its own currency and scope', async () => {
    const s1 = harness();
    const s2 = harness();
    await s1.service.create(
      TENANT,
      { tenantWide: false, organizationIds: [S1] },
      ACTOR,
      {
        ...base,
      },
    );
    await s2.service.create(
      TENANT,
      { tenantWide: false, organizationIds: [S2] },
      ACTOR,
      {
        ...base,
        organization_id: S2,
        currency: 'UGX',
      },
    );
    expect(s1.tx.finance_fee_items.create.mock.calls[0][0].data).toMatchObject({
      organization_id: S1,
      currency: 'KES',
    });
    expect(s2.tx.finance_fee_items.create.mock.calls[0][0].data).toMatchObject({
      organization_id: S2,
      currency: 'UGX',
    });
  });

  it('refuses a preparer of S1 writing an item for sibling S2', async () => {
    const { service, tx } = harness();
    await expect(
      service.create(
        TENANT,
        { tenantWide: false, organizationIds: [S1] },
        ACTOR,
        {
          ...base,
          organization_id: S2,
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('refuses a cohort grade that belongs to another school', async () => {
    const { service, tx } = harness(false);
    await expect(
      service.create(
        TENANT,
        { tenantWide: false, organizationIds: [S1] },
        ACTOR,
        {
          ...base,
        },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SCOPE_INVALID });
    expect(tx.finance_fee_items.create).not.toHaveBeenCalled();
  });

  it('refuses a due offset outside its rule', async () => {
    const { service } = harness();
    await expect(
      service.create(
        TENANT,
        { tenantWide: false, organizationIds: [S1] },
        ACTOR,
        {
          ...base,
          due_offset: 40,
        },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });
});

describe('BP-FEE-ITEM-001 BP-FEE-POLICY-DRAFT-001 US-19.1 fee items and drafts under an exact scope', () => {
  it('BP-FEE-ITEM-001 BP-FEE-POLICY-DRAFT-001 US-19.1 a fee item and an ambiguous draft are stored without touching any invoice, and the ambiguous draft is flagged and refused at publish', async () => {
    // Fee item: only the fee-item table is written (the harness has no invoice table at all).
    const item = harness();
    await item.service.create(
      TENANT,
      { tenantWide: false, organizationIds: [S1] },
      ACTOR,
      { ...base },
    );
    expect(item.tx.finance_fee_items.create).toHaveBeenCalledTimes(1);
    expect(
      item.tx.finance_fee_items.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: S1,
      cohort_grade_level_id: GRADE,
      currency: 'KES',
    });
    expect(item.tx.audit_logs.create).toHaveBeenCalledTimes(1);

    // Draft: ambiguous discount precedence is storable as a draft but never publishable.
    const shape = {
      cohort_grade_level_id: 'g1',
      cohort_all_grades: false,
      currency: 'KES',
      due_rule: 'days_after_issue',
      due_offset: 30,
      discount_precedence: ['sibling', 'SIBLING'],
      fee_structure_ids: ['f1'],
      fee_item_ids: [],
    };
    const draft = {
      id: 'd1',
      tenant_id: TENANT,
      policy_id: 'd1',
      status: 'draft',
      revision: 1,
      version_no: null,
      organization_id: S1,
      academic_year_id: 'y1',
      name: 'Term 1',
      ...shape,
      lines: [],
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'd1' }]),
      ...feeGrantRows(S1, 'finance_approver'),
      fee_policy_versions: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }) =>
            Promise.resolve(where.status === 'published' ? null : draft),
          ),
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: 'new', ...data }),
          ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        aggregate: jest.fn().mockResolvedValue({ _max: { version_no: 1 } }),
      },
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'f1',
            name: 'Tuition',
            category: 'tuition',
            amount: '1500.00',
          },
        ]),
      },
      academic_years: { findFirst: jest.fn().mockResolvedValue({ id: 'y1' }) },
      grade_levels: { findFirst: jest.fn().mockResolvedValue({ id: 'g1' }) },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      ...auditFactsTableFake(),
      invoices: { create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    };
    const prisma = {
      ...tx,
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const scope = { tenantWide: false, organizationIds: [S1] };
    await new FeePolicyService(prisma as never).create(
      ACTOR,
      { name: 'Term 1', academic_year_id: 'y1', ...shape } as never,
      scope,
      TENANT,
    );
    expect(tx.fee_policy_versions.create.mock.calls[0][0].data).toMatchObject({
      status: 'draft',
      tenant_id: TENANT,
      organization_id: S1,
    });
    expect(feePolicyAmbiguities(shape)).toEqual(['discount_precedence']);
    await expect(
      new FeePolicyPublishService(prisma as never).publish(
        ACTOR,
        'd1',
        { expected_revision: 1 },
        scope,
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS });
    expect(tx.invoices.create).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });
});
