import {
  captureBatch,
  processPendingChunk,
  OBLIGATION_CHUNK,
} from './finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from './finance-obligation-payer.helper';
import * as issue from './finance-obligation-issue.helper';
import { semanticDigest } from '../finance-collection-intent.helper';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';

jest.mock('../../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2026-03-10'),
}));

jest.mock('../../auth/role-grants/session-second-factor', () => ({
  sessionFactorProven: () => true,
}));
const actor = {
  tenantId: 't1',
  scope: { tenantWide: false, organizationIds: ['s1'] },
  actorId: 'a1',
};
const dto = {
  intent_id: 'intent-1',
  fee_policy_version_id: 'v1',
  term_id: undefined,
} as never;

const versionRow = {
  id: 'v1',
  organization_id: 's1',
  status: 'published',
  version_no: 1,
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  academic_year_id: 'ay1',
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 7,
  lines: [
    { fee_item_id: 'fi1', name: 'Tuition', amount: '10.00' },
    { fee_item_id: null, name: 'Misc', amount: '1.00' },
  ],
};

function setup(enrolments: Array<{ id: string; student_id: string }> = []) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    access_grants: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'g', organization_id: 's1', role: 'finance_preparer' },
        ]),
    },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findMany: () => [{ id: 's1', type: 'school' }] },
    $executeRaw: jest.fn().mockResolvedValue(1),
    finance_obligation_batches: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => data),
      updateMany: jest.fn(),
    },
    finance_obligation_batch_items: {
      createMany: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    fee_policy_versions: {
      findFirst: jest.fn().mockResolvedValue(versionRow),
      count: jest.fn().mockResolvedValue(0),
    },
    academic_years: { findFirst: jest.fn().mockResolvedValue({ id: 'ay1' }) },
    terms: { findFirst: jest.fn() },
    finance_fee_items: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'fi1', cohort_grade_level_id: 'g1', term_id: null },
        ]),
    },
    student_enrollments: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          enrolments.map((row) => ({ grade_level_id: 'g1', ...row })),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    ...auditFactsTableFake(),
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    ...tx,
  };
  return { tx, prisma };
}

describe('captureBatch', () => {
  it('returns the frozen batch on replay of the same intent without recapturing', async () => {
    const { tx, prisma } = setup();
    const digest = semanticDigest('finance.obligation.batch.create', {
      fee_policy_version_id: 'v1',
      term_id: null,
    });
    tx.finance_obligation_batches.findFirst.mockResolvedValue({
      id: 'b0',
      organization_id: 's1',
      created_by: 'a1',
      semantic_digest: digest,
    });
    const out = await captureBatch(
      prisma as never,
      new FinanceObligationPayerSource(),
      actor,
      dto,
    );
    expect(out).toMatchObject({ id: 'b0' });
    expect(
      tx.finance_obligation_batches.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      intent_id: 'intent-1',
      organization_id: { in: ['s1'] },
    });
    expect(tx.finance_obligation_batches.create).not.toHaveBeenCalled();
    expect(tx.student_enrollments.findMany).not.toHaveBeenCalled();
  });

  it('refuses a replay whose request digest differs', async () => {
    const { tx, prisma } = setup();
    tx.finance_obligation_batches.findFirst.mockResolvedValue({
      id: 'b0',
      semantic_digest: 'other',
    });
    await expect(
      captureBatch(
        prisma as never,
        new FinanceObligationPayerSource(),
        actor,
        dto,
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('freezes the cohort: running batch, school-local dates, one pending item per learner, audit', async () => {
    const { tx, prisma } = setup([
      { id: 'e1', student_id: 's-a' },
      { id: 'e2', student_id: 's-b' },
    ]);
    const batch: any = await captureBatch(
      prisma as never,
      new FinanceObligationPayerSource(),
      actor,
      dto,
    );
    expect(batch).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      intent_id: 'intent-1',
      fee_policy_version_id: 'v1',
      academic_year_id: 'ay1',
      term_id: null,
      currency: 'KES',
      item_count: 2,
      status: 'running',
      completed_at: null,
      created_by: 'a1',
    });
    expect(batch.issue_date).toEqual(new Date('2026-03-10T00:00:00.000Z'));
    expect(batch.due_date).toEqual(new Date('2026-03-17T00:00:00.000Z'));
    const items =
      tx.finance_obligation_batch_items.createMany.mock.calls[0][0].data;
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      batch_id: batch.id,
      sequence: 1,
      student_id: 's-a',
      enrollment_id: 'e1',
      payer_ref: null,
      source_fee_item_ids: ['fi1'],
      outcome: 'pending',
      refusal_reason: null,
      decided_at: null,
    });
    expect(items[1].sequence).toBe(2);
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'finance.obligation.batch.started',
      resource_id: batch.id,
      user_id: 'a1',
    });
    // Feature 15 FR-003: the chained fact rides the same transaction.
    expect(tx.audit_facts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      catalogue_operation_id: 'finance.obligation.batch.create',
      target_ref: `FinanceObligationBatch:${batch.id}`,
    });
  });

  it('records a learner without a payer linkage as refused, with a decision time', async () => {
    const { tx, prisma } = setup([{ id: 'e1', student_id: 's-a' }]);
    const payers = {
      linkagesFor: jest.fn().mockResolvedValue(new Map()),
    } as never;
    await captureBatch(prisma as never, payers, actor, dto);
    expect((payers as any).linkagesFor).toHaveBeenCalledWith('t1', 's1', [
      's-a',
    ]);
    const item =
      tx.finance_obligation_batch_items.createMany.mock.calls[0][0].data[0];
    expect(item).toMatchObject({
      outcome: 'refused',
      refusal_reason: 'no_payer_linkage',
    });
    expect(item.decided_at).toBeInstanceOf(Date);
  });

  it('completes an empty cohort immediately and writes no items', async () => {
    const { tx, prisma } = setup([]);
    const batch: any = await captureBatch(
      prisma as never,
      new FinanceObligationPayerSource(),
      actor,
      dto,
    );
    expect(batch).toMatchObject({ item_count: 0, status: 'completed' });
    expect(batch.completed_at).toBeInstanceOf(Date);
    expect(tx.finance_obligation_batch_items.createMany).not.toHaveBeenCalled();
  });

  it('requires the term to be in the version academic year', async () => {
    const { tx, prisma } = setup([]);
    tx.terms.findFirst.mockResolvedValue(null);
    await expect(
      captureBatch(prisma as never, new FinanceObligationPayerSource(), actor, {
        ...(dto as object),
        term_id: 'term-x',
      } as never),
    ).rejects.toMatchObject({ code: 'FINANCE.SCOPE.INVALID' });
    expect(tx.terms.findFirst.mock.calls[0][0].where).toEqual({
      id: 'term-x',
      tenant_id: 't1',
      academic_year_id: 'ay1',
      retired_at: null,
      OR: [
        { source_calendar_organization_id: null },
        { source_calendar_organization_id: 's1' },
      ],
    });
    expect(tx.finance_obligation_batches.create).not.toHaveBeenCalled();
  });

  it('accepts an in-year term and freezes it on the batch', async () => {
    const { tx, prisma } = setup([]);
    tx.terms.findFirst.mockResolvedValue({ id: 'term-x' });
    tx.finance_fee_items.findMany.mockResolvedValue([
      { id: 'fi1', cohort_grade_level_id: 'g1', term_id: 'term-x' },
    ]);
    const batch: any = await captureBatch(
      prisma as never,
      new FinanceObligationPayerSource(),
      actor,
      { ...(dto as object), term_id: 'term-x' } as never,
    );
    expect(batch.term_id).toBe('term-x');
  });
});

