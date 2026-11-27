import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RECORD_BOUNDARY_OPERATIONS as OPS } from '../../common/capabilities/record-boundaries.capabilities';
import { recordIntentDigest } from '../record-boundary-common.helper';
import {
  approveWriteoff,
  listWriteoffs,
  prepareWriteoff,
} from './finance-writeoff-write.helper';
import * as headroom from './finance-writeoff-headroom.helper';
import * as policy from './finance-writeoff-policy.helper';

jest.mock('./finance-writeoff-headroom.helper');
jest.mock('./finance-writeoff-policy.helper');

const T = 't';
const O = 'org-1';
const ACTOR = 'approver';
const scope = { tenantWide: false, organizationIds: [O] } as never;
const D = (n: string) => new Prisma.Decimal(n);

const row = (over: Record<string, unknown> = {}) => ({
  id: 'w1',
  tenant_id: T,
  organization_id: O,
  invoice_id: 'inv',
  student_id: 's',
  currency: 'KES',
  amount: D('10'),
  reason: 'r',
  policy_version_id: 'pv1',
  basis_total_amount: D('100'),
  basis_amount_paid: D('30'),
  prepared_by: 'preparer',
  prepared_at: new Date('2026-01-01T00:00:00Z'),
  request_digest: 'd',
  ...over,
});
const obligation = {
  invoiceId: 'inv',
  studentId: 's',
  organizationId: O,
  currency: 'KES',
  totalAmount: D('100'),
  amountPaid: D('30'),
  status: 'sent',
};
const mkTx = () => ({
  finance_writeoffs: {
    findFirst: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn(),
  },
  finance_writeoff_approvals: { findFirst: jest.fn(), create: jest.fn() },
  audit_logs: { create: jest.fn() },
});

beforeEach(() => {
  jest.resetAllMocks();
  (headroom.lockWriteoffObligation as jest.Mock).mockResolvedValue(obligation);
  (headroom.writeoffHeadroom as jest.Mock).mockResolvedValue(D('70'));
  (policy.resolveApprovedWriteoffPolicy as jest.Mock).mockResolvedValue({});
  (policy.assertWriteoffWithinPolicy as jest.Mock).mockReturnValue({
    policyVersionId: 'pv1',
  });
});

const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as DomainException).getResponse() as { code: string };
  }
  return null;
};

const prepDto = {
  invoice_id: 'inv',
  amount: '10',
  currency: 'KES',
  reason: 'r',
  expected_amount_paid: '30',
  intent_id: 'i1',
} as never;

