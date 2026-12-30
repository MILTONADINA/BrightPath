/** SEC-119: real canonical writer and both legacy aliases, transaction-local Prisma only. */
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTOR,
  FOREIGN,
  HOLDER,
  LEARNER,
  SCHOOL,
  TENANT,
  assertNoSettlementEffects,
  currentHolder,
  custodyHarness,
  principal,
  settlementDto,
  type CustodyHarness,
  type HolderRow,
} from './finance-settlement-custody-holder.spec-helper';

const caller = { user: { sub: ACTOR, tenant_id: TENANT } };
const payment = {
  receipt_number: 'RCPT-SEC-119',
  student_id: LEARNER,
  amount: '1500.00',
  payment_method: 'cash',
  payment_date: '2026-11-10',
};

const routes = [
  {
    name: 'canonical manual settlement',
    legacy: false,
    record: (h: CustodyHarness) => h.service.record(principal, settlementDto()),
  },
  {
    name: 'legacy /finance/payments',
    legacy: true,
    record: (h: CustodyHarness) =>
      h.legacy.recordCreatePayment(caller, payment),
  },
  {
    name: 'legacy /financial/payments',
    legacy: true,
    record: (h: CustodyHarness) =>
      h.legacy.recordFinancialPayment(caller, {
        ...payment,
        transaction_reference: payment.receipt_number,
      }),
  },
];

const invalid: { name: string; rows: HolderRow[] }[] = [
  { name: 'a UUID with no staff row', rows: [] },
  {
    name: 'staff in another tenant',
    rows: [currentHolder({ tenant_id: FOREIGN })],
  },
  {
    name: 'staff in a sibling school of the same tenant',
    rows: [currentHolder({ organization_id: FOREIGN })],
  },
  {
    name: 'suspended staff',
    rows: [currentHolder({ employment_status: 'suspended' })],
  },
  {
    name: 'terminated staff',
    rows: [currentHolder({ employment_status: 'terminated' })],
  },
  {
    name: 'an unrecognized employment state',
    rows: [currentHolder({ employment_status: 'unknown' })],
  },
  {
    name: 'soft-deleted staff',
    rows: [currentHolder({ deleted_at: new Date('2026-11-09T00:00:00.000Z') })],
  },
  {
    name: 'more than one matching staff row',
    rows: [currentHolder(), currentHolder()],
  },
];

describe.each(routes)('SEC-119 $name', (route) => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(invalid)(
    'refuses $name before every ledger, collection and audit write',
    async ({ rows }) => {
      const h = await custodyHarness(rows);
      await expect(route.record(h)).rejects.toMatchObject({
        code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
        message: 'Not found',
      });
      expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(h.staffRead).toHaveBeenCalledTimes(1);
      assertNoSettlementEffects(h);
      expect(warn).toHaveBeenCalledWith(
        JSON.stringify({
          event: 'finance.custody_holder.denied',
          operationId: principal.operationId,
          code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
        }),
      );
    },
  );

  it.each(['active', 'probation', 'on_leave'])(
    'accepts one current same-school staff member in %s state, storing the staff id, not user id',
    async (employmentStatus) => {
      const h = await custodyHarness([
        currentHolder({ employment_status: employmentStatus }),
      ]);
      const out = await route.record(h);
      expect(out).toMatchObject({
        id: h.ledger[0].id,
        replayed: false,
        money: { amount: '1500.00', amount_minor: '150000', currency: 'KES' },
      });
      expect(h.staffRead).toHaveBeenCalledWith({
        where: {
          ...(route.legacy ? { user_id: ACTOR } : { id: HOLDER }),
          tenant_id: TENANT,
          organization_id: SCHOOL,
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
        take: 2,
      });
      expect(h.ledger).toHaveLength(1);
      expect(h.ledger[0]).toMatchObject({
        custody_holder_id: HOLDER,
        recorded_by: ACTOR,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
      expect(h.collections).toHaveLength(1);
      expect(h.collections[0]).toMatchObject({
        id: out.id,
        amount: new Prisma.Decimal('1500.00'),
        recorded_by: ACTOR,
      });
      expect(h.audits).toHaveLength(1);
      expect(h.audits[0]).toMatchObject({
        action: 'finance.settlement.recorded',
        resource_id: out.id,
        user_id: ACTOR,
      });
      expect(h.events).toEqual([
        'transaction',
        'staff',
        'ledger',
        'collection',
        'audit',
      ]);
      expect(h.outsideStaffRead).not.toHaveBeenCalled();
      expect(warn).not.toHaveBeenCalled();
    },
  );

  it('rechecks membership at the effect boundary, not a pre-transaction read', async () => {
    const rows = [currentHolder()];
    const h = await custodyHarness(rows);
    h.prisma.$transaction.mockImplementationOnce(async (callback) => {
      rows[0].employment_status = 'terminated';
      return callback(h.tx);
    });
    await expect(route.record(h)).rejects.toBeInstanceOf(DomainException);
    assertNoSettlementEffects(h);
  });

  it('propagates a membership read failure without any settlement effect', async () => {
    const h = await custodyHarness([currentHolder()]);
    h.staffRead.mockRejectedValueOnce(new Error('staff read unavailable'));
    await expect(route.record(h)).rejects.toThrow('staff read unavailable');
    assertNoSettlementEffects(h);
  });

  it('replays a committed intent unchanged after later offboarding without new effects', async () => {
    const rows = [currentHolder()];
    const h = await custodyHarness(rows);
    const first = await route.record(h);
    rows[0].employment_status = 'terminated';
    const replay = await route.record(h);
    expect(replay).toEqual({ ...first, replayed: true });
    expect(h.ledger).toHaveLength(1);
    expect(h.collections).toHaveLength(1);
    expect(h.audits).toHaveLength(1);
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(h.staffRead).toHaveBeenCalledTimes(1);
  });
});

describe('SEC-119 distinct staff and user identities', () => {
  it('does not accept a user id in place of the canonical staff id', async () => {
    const h = await custodyHarness([currentHolder()]);
    await expect(
      h.service.record(principal, settlementDto({ custody_holder_id: ACTOR })),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    assertNoSettlementEffects(h);
  });

  it('never falls back from the legacy actor user id to an unrelated staff primary key', async () => {
    const h = await custodyHarness([
      currentHolder({ id: ACTOR, user_id: FOREIGN }),
    ]);
    await expect(
      h.legacy.recordCreatePayment(caller, payment),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    assertNoSettlementEffects(h);
  });
});