describe('processPendingChunk', () => {
  const batch = {
    id: 'b1',
    created_by: 'starter',
    organization_id: 's1',
    fee_policy_version_id: 'v1',
    status: 'running',
  } as never;

  it('AC2 stops before the next learner when the starter loses the grant', async () => {
    const { prisma, tx } = setup();
    tx.finance_obligation_batch_items.findMany.mockResolvedValue([
      { id: 'i1' },
      { id: 'i2' },
    ]);
    tx.finance_obligation_batch_items.count.mockResolvedValue(1);
    const decide = jest
      .spyOn(issue, 'decideBatchItem')
      .mockImplementation(async () => {
        tx.access_grants.findMany.mockImplementation(({ where }) =>
          where.principal_id === 'starter'
            ? []
            : [{ id: 'g', organization_id: 's1', role: 'finance_preparer' }],
        );
      });
    try {
      await expect(
        processPendingChunk(prisma as never, actor, batch),
      ).rejects.toThrow(/Stopped/);
      expect(decide).toHaveBeenCalledTimes(1);
      expect(tx.finance_obligation_batches.updateMany).not.toHaveBeenCalled();
    } finally {
      decide.mockRestore();
    }
  });

  it('does nothing for a completed batch', async () => {
    const { prisma, tx } = setup();
    await processPendingChunk(prisma as never, actor, {
      ...(batch as object),
      status: 'completed',
    } as never);
    expect(tx.fee_policy_versions.findFirst).not.toHaveBeenCalled();
  });

  it('decides each pending item in its own transaction, tolerates failures, then completes when none remain', async () => {
    const { prisma, tx } = setup();
    tx.finance_obligation_batch_items.findMany.mockResolvedValue([
      { id: 'i1' },
      { id: 'i2' },
    ]);
    const decide = jest
      .spyOn(issue, 'decideBatchItem')
      .mockImplementation(async (_tx, _ctx, id) => {
        if (id === 'i1') throw new Error('boom');
      });
    tx.finance_obligation_batch_items.count.mockResolvedValue(0);
    tx.finance_obligation_batches.updateMany.mockResolvedValue({ count: 1 });
    await processPendingChunk(prisma as never, actor, batch);
    expect(
      tx.finance_obligation_batch_items.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: 't1',
        organization_id: 's1',
        batch_id: 'b1',
        outcome: 'pending',
      },
      take: OBLIGATION_CHUNK,
      orderBy: { sequence: 'asc' },
    });
    expect(decide).toHaveBeenCalledTimes(2);
    expect(decide.mock.calls[0][1]).toMatchObject({
      tenantId: 't1',
      actorId: 'a1',
      batch: { id: 'b1' },
      version: { id: 'v1' },
    });
    expect(
      tx.finance_obligation_batches.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        id: 'b1',
        tenant_id: 't1',
        organization_id: 's1',
        status: 'running',
      },
      data: { status: 'completed' },
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'finance.obligation.batch.completed',
    );
    decide.mockRestore();
  });

  it('leaves the batch running while items stay pending', async () => {
    const { prisma, tx } = setup();
    tx.finance_obligation_batch_items.findMany.mockResolvedValue([]);
    tx.finance_obligation_batch_items.count.mockResolvedValue(3);
    await processPendingChunk(prisma as never, actor, batch);
    expect(tx.finance_obligation_batches.updateMany).not.toHaveBeenCalled();
  });

  it('does not audit completion when another request already completed the batch', async () => {
    const { prisma, tx } = setup();
    tx.finance_obligation_batch_items.findMany.mockResolvedValue([]);
    tx.finance_obligation_batch_items.count.mockResolvedValue(0);
    tx.finance_obligation_batches.updateMany.mockResolvedValue({ count: 0 });
    await processPendingChunk(prisma as never, actor, batch);
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
