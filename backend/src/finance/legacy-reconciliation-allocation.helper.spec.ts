import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FinanceLedgerAllocationService } from '../finance-collection/ledger/ledger-allocation.service';
import {
  delegateLegacyAllocation,
  findLegacyPaymentSettlement,
  ledgerAllocationAmount,
  legacyAllocationIntentId,
  type LegacyAllocationRequest,
  type LegacySettlementLookup,
} from './legacy-reconciliation-allocation.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const ACTOR = '20000000-0000-4000-8000-000000000001';
const PAYMENT = '30000000-0000-4000-8000-000000000001';
const INVOICE = '40000000-0000-4000-8000-000000000001';
const SETTLEMENT = '50000000-0000-4000-8000-000000000001';
const SCHOOL = '60000000-0000-4000-8000-000000000001';

const settlementRow = {
  id: SETTLEMENT,
  amount: new Prisma.Decimal('500.00'),
  currency: 'KES',
};

const request: LegacyAllocationRequest = {
  tenantId: TENANT,
  actorId: ACTOR,
  paymentId: PAYMENT,
  obligationId: INVOICE,
  amount: '120.50',
};

type SettlementDelegate = {
  findFirst: jest.Mock;
};
type GraphLookup = {
  get: jest.Mock;
};

function lookup(row: unknown = settlementRow) {
  const delegate: SettlementDelegate = {
    findFirst: jest.fn().mockResolvedValue(row),
  };
  const db: LegacySettlementLookup = { collection_settlements: delegate };
  return { db, findFirst: delegate.findFirst };
}

function graph(args: {
  schools?: string[];
  allocations?: { allocate: jest.Mock };
  capabilityKnown?: boolean;
  allocationsKnown?: boolean;
}) {
  const capability = {
    organizationsWith: jest.fn().mockResolvedValue(args.schools ?? [SCHOOL]),
  };
  const allocations = args.allocations ?? {
    allocate: jest.fn().mockResolvedValue({
      allocations: [],
      settlement: { settlement_id: SETTLEMENT },
      replayed: false,
    }),
  };
  const known: Record<string, unknown> = {};
  if (args.capabilityKnown !== false) {
    known[FinanceCollectionCapabilityService.name] = capability;
  }
  if (args.allocationsKnown !== false) {
    known[FinanceLedgerAllocationService.name] = allocations;
  }
  const moduleRef: GraphLookup = {
    get: jest.fn((token: { name: string }) => {
      const found = known[token.name];
      if (!found) throw new Error('provider not found');
      return found;
    }),
  };
  return { moduleRef, capability, allocations };
}

