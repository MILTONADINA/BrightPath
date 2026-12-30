import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { resetPurposeKeysForTest } from '../../common/purpose-keys.helper';
import {
  claimAdjustmentDecision,
  findAdjustmentByIntent,
  listAdjustments,
  loadAdjustment,
  toAdjustmentResponse,
} from './ledger-adjustment.helper';

const scope = { tenantWide: false, organizationIds: ['s1'] };
const row = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  tenant_id: 't1',
  organization_id: 's1',
  kind: 'credit',
  origin: 'manual',
  obligation_id: 'o1',
  settlement_id: null,
  amount: new Prisma.Decimal('12.5'),
  currency: 'KES',
  status: 'requested',
  correction_of: null,
  version: 3,
  ...over,
});

describe('toAdjustmentResponse', () => {
  it('formats money to two decimals and never presents an adjustment as a payment', () => {
    expect(toAdjustmentResponse(row('a'))).toEqual({
      id: 'a',
      kind: 'credit',
      origin: 'manual',
      obligation_id: 'o1',
      settlement_id: null,
      amount: '12.50',
      currency: 'KES',
      status: 'requested',
      correction_of: null,
      version: 3,
      is_payment: false,
    });
    expect(toAdjustmentResponse(row('b', { amount: '7' })).amount).toBe('7.00');
  });
});

describe('scoped lookups', () => {
  it('findAdjustmentByIntent predicates tenant, intent and the caller schools', async () => {
    const tx = {
      ledger_adjustments: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await findAdjustmentByIntent(tx as never, 't1', scope, 'i1');
    expect(tx.ledger_adjustments.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      intent_id: 'i1',
      organization_id: { in: ['s1'] },
    });
  });

  it('loadAdjustment returns the row, scoped by tenant, kind and schools; otherwise not found', async () => {
    const tx = {
      ledger_adjustments: { findFirst: jest.fn().mockResolvedValue(row('a')) },
    };
    await expect(
      loadAdjustment(tx as never, 't1', scope, 'a', 'credit'),
    ).resolves.toMatchObject({ id: 'a' });
    expect(tx.ledger_adjustments.findFirst.mock.calls[0][0].where).toEqual({
      id: 'a',
      tenant_id: 't1',
      kind: 'credit',
      organization_id: { in: ['s1'] },
    });
    tx.ledger_adjustments.findFirst.mockResolvedValue(null);
    await expect(
      loadAdjustment(tx as never, 't1', scope, 'a', 'reversal'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('claimAdjustmentDecision', () => {
  const args = {
    status: 'applied' as const,
    approverId: 'ap1',
    decisionIntentId: 'di1',
    decisionDigest: 'dd1',
  };

  it('is a compare-and-set on status and version, returning the advanced row', async () => {
    const tx = {
      ledger_adjustments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const base = row('a') as never;
    const out = await claimAdjustmentDecision(tx as never, base, args);
    expect(tx.ledger_adjustments.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        id: 'a',
        tenant_id: 't1',
        organization_id: 's1',
        status: 'requested',
        version: 3,
      },
      data: {
        status: 'applied',
        approved_by: 'ap1',
        decision_intent_id: 'di1',
        decision_digest: 'dd1',
        version: { increment: 1 },
      },
    });
    expect(out).toMatchObject({
      id: 'a',
      status: 'applied',
      approved_by: 'ap1',
      version: 4,
      decision_digest: 'dd1',
    });
    expect(out.decided_at).toBeInstanceOf(Date);
    expect(out.amount).toBe((base as any).amount);
  });

  it('refuses when another decision already moved the row', async () => {
    const tx = {
      ledger_adjustments: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    await expect(
      claimAdjustmentDecision(tx as never, row('a') as never, args),
    ).rejects.toThrow(ConflictException);
  });
});

describe('listAdjustments', () => {
  // G4.2: cursors are HMAC-bound under the server-held LIST_CURSOR key.
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'ledger-adjustment-spec-root-0123456789';
    resetPurposeKeysForTest();
  });
  const binding = (kind: 'credit' | 'reversal', status?: string) => ({
    endpoint:
      kind === 'credit' ? 'GET /finance/credits' : 'GET /finance/reversals',
    keyKind: 'id' as const,
    filter: { kind, status },
    tenantId: 't1',
    schoolIds: ['s1'],
  });
  const prismaWith = (rows: unknown[]) => ({
    ledger_adjustments: { findMany: jest.fn().mockResolvedValue(rows) },
  });

  it('scopes to tenant, kind and schools with status and cursor filters, and declares completeness', async () => {
    const p = prismaWith([row('a'), row('b')]);
    const out = await listAdjustments(p as never, 't1', scope, 'credit', {
      limit: 5,
      status: 'applied',
      cursor: encodeListCursor('c0', binding('credit', 'applied')),
    } as never);
    expect(p.ledger_adjustments.findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: 't1',
        kind: 'credit',
        organization_id: { in: ['s1'] },
        status: 'applied',
        id: { gt: 'c0' },
      },
      orderBy: { id: 'asc' },
      take: 6,
    });
    expect(out).toMatchObject({ next_cursor: null, complete: true });
    expect(out.data.map((d) => d.id)).toEqual(['a', 'b']);
  });

  it('reports a next cursor and incompleteness when more rows exist', async () => {
    const p = prismaWith([row('a'), row('b'), row('c')]);
    const out = await listAdjustments(p as never, 't1', scope, 'reversal', {
      limit: 2,
    } as never);
    expect(out.data).toHaveLength(2);
    expect(out).toMatchObject({ complete: false });
    expect(
      decodeListCursorId(out.next_cursor ?? undefined, binding('reversal')),
    ).toBe('b');
    expect(
      p.ledger_adjustments.findMany.mock.calls[0][0].where,
    ).not.toHaveProperty('status');
  });
});
