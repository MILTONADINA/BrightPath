import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { semanticDigest } from '../finance-collection-intent.helper';
import { writeFinanceCollectionAudit } from '../fee-policy/finance-collection-audit.helper';
import { FinanceDuePolicyService } from './finance-due-policy.service';

jest.mock('../../common/natural-key-lock.helper', () => ({
  withNaturalKeyLock: jest.fn(
    (_p: unknown, _n: string, _k: string[], cb: (tx: unknown) => unknown) =>
      cb(txRef.current),
  ),
}));
jest.mock('../fee-policy/finance-collection-audit.helper', () => ({
  ...jest.requireActual('../fee-policy/finance-collection-audit.helper'),
  writeFinanceCollectionAudit: jest.fn(),
}));
const txRef: { current: any } = { current: null };
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';

const T = 'tenant-1';
const S = 'school-1';
const scope = { tenantWide: false, organizationIds: [S] };
const dto = {
  intent_id: 'intent-1',
  organization_id: S,
  grace_days: 3,
  notice_days: 5,
  fairness_rule_ref: ' fair ',
  partial_value_rule_ref: undefined,
  dispute_rule_ref: 'disp',
  appeal_rule_ref: 'app',
  allowed_consequences: ['reminder', 'a_first'],
  approval_reference: ' ref-1 ',
  expected_version: undefined as number | undefined,
};
const digestOf = (d: typeof dto) =>
  semanticDigest('finance.due_policy.record', {
    organization_id: d.organization_id,
    expected_version: d.expected_version?.toString() ?? null,
    grace_days: d.grace_days?.toString() ?? null,
    notice_days: d.notice_days?.toString() ?? null,
    fairness_rule_ref: d.fairness_rule_ref?.trim() ?? null,
    partial_value_rule_ref: null,
    dispute_rule_ref: d.dispute_rule_ref,
    appeal_rule_ref: d.appeal_rule_ref,
    allowed_consequences: [...d.allowed_consequences].sort().join(','),
    approval_reference: d.approval_reference.trim(),
  });
const rowOf = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  organization_id: S,
  policy_key: 'key-1',
  version: 1,
  status: 'current',
  grace_days: 3,
  notice_days: 5,
  fairness_rule_ref: 'fair',
  partial_value_rule_ref: null,
  dispute_rule_ref: 'disp',
  appeal_rule_ref: 'app',
  allowed_consequences: ['a_first', 'reminder'],
  approval_reference: 'ref-1',
  semantic_digest: digestOf(dto),
  ...over,
});

function build() {
  const tx: any = {
    finance_due_policies: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
  };
  txRef.current = tx;
  return { tx, svc: new FinanceDuePolicyService(tx) };
}