describe('FR-028 legacy reconciliation/allocation delegation', () => {
  describe('settlement identity', () => {
    it('reads the ledger settlement linked to the legacy payment in the caller schools', async () => {
      const { db, findFirst } = lookup();
      const found = await findLegacyPaymentSettlement(db, {
        tenantId: TENANT,
        paymentId: PAYMENT,
        scope: { tenantWide: false, organizationIds: [SCHOOL] },
      });
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          source_payment_id: PAYMENT,
          organization_id: { in: [SCHOOL] },
        },
        select: { id: true, amount: true, currency: true },
      });
      expect(found).toEqual({
        settlementId: SETTLEMENT,
        amount: new Prisma.Decimal('500.00'),
        currency: 'KES',
      });
    });

    it('returns null when no settlement carries the payment', async () => {
      const { db } = lookup(null);
      await expect(
        findLegacyPaymentSettlement(db, {
          tenantId: TENANT,
          paymentId: PAYMENT,
          scope: { tenantWide: false, organizationIds: [SCHOOL] },
        }),
      ).resolves.toBeNull();
    });
  });

  describe('intent and amount transport', () => {
    const intentArgs = {
      tenantId: TENANT,
      settlementId: SETTLEMENT,
      obligationId: INVOICE,
      amount: '120.50',
    };

    it('derives one stable version-5-shaped intent id per request', () => {
      const first = legacyAllocationIntentId(intentArgs);
      expect(legacyAllocationIntentId(intentArgs)).toBe(first);
      expect(first).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
      expect(
        legacyAllocationIntentId({ ...intentArgs, amount: '120.51' }),
      ).not.toBe(first);
      expect(
        legacyAllocationIntentId({ ...intentArgs, obligationId: SETTLEMENT }),
      ).not.toBe(first);
    });

    it('renders the exact two-decimal transport value', () => {
      expect(ledgerAllocationAmount('500')).toBe('500.00');
      expect(ledgerAllocationAmount(new Prisma.Decimal('120.5'))).toBe(
        '120.50',
      );
    });

    it('refuses a zero and a non-representable amount instead of rounding', () => {
      for (const value of ['0', '-1.00', '10.005']) {
        expect(() => ledgerAllocationAmount(value)).toThrow(DomainException);
        expect(() => ledgerAllocationAmount(value)).toThrow(
          expect.objectContaining({
            code: ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
          }),
        );
      }
    });
  });

  describe('delegation', () => {
    it('refuses with the registered disabled response when no settlement is linked', async () => {
      const { db, findFirst } = lookup(null);
      const { moduleRef, allocations } = graph({});
      let caught: unknown;
      try {
        await delegateLegacyAllocation(db, moduleRef, request);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(DomainException);
      expect((caught as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
      expect((caught as DomainException).getStatus()).toBe(404);
      expect(findFirst).toHaveBeenCalledTimes(1);
      expect(allocations.allocate).not.toHaveBeenCalled();
    });

    it('refuses a caller with no finance.settlement.allocate school before any settlement read', async () => {
      const { db, findFirst } = lookup();
      const { moduleRef, capability, allocations } = graph({ schools: [] });
      await expect(
        delegateLegacyAllocation(db, moduleRef, request),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(capability.organizationsWith).toHaveBeenCalledWith(
        TENANT,
        ACTOR,
        'finance.settlement.allocate',
      );
      expect(findFirst).not.toHaveBeenCalled();
      expect(allocations.allocate).not.toHaveBeenCalled();
    });

    it('refuses when the grant store is not resolvable', async () => {
      const { db, findFirst } = lookup();
      const { moduleRef } = graph({ capabilityKnown: false });
      await expect(
        delegateLegacyAllocation(db, moduleRef, request),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(findFirst).not.toHaveBeenCalled();
    });

    it('refuses when the allocation service is not resolvable', async () => {
      const { db } = lookup();
      const { moduleRef } = graph({ allocationsKnown: false });
      let caught: unknown;
      try {
        await delegateLegacyAllocation(db, moduleRef, request);
      } catch (e) {
        caught = e;
      }
      expect((caught as DomainException).code).toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
    });

    it('requires a tenant and an authenticated actor', async () => {
      const { db } = lookup();
      const { moduleRef } = graph({});
      await expect(
        delegateLegacyAllocation(db, moduleRef, {
          ...request,
          tenantId: '',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        delegateLegacyAllocation(db, moduleRef, { ...request, actorId: '' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('allocates the requested amount on the settlement currency to the named obligation', async () => {
      const { db } = lookup();
      const { moduleRef, allocations } = graph({});
      const result = await delegateLegacyAllocation(db, moduleRef, request);
      expect(result).toEqual({
        allocations: [],
        settlement: { settlement_id: SETTLEMENT },
        replayed: false,
      });
      expect(allocations.allocate).toHaveBeenCalledWith(
        SETTLEMENT,
        TENANT,
        { tenantWide: false, organizationIds: [SCHOOL] },
        ACTOR,
        {
          intent_id: legacyAllocationIntentId({
            tenantId: TENANT,
            settlementId: SETTLEMENT,
            obligationId: INVOICE,
            amount: '120.50',
          }),
          currency: 'KES',
          lines: [{ obligation_id: INVOICE, amount: '120.50' }],
        },
      );
    });

    it('applies the whole settlement amount when the route omits an amount', async () => {
      const { db } = lookup();
      const { moduleRef, allocations } = graph({});
      await delegateLegacyAllocation(db, moduleRef, {
        ...request,
        amount: undefined,
      });
      const dto = allocations.allocate.mock.calls[0][4] as {
        currency: string;
        lines: Array<{ amount: string }>;
      };
      expect(dto.currency).toBe('KES');
      expect(dto.lines[0].amount).toBe('500.00');
    });

    it('writes no invoice, payment, refund or credit row of its own', async () => {
      const invoices = { update: jest.fn(), updateMany: jest.fn() };
      const payments = { update: jest.fn(), updateMany: jest.fn() };
      const db = {
        collection_settlements: {
          findFirst: jest.fn().mockResolvedValue(settlementRow),
        },
        invoices,
        payments,
      };
      const { moduleRef } = graph({});
      await delegateLegacyAllocation(db, moduleRef, request);
      expect(invoices.update).not.toHaveBeenCalled();
      expect(invoices.updateMany).not.toHaveBeenCalled();
      expect(payments.update).not.toHaveBeenCalled();
      expect(payments.updateMany).not.toHaveBeenCalled();
    });
  });
});
