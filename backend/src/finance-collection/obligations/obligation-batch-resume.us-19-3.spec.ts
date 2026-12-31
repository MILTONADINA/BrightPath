import { ConflictException } from '@nestjs/common';
import { semanticDigest } from '../finance-collection-intent.helper';
import { FinanceObligationBatchService } from './finance-obligation-batch.service';
import { feeGrantRows } from '../../finance/fee-grant.spec-helper';
jest.mock('../../auth/role-grants/session-second-factor', () => ({
  ...jest.requireActual('../../auth/role-grants/session-second-factor'),
  sessionFactorProven: () => true,
}));
import { FinanceObligationPayerSource } from './finance-obligation-payer.helper';

/**
 * US-19.3 / BP-BLUEPRINT-0252-R01-AC-001 / BP-BLUEPRINT-0254-R01-AC-001:
 * a cohort is frozen at capture; a retry never recaptures a different
 * cohort; after a crash between commit and acknowledgement, resumption
 * decides only unfinished items (one invoice per item) and lists them.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const BATCH = '33333333-3333-4333-8333-333333333333';
const VERSION = '66666666-6666-4666-8666-666666666666';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const INTENT = '77777777-7777-4777-8777-777777777777';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = { intent_id: INTENT, fee_policy_version_id: VERSION };
const digest = semanticDigest('finance.obligation.batch.create', {
  fee_policy_version_id: VERSION,
  term_id: null,
});

function batchRow(overrides: Record<string, unknown> = {}) {
  return {
    id: BATCH,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    intent_id: INTENT,
    created_by: ACTOR,
    semantic_digest: digest,
    fee_policy_version_id: VERSION,
    academic_year_id: 'year',
    term_id: null,
    currency: 'KES',
    issue_date: new Date('2026-11-12T00:00:00.000Z'),
    due_date: new Date('2026-12-12T00:00:00.000Z'),
    item_count: 3,
    status: 'running',
    ...overrides,
  };
}

function harness(
  opts: { replay?: Record<string, unknown> | null; pending?: string[] } = {},
) {
  const decided = new Set<string>();
  const db: Record<string, any> = {
    ...feeGrantRows(SCHOOL),
    academic_years: { findFirst: () => ({ id: 'year' }) },
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    fee_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: VERSION,
        organization_id: SCHOOL,
        academic_year_id: 'year',
        status: 'published',
        version_no: 1,
        cohort_grade_level_id: 'grade',
        cohort_all_grades: false,
        currency: 'KES',
        due_rule: 'days_after_issue',
        due_offset: 30,
        lines: [
          {
            fee_structure_id: 'fee-a',
            name: 'Tuition',
            amount: '1500.00',
            billing_frequency: 'annual',
          },
        ],
      }),
    },
    finance_obligation_batches: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.replay === undefined ? batchRow() : opts.replay,
        ),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    finance_obligation_batch_items: {
      findMany: jest
        .fn()
        .mockResolvedValue((opts.pending ?? []).map((id) => ({ id }))),
      findFirst: jest.fn(({ where }) =>
        Promise.resolve({
          id: where.id,
          item_intent_id: `intent-${where.id}`,
          student_id: `student-${where.id}`,
          enrollment_id: `enr-${where.id}`,
          outcome: decided.has(where.id) ? 'issued' : 'pending',
        }),
      ),
      updateMany: jest.fn(({ where }) => {
        decided.add(where.id);
        return Promise.resolve({ count: 1 });
      }),
      count: jest.fn(() => Promise.resolve(0)),
      groupBy: jest
        .fn()
        .mockResolvedValue([{ outcome: 'issued', _count: { _all: 3 } }]),
      createMany: jest.fn(),
    },
    student_enrollments: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue({ id: 'enr' }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 's' }) },
    invoice_items: { findMany: jest.fn().mockResolvedValue([]) },
    fee_structures: { findMany: jest.fn().mockResolvedValue([]) },
    invoices: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) => Promise.resolve({ id: data.id })),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  db.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(db));
  const service = new FinanceObligationBatchService(
    db as never,
    new FinanceObligationPayerSource(),
  );
  return { service, db };
}

describe('US-19.3 issue a cohort exactly once and resume after a crash', () => {
  it('a retry with the same intent returns the frozen batch and never recaptures the cohort', async () => {
    const { service, db } = harness();
    const result = await service.create(TENANT, scope, ACTOR, dto);
    expect(result.id).toBe(BATCH);
    expect(db.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(db.finance_obligation_batches.create).not.toHaveBeenCalled();
    expect(db.finance_obligation_batch_items.createMany).not.toHaveBeenCalled();
  });

  it('refuses the same intent reused for a different version', async () => {
    const { service } = harness({
      replay: batchRow({ semantic_digest: 'f'.repeat(64) }),
    });
    await expect(
      service.create(TENANT, scope, ACTOR, dto),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('resumes only the unfinished items, one invoice each, then completes', async () => {
    const { service, db } = harness({ pending: ['i2', 'i3'] });
    const result = await service.resume(BATCH, TENANT, scope, ACTOR);
    expect(db.invoices.create).toHaveBeenCalledTimes(2);
    const ids = db.invoices.create.mock.calls.map((c: any[]) => c[0].data.id);
    expect(ids).toEqual(['intent-i2', 'intent-i3']);
    expect(db.finance_obligation_batches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'running' }),
        data: expect.objectContaining({ status: 'completed' }),
      }),
    );
    expect(result.settled).toBe(false);
    expect(result.counts.issued).toBe(3);
  });

  it('FR-019.a a resumed batch with a per-term line and no term is refused before any item is decided', async () => {
    const { service, db } = harness({ pending: ['i2'] });
    db.fee_policy_versions.findFirst.mockResolvedValue({
      ...(await db.fee_policy_versions.findFirst()),
      lines: [
        {
          fee_structure_id: 'fee-a',
          name: 'Tuition',
          amount: '1500.00',
          billing_frequency: 'per_term',
        },
      ],
    });
    db.finance_obligation_batches.findFirst.mockResolvedValue(
      batchRow({ term_id: null }),
    );
    await expect(
      service.resume(BATCH, TENANT, scope, ACTOR),
    ).rejects.toMatchObject({ message: expect.stringContaining('term') });
    expect(db.invoices.create).not.toHaveBeenCalled();
  });

  it('a second resume of the same items creates nothing more', async () => {
    const { service, db } = harness({ pending: ['i2'] });
    await service.resume(BATCH, TENANT, scope, ACTOR);
    db.finance_obligation_batch_items.findMany.mockResolvedValue([
      { id: 'i2' },
    ]);
    await service.resume(BATCH, TENANT, scope, ACTOR);
    expect(db.invoices.create).toHaveBeenCalledTimes(1);
  });

  it('a failing item stays pending and the batch does not complete', async () => {
    const { service, db } = harness({ pending: ['i2'] });
    db.invoices.create.mockRejectedValueOnce(new Error('crash'));
    db.finance_obligation_batch_items.count.mockResolvedValue(1);
    await service.resume(BATCH, TENANT, scope, ACTOR);
    expect(db.finance_obligation_batches.updateMany).not.toHaveBeenCalled();
  });

  it('lists unfinished items with a bounded cursor page', async () => {
    const { service, db } = harness();
    db.finance_obligation_batch_items.findMany.mockResolvedValue([]);
    const page = await service.items(BATCH, TENANT, scope, {
      outcome: 'pending',
      limit: 500,
    });
    const args = db.finance_obligation_batch_items.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      batch_id: BATCH,
      outcome: 'pending',
    });
    expect(args.take).toBe(101);
    expect(page.complete).toBe(true);
  });
});