describe('FinanceDuePolicyService.record', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses a school outside the actor scope before taking any lock', () => {
    const { svc } = build();
    expect(() =>
      svc.record(T, scope, 'a', { ...dto, organization_id: 'other' } as never),
    ).toThrow(NotFoundException);
    expect(withNaturalKeyLock).not.toHaveBeenCalled();
  });

  it('locks on tenant and school, then records version 1 and audits in the same transaction', async () => {
    const { svc, tx } = build();
    tx.finance_due_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    tx.finance_due_policies.create.mockImplementation(({ data }: any) =>
      Promise.resolve(rowOf({ id: data.id, policy_key: data.policy_key })),
    );
    const res = await svc.record(T, scope, 'actor', dto as never);
    expect((withNaturalKeyLock as jest.Mock).mock.calls[0].slice(1, 3)).toEqual(
      ['finance-due-policies', [T, S]],
    );
    expect(tx.finance_due_policies.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      intent_id: 'intent-1',
      organization_id: { in: [S] },
    });
    expect(tx.finance_due_policies.updateMany).not.toHaveBeenCalled();
    const data = tx.finance_due_policies.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      organization_id: S,
      version: 1,
      status: 'current',
      supersedes_id: null,
      fairness_rule_ref: 'fair',
      partial_value_rule_ref: null,
      allowed_consequences: ['a_first', 'reminder'],
      approval_reference: 'ref-1',
      semantic_digest: digestOf(dto),
      created_by: 'actor',
    });
    expect(data.policy_key).toBe(data.id);
    expect(writeFinanceCollectionAudit).toHaveBeenCalledWith(
      tx,
      {
        tenantId: T,
        actorId: 'actor',
        resourceType: 'FinanceDuePolicy',
        resourceId: data.id,
        action: 'finance.due_policy.recorded',
      },
      {
        organizationId: dto.organization_id,
        operation: 'finance.due_policy.record',
        intentId: dto.intent_id,
      },
    );
    expect(res.missing_decisions).toEqual(['partial_value']);
  });

  it('supersedes the current version by compare-and-set and links the new one', async () => {
    const { svc, tx } = build();
    const d = { ...dto, expected_version: 1 };
    tx.finance_due_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(rowOf());
    tx.finance_due_policies.updateMany.mockResolvedValue({ count: 1 });
    tx.finance_due_policies.create.mockImplementation(({ data }: any) =>
      Promise.resolve(rowOf({ id: data.id, version: data.version })),
    );
    await svc.record(T, scope, 'actor', d as never);
    expect(tx.finance_due_policies.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'p1',
        tenant_id: T,
        organization_id: S,
        status: 'current',
        version: 1,
      },
      data: expect.objectContaining({
        status: 'superseded',
        superseded_by: 'actor',
      }),
    });
    expect(tx.finance_due_policies.create.mock.calls[0][0].data).toMatchObject({
      version: 2,
      policy_key: 'key-1',
      supersedes_id: 'p1',
    });
  });

  it('returns the stored policy on an exact replay and writes nothing', async () => {
    const { svc, tx } = build();
    tx.finance_due_policies.findFirst.mockResolvedValueOnce(rowOf());
    const res = await svc.record(T, scope, 'actor', dto as never);
    expect(res.id).toBe('p1');
    expect(tx.finance_due_policies.create).not.toHaveBeenCalled();
    expect(writeFinanceCollectionAudit).not.toHaveBeenCalled();
  });

  it('refuses an intent id replayed with different content', async () => {
    const { svc, tx } = build();
    tx.finance_due_policies.findFirst.mockResolvedValueOnce(
      rowOf({ semantic_digest: 'other' }),
    );
    await expect(
      svc.record(T, scope, 'actor', dto as never),
    ).rejects.toMatchObject({ status: 409 });
    expect(tx.finance_due_policies.create).not.toHaveBeenCalled();
  });

  it.each([
    [undefined, 1],
    [2, 1],
    [1, undefined],
  ])(
    'refuses a stale expected version (expected %s, current %s)',
    async (expected, current) => {
      const { svc, tx } = build();
      tx.finance_due_policies.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(
          current === undefined ? null : rowOf({ version: current }),
        );
      await expect(
        svc.record(T, scope, 'actor', {
          ...dto,
          expected_version: expected,
        } as never),
      ).rejects.toMatchObject({
        code: ErrorCode.FINANCE_DUE_POLICY_VERSION_CONFLICT,
      });
      expect(tx.finance_due_policies.create).not.toHaveBeenCalled();
    },
  );

  it('fails closed when the compare-and-set retire loses a race', async () => {
    const { svc, tx } = build();
    tx.finance_due_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(rowOf());
    tx.finance_due_policies.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      svc.record(T, scope, 'actor', { ...dto, expected_version: 1 } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_DUE_POLICY_VERSION_CONFLICT,
    });
    expect(tx.finance_due_policies.create).not.toHaveBeenCalled();
    expect(writeFinanceCollectionAudit).not.toHaveBeenCalled();
  });
});

describe('FinanceDuePolicyService reads', () => {
  it('returns the current policy of an in-scope school, or null', async () => {
    const { svc, tx } = build();
    tx.finance_due_policies.findFirst
      .mockResolvedValueOnce(rowOf())
      .mockResolvedValueOnce(null);
    await expect(svc.current(T, scope, S)).resolves.toMatchObject({
      policy: { id: 'p1' },
    });
    await expect(svc.current(T, scope, S)).resolves.toEqual({ policy: null });
    expect(tx.finance_due_policies.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: S,
      status: 'current',
    });
  });

  it('refuses reading another school current policy', async () => {
    const { svc, tx } = build();
    await expect(svc.current(T, scope, 'other')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.finance_due_policies.findFirst).not.toHaveBeenCalled();
  });

  it('evaluates only invoices inside the actor schools', async () => {
    const tx: any = {
      invoices: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const svc = new FinanceDuePolicyService(tx);
    await expect(svc.evaluate(T, scope, 'inv-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.invoices.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: T,
      organization_id: { in: [S] },
    });
  });
});
