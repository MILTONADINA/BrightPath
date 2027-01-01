import { schoolsHolding } from '../auth/role-grants/school-capability-schools.helper';
import { ProviderCallbackReconciliationService } from './provider-callback-reconciliation.service';

jest.mock('../auth/role-grants/school-capability-schools.helper', () => ({
  schoolsHolding: jest.fn(),
}));

const held = jest.mocked(schoolsHolding);

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const RECEIPT = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';
const receivedAt = new Date('2026-11-10T01:02:03Z');
const schoolScope = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: INTENT,
    outcome: 'RESOLVED',
    base_version: 3,
    reason: 'verified',
    ...over,
  }) as never;

function build() {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([]),
    provider_callback_reconciliations: {
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({}),
      count: jest.fn().mockResolvedValue(2),
    },
    provider_callback_receipts: {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((run: (t: typeof tx) => unknown) => run(tx)),
  };
  return {
    tx,
    prisma,
    service: new ProviderCallbackReconciliationService(prisma as never),
  };
}

describe('ProviderCallbackReconciliationService', () => {
  beforeEach(() => held.mockReset().mockResolvedValue([SCHOOL]));

  it('reaches nothing when the admitted school set is empty', async () => {
    const { service, prisma } = build();
    prisma.provider_callback_receipts.findFirst.mockResolvedValue(null);
    const none = { tenantWide: false, organizationIds: [] };
    await expect(service.getReceipt(TENANT, none, RECEIPT)).rejects.toThrow(
      'Receipt not found',
    );
    expect(
      prisma.provider_callback_receipts.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: RECEIPT,
      tenant_id: TENANT,
      organization_id: { in: [] },
    });
  });

  describe('getReceipt', () => {
    it('reads receipt and open reconciliations under tenant + school predicates', async () => {
      const { service, prisma } = build();
      prisma.provider_callback_receipts.findFirst.mockResolvedValue({
        id: RECEIPT,
        received_at: receivedAt,
        version: 3,
      });
      const out = await service.getReceipt(TENANT, schoolScope, RECEIPT);
      expect(prisma.provider_callback_receipts.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: RECEIPT,
            tenant_id: TENANT,
            organization_id: { in: [SCHOOL] },
          },
        }),
      );
      expect(
        prisma.provider_callback_reconciliations.count,
      ).toHaveBeenCalledWith({
        where: {
          receipt_id: RECEIPT,
          tenant_id: TENANT,
          outcome: null,
          organization_id: { in: [SCHOOL] },
        },
      });
      expect(out).toMatchObject({
        received_at: '2026-11-10T01:02:03.000Z',
        open_reconciliations: 2,
      });
    });

    it('is 404 for a receipt outside the caller scope', async () => {
      const { service, prisma } = build();
      prisma.provider_callback_receipts.findFirst.mockResolvedValue(null);
      await expect(
        service.getReceipt(TENANT, schoolScope, RECEIPT),
      ).rejects.toMatchObject({
        message: 'Receipt not found',
      });
      expect(
        prisma.provider_callback_reconciliations.count,
      ).not.toHaveBeenCalled();
    });

    it('adds no school predicate for a tenant-wide caller', async () => {
      const { service, prisma } = build();
      prisma.provider_callback_receipts.findFirst.mockResolvedValue({
        id: RECEIPT,
        received_at: receivedAt,
      });
      await service.getReceipt(
        TENANT,
        { tenantWide: true, organizationIds: [] },
        RECEIPT,
      );
      expect(
        prisma.provider_callback_receipts.findFirst.mock.calls[0][0].where,
      ).toEqual({
        id: RECEIPT,
        tenant_id: TENANT,
      });
    });
  });

  describe('reconcile', () => {
    const receipt = (over: Record<string, unknown> = {}) => ({
      id: RECEIPT,
      state: 'CONFLICT',
      version: 3,
      organization_id: SCHOOL,
      received_at: receivedAt,
      ...over,
    });

    it('records the operator outcome with a CAS on version, closes open rows, creates and audits', async () => {
      const { service, tx } = build();
      tx.provider_callback_receipts.findFirst.mockResolvedValue(receipt());
      const out = await service.reconcile(
        TENANT,
        ACTOR,
        RECEIPT,
        dto(),
        schoolScope,
      );
      expect(tx.provider_callback_receipts.updateMany).toHaveBeenCalledWith({
        where: {
          id: RECEIPT,
          tenant_id: TENANT,
          version: 3,
          organization_id: { in: [SCHOOL] },
        },
        data: { state: 'RESOLVED', version: { increment: 1 } },
      });
      expect(
        tx.provider_callback_reconciliations.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          receipt_id: RECEIPT,
          tenant_id: TENANT,
          outcome: null,
          organization_id: { in: [SCHOOL] },
        },
        data: { outcome: 'RESOLVED', actor_id: ACTOR },
      });
      expect(
        tx.provider_callback_reconciliations.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        receipt_id: RECEIPT,
        kind: 'OPERATOR',
        intent_id: INTENT,
        actor_id: ACTOR,
      });
      expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: ACTOR,
        action: 'provider.callback.reconciled',
        changes: { outcome: 'RESOLVED', base_version: 3 },
      });
      expect(out.received_at).toBe('2026-11-10T01:02:03.000Z');
    });

    it('replays the same intent and outcome by re-reading, with no second write', async () => {
      const { service, tx } = build();
      tx.provider_callback_reconciliations.findFirst.mockResolvedValue({
        receipt_id: RECEIPT,
        outcome: 'RESOLVED',
        actor_id: ACTOR,
        reason: 'verified',
      });
      tx.provider_callback_receipts.findFirst.mockResolvedValue(receipt());
      await service.reconcile(TENANT, ACTOR, RECEIPT, dto(), schoolScope);
      expect(
        tx.provider_callback_reconciliations.findFirst.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        intent_id: INTENT,
        organization_id: { in: [SCHOOL] },
      });
      expect(tx.provider_callback_receipts.updateMany).not.toHaveBeenCalled();
      expect(
        tx.provider_callback_reconciliations.create,
      ).not.toHaveBeenCalled();
    });

    it.each([
      ['another receipt', { receipt_id: 'other' }],
      ['another outcome', { outcome: 'REJECTED' }],
      ['another person', { actor_id: 'other' }],
      ['another reason', { reason: 'something else' }],
    ])('rejects an intent already bound to %s', async (_n, over) => {
      const { service, tx } = build();
      tx.provider_callback_reconciliations.findFirst.mockResolvedValue({
        receipt_id: RECEIPT,
        outcome: 'RESOLVED',
        actor_id: ACTOR,
        reason: 'verified',
        ...over,
      });
      await expect(
        service.reconcile(TENANT, ACTOR, RECEIPT, dto(), schoolScope),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
        provenNoEffect: true,
      });
      expect(tx.provider_callback_receipts.updateMany).not.toHaveBeenCalled();
    });

    it('is 404 for a receipt outside scope', async () => {
      const { service, tx } = build();
      tx.provider_callback_receipts.findFirst.mockResolvedValue(null);
      await expect(
        service.reconcile(TENANT, ACTOR, RECEIPT, dto(), schoolScope),
      ).rejects.toMatchObject({
        message: 'Receipt not found',
        provenNoEffect: true,
      });
    });

    it('reads the grant again under the receipt lock and writes nothing once it is gone', async () => {
      const { service, tx } = build();
      held.mockResolvedValue([]);
      await expect(
        service.reconcile(TENANT, ACTOR, RECEIPT, dto(), schoolScope),
      ).rejects.toMatchObject({ status: 403, provenNoEffect: true });
      expect(held.mock.calls[0][4]).toBe(tx);
      expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        held.mock.invocationCallOrder[0],
      );
      // Not even a stored answer is read.
      expect(
        tx.provider_callback_reconciliations.findFirst,
      ).not.toHaveBeenCalled();
      expect(tx.provider_callback_receipts.updateMany).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });

    it.each([
      ['a stale base version', { version: 4 }],
      ['a terminal state', { state: 'RESOLVED' }],
    ])('refuses %s without writing', async (_n, over) => {
      const { service, tx } = build();
      tx.provider_callback_receipts.findFirst.mockResolvedValue(receipt(over));
      await expect(
        service.reconcile(TENANT, ACTOR, RECEIPT, dto(), schoolScope),
      ).rejects.toMatchObject({
        code: 'PROVIDER.CALLBACK.RECEIPT_STALE',
        provenNoEffect: true,
      });
      expect(tx.provider_callback_receipts.updateMany).not.toHaveBeenCalled();
    });

    it('refuses when the version CAS loses the race and writes nothing further', async () => {
      const { service, tx } = build();
      tx.provider_callback_receipts.findFirst.mockResolvedValue(receipt());
      tx.provider_callback_receipts.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.reconcile(TENANT, ACTOR, RECEIPT, dto(), schoolScope),
      ).rejects.toMatchObject({
        code: 'PROVIDER.CALLBACK.RECEIPT_STALE',
      });
      expect(
        tx.provider_callback_reconciliations.create,
      ).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    });
  });
});