describe('prepareWriteoff', () => {
  it('replays a prior intent within scope', async () => {
    const tx = mkTx();
    const digest = recordIntentDigest(OPS.WRITEOFF_PREPARE, prepDto);
    tx.finance_writeoffs.findFirst.mockResolvedValue(
      row({ request_digest: digest }),
    );
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue({
      approved_by: 'a',
      approved_at: new Date('2026-02-01T00:00:00Z'),
    });
    const res = await prepareWriteoff(tx as never, 'p', T, scope, prepDto);
    expect(res).toMatchObject({
      id: 'w1',
      state: 'APPROVED',
      approved_by: 'a',
      amount: '10.00',
    });
    expect(tx.finance_writeoffs.create).not.toHaveBeenCalled();
  });

  it('hides a prior intent from another school and rejects a changed request', async () => {
    const tx = mkTx();
    tx.finance_writeoffs.findFirst.mockResolvedValue(
      row({ organization_id: 'other' }),
    );
    expect(
      await codeOf(prepareWriteoff(tx as never, 'p', T, scope, prepDto)),
    ).not.toBeNull();
    tx.finance_writeoffs.findFirst.mockResolvedValue(
      row({ request_digest: 'different' }),
    );
    expect(
      await codeOf(prepareWriteoff(tx as never, 'p', T, scope, prepDto)),
    ).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('creates a prepared write-off bound to the obligation and audits it', async () => {
    const tx = mkTx();
    tx.finance_writeoffs.findFirst.mockResolvedValue(null);
    tx.finance_writeoffs.create.mockResolvedValue(row());
    const res = await prepareWriteoff(tx as never, 'p', T, scope, prepDto);
    expect(res.state).toBe('PREPARED');
    expect(tx.finance_writeoffs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      organization_id: O,
      invoice_id: 'inv',
      prepared_by: 'p',
      policy_version_id: 'pv1',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: T,
      school_id: O,
      action: 'FINANCE_WRITEOFF_PREPARE',
    });
  });
});

describe('approveWriteoff', () => {
  const dto = { intent_id: 'i2' } as never;
  const digest = () =>
    recordIntentDigest(OPS.WRITEOFF_APPROVE, dto, { writeoffId: 'w1' });

  it('replays a prior approval intent', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst
      .mockResolvedValueOnce({ writeoff_id: 'w1', request_digest: digest() })
      .mockResolvedValueOnce({
        approved_by: ACTOR,
        approved_at: new Date('2026-02-01T00:00:00Z'),
      });
    tx.finance_writeoffs.findFirst.mockResolvedValue(row());
    const res = await approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto);
    expect(res.state).toBe('APPROVED');
    expect(tx.finance_writeoffs.findFirst.mock.calls[0][0].where).toMatchObject(
      { id: 'w1', tenant_id: T },
    );
  });

  it('rejects a replayed intent with a different effect', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst.mockResolvedValueOnce({
      writeoff_id: 'w1',
      request_digest: 'x',
    });
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('requires a different approver from the preparer', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    tx.finance_writeoffs.findFirst.mockResolvedValue(
      row({ prepared_by: ACTOR }),
    );
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).toMatchObject({
      code: ErrorCode.FINANCE_WRITEOFF_SEPARATION_REQUIRED,
    });
  });

  it('hides a write-off that is absent or in another school', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    tx.finance_writeoffs.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).not.toBeNull();
    tx.finance_writeoffs.findFirst.mockResolvedValue(
      row({ organization_id: 'other' }),
    );
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).not.toBeNull();
  });

  it('refuses a second decision', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ approved_by: 'z', approved_at: new Date() });
    tx.finance_writeoffs.findFirst.mockResolvedValue(row());
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).toMatchObject({
      code: ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
    });
  });

  it('hides an obligation that moved to another school', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    tx.finance_writeoffs.findFirst.mockResolvedValue(row());
    (headroom.lockWriteoffObligation as jest.Mock).mockResolvedValue({
      ...obligation,
      organizationId: 'other',
    });
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).not.toBeNull();
    expect(tx.finance_writeoff_approvals.create).not.toHaveBeenCalled();
  });

  it('refuses when the policy version changed', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    tx.finance_writeoffs.findFirst.mockResolvedValue(
      row({ policy_version_id: 'old' }),
    );
    expect(
      await codeOf(approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto)),
    ).toMatchObject({
      code: ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
    });
  });

  it('approves, audits, and maps a lost race to a state conflict', async () => {
    const tx = mkTx();
    tx.finance_writeoff_approvals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        approved_by: ACTOR,
        approved_at: new Date('2026-02-01T00:00:00Z'),
      });
    tx.finance_writeoffs.findFirst.mockResolvedValue(row());
    const res = await approveWriteoff(tx as never, ACTOR, T, scope, 'w1', dto);
    expect(res).toMatchObject({ state: 'APPROVED', approved_by: ACTOR });
    expect(
      tx.finance_writeoff_approvals.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: T, organization_id: O, approved_by: ACTOR });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'FINANCE_WRITEOFF_APPROVE',
    );

    const tx2 = mkTx();
    tx2.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    tx2.finance_writeoffs.findFirst.mockResolvedValue(row());
    tx2.finance_writeoff_approvals.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    expect(
      await codeOf(approveWriteoff(tx2 as never, ACTOR, T, scope, 'w1', dto)),
    ).toMatchObject({
      code: ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
    });
    const tx3 = mkTx();
    tx3.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    tx3.finance_writeoffs.findFirst.mockResolvedValue(row());
    const boom = new Error('boom');
    tx3.finance_writeoff_approvals.create.mockRejectedValue(boom);
    await expect(
      approveWriteoff(tx3 as never, ACTOR, T, scope, 'w1', dto),
    ).rejects.toBe(boom);
  });
});

describe('listWriteoffs', () => {
  it('pages with a cursor, scoped to tenant and the actor leaf schools', async () => {
    const tx = mkTx();
    tx.finance_writeoffs.findMany.mockResolvedValue([
      row({ id: 'a' }),
      row({ id: 'b' }),
    ]);
    tx.finance_writeoff_approvals.findFirst.mockResolvedValue(null);
    const res = await listWriteoffs(tx as never, T, scope, 'inv', 'cur', 1);
    expect(res.nextCursor).toBe('a');
    expect(res.data).toHaveLength(1);
    const arg = tx.finance_writeoffs.findMany.mock.calls[0][0];
    expect(arg).toMatchObject({ take: 2, cursor: { id: 'cur' }, skip: 1 });
    expect(arg.where).toEqual({
      tenant_id: T,
      organization_id: { in: [O] },
      invoice_id: 'inv',
    });
  });

  it('returns an empty school list for a tenant-wide scope and no next cursor', async () => {
    const tx = mkTx();
    tx.finance_writeoffs.findMany.mockResolvedValue([]);
    const res = await listWriteoffs(
      tx as never,
      T,
      { tenantWide: true, organizationIds: [O] } as never,
      'inv',
      undefined,
      5,
    );
    expect(res).toEqual({ data: [], nextCursor: null });
    expect(
      tx.finance_writeoffs.findMany.mock.calls[0][0].where.organization_id,
    ).toEqual({ in: [] });
    expect(
      tx.finance_writeoffs.findMany.mock.calls[0][0].cursor,
    ).toBeUndefined();
  });
});
