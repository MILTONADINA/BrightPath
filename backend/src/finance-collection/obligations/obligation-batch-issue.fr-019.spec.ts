import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  computeDueDate,
  itemIntentId,
  loadPublishedVersion,
  type PublishedVersion,
} from './finance-obligation-capture.helper';
import {
  decideBatchItem,
  type IssueContext,
} from './finance-obligation-issue.helper';
import { decidePayer } from './finance-obligation-payer.helper';

/**
 * FR-019 / BP-INVOICE-ISSUE-AC-001: one idempotent obligation per cohort item
 * from an approved (published) fee version. A draft cannot issue; missing
 * currency, duplicate payer linkage and stale enrolment are visible per-item
 * refusals with no zero, first-relationship or all-students substitute; and
 * issuing never marks anything settled.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const BATCH = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const VERSION = '66666666-6666-4666-8666-666666666666';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

const version: PublishedVersion = {
  id: VERSION,
  organizationId: SCHOOL,
  academicYearId: 'year',
  cohortGradeLevelId: 'grade',
  cohortAllGrades: false,
  currency: 'KES',
  dueRule: 'days_after_issue',
  dueOffset: 30,
  lines: [
    {
      fee_structure_id: 'fee-a',
      billing_frequency: 'annual',
      fee_item_id: null,
      name: 'Tuition',
      amount: '1500.00',
    },
    {
      fee_structure_id: 'fee-b',
      billing_frequency: 'annual',
      fee_item_id: null,
      name: 'Meals',
      amount: '300.50',
    },
  ],
};

function ctx(overrides: Partial<IssueContext['batch']> = {}): IssueContext {
  return {
    tenantId: TENANT,
    actorId: ACTOR,
    version,
    batch: {
      id: BATCH,
      organization_id: SCHOOL,
      academic_year_id: 'year',
      term_id: null,
      currency: 'KES',
      issue_date: new Date('2026-11-12T00:00:00.000Z'),
      due_date: new Date('2026-12-12T00:00:00.000Z'),
      ...overrides,
    },
  };
}

const intent = itemIntentId(BATCH, STUDENT);

function harness(
  opts: { outcome?: string; enrolled?: boolean; existing?: boolean } = {},
) {
  return {
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    finance_obligation_batch_items: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'item-1',
        item_intent_id: intent,
        student_id: STUDENT,
        enrollment_id: 'enr-1',
        outcome: opts.outcome ?? 'pending',
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
    student_enrollments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.enrolled === false ? null : { id: 'enr-1' }),
    },
    invoice_items: { findMany: jest.fn().mockResolvedValue([]) },
    finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
    fee_structures: { findMany: jest.fn().mockResolvedValue([]) },
    invoices: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.existing ? { id: 'inv-old' } : null),
      create: jest.fn().mockResolvedValue({ id: intent }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

describe('FR-019 obligation issue per item', () => {
  it('refuses a draft fee-policy version: only a published version can issue', async () => {
    const tx = {
      fee_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: VERSION,
          organization_id: SCHOOL,
          status: 'draft',
          version_no: null,
          cohort_grade_level_id: 'grade',
          cohort_all_grades: false,
          lines: [],
        }),
      },
    };
    await expect(
      loadPublishedVersion(tx as never, TENANT, scope, VERSION),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_FEE_VERSION_UNPUBLISHED,
    });
  });

  it('answers a version of another school with the uniform not-found', async () => {
    const tx = {
      fee_policy_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      loadPublishedVersion(tx as never, TENANT, scope, VERSION),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      tx.fee_policy_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
  });

  it('issues exactly one pending invoice keyed by the item intent, bound to the version', async () => {
    const tx = harness();
    await expect(decideBatchItem(tx as never, ctx(), 'item-1')).resolves.toBe(
      'issued',
    );
    const data = tx.invoices.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      id: intent,
      invoice_number: `OB-${intent}`,
      status: 'pending',
      currency: 'KES',
      fee_policy_version_id: VERSION,
      organization_id: SCHOOL,
    });
    expect(data.total_amount.toFixed(2)).toBe('1800.50');
    expect(data.amount_paid.toFixed(2)).toBe('0.00');
    expect(tx.finance_obligation_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ outcome: 'pending' }),
        data: expect.objectContaining({
          outcome: 'issued',
          invoice_id: intent,
        }),
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'finance.obligation.item.issued',
      }),
    });
  });

  it('never re-issues an item that is already decided', async () => {
    const tx = harness({ outcome: 'issued' });
    await expect(decideBatchItem(tx as never, ctx(), 'item-1')).resolves.toBe(
      'already_decided',
    );
    expect(tx.invoices.create).not.toHaveBeenCalled();
  });

  it.each([
    ['missing_currency', ctx({ currency: null }), {}],
    ['stale_enrollment', ctx(), { enrolled: false }],
    ['existing_obligation', ctx(), { existing: true }],
  ])(
    'refuses %s visibly and creates no invoice',
    async (reason, context, opts) => {
      const tx = harness(opts);
      await expect(
        decideBatchItem(tx as never, context, 'item-1'),
      ).resolves.toBe('refused');
      expect(tx.invoices.create).not.toHaveBeenCalled();
      expect(tx.finance_obligation_batch_items.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            outcome: 'refused',
            refusal_reason: reason,
          }),
        }),
      );
    },
  );

  it('decides payer linkage without choosing a first relationship', () => {
    const linkages = new Map([
      ['a', ['p1', 'p2']],
      ['b', []],
      ['c', ['p3']],
    ]);
    expect(decidePayer(linkages, 'a').refusal).toBe('duplicate_payer_linkage');
    expect(decidePayer(linkages, 'b').refusal).toBe('no_payer_linkage');
    expect(decidePayer(linkages, 'c')).toEqual({
      payerRef: 'p3',
      refusal: null,
    });
    expect(decidePayer(null, 'a')).toEqual({ payerRef: null, refusal: null });
  });

  it('computes the due date from the frozen rule without clamping a month', () => {
    expect(computeDueDate('2026-11-12', 'days_after_issue', 30)).toBe(
      '2026-12-12',
    );
    expect(computeDueDate('2026-11-12', 'day_of_month', 5)).toBe('2026-12-05');
    expect(computeDueDate('2027-02-01', 'day_of_month', 30)).toBe('2027-03-30');
    expect(() => computeDueDate('2026-11-12', null, null)).toThrow();
  });

  it('derives one stable item intent id per batch and learner', () => {
    expect(itemIntentId(BATCH, STUDENT)).toBe(intent);
    expect(itemIntentId(BATCH, 'other')).not.toBe(intent);
    expect(intent).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('BP-INVOICE-ISSUE-001 US-19.3 issue a learner and payer obligation cohort exactly once', () => {
  it('BP-INVOICE-ISSUE-001 US-19.3 a worker killed after one commit and re-run decides the item once: one pending zero-paid obligation keyed by the item intent, and a changed enrolment afterwards refuses instead of issuing again', async () => {
    const tx = harness();
    let outcome = 'pending';
    tx.finance_obligation_batch_items.findFirst.mockImplementation(() =>
      Promise.resolve({
        id: 'item-1',
        item_intent_id: intent,
        student_id: STUDENT,
        enrollment_id: 'enr-1',
        outcome,
      }),
    );
    tx.finance_obligation_batch_items.updateMany.mockImplementation(
      ({ data }: { data: { outcome: string } }) => {
        outcome = data.outcome;
        return Promise.resolve({ count: 1 });
      },
    );
    await expect(decideBatchItem(tx as never, ctx(), 'item-1')).resolves.toBe(
      'issued',
    );
    // The acknowledgement was lost; the batch is resumed and the same item re-decided.
    await expect(decideBatchItem(tx as never, ctx(), 'item-1')).resolves.toBe(
      'already_decided',
    );
    // Even if the learner's enrolment changed meanwhile, the decided item is not re-decided.
    tx.student_enrollments.findFirst.mockResolvedValue(null);
    await expect(decideBatchItem(tx as never, ctx(), 'item-1')).resolves.toBe(
      'already_decided',
    );
    expect(tx.invoices.create).toHaveBeenCalledTimes(1);
    const data = tx.invoices.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      id: intent,
      status: 'pending',
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(data.amount_paid.toFixed(2)).toBe('0.00');
    expect(data.total_amount.toFixed(2)).toBe('1800.50');
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });
});
