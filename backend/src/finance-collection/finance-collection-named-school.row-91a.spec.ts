import { NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import { FinanceCollectionCapabilityGuard } from './finance-collection-capability.guard';
import { FinanceDuePolicyService } from './due-policy/finance-due-policy.service';
import type { FinanceDuePolicyRecordDto } from './due-policy/finance-due-policy.dto';
import { FinanceFeeItemService } from './fee-policy/finance-fee-item.service';
import type {
  FinanceFeeItemCreateDto,
  FinanceFeeItemSupersedeDto,
} from './fee-policy/finance-fee-item.dto';
import { FinanceLedgerReadModelService } from './ledger/ledger-read-model.service';

// INV-TENANCY-002 / ADR-006 (triage row 91a): the finance-collection capability
// guard DERIVES the request scope from the grants (the existing FR-001 spec
// proves it ignores every client-supplied school). The handlers that accept a
// client-named school each refuse (or intersect to nothing) a sibling that the
// scope does not contain, before any database read or write. One case per
// handler that names a school: due-policy record and current, fee-item create,
// supersede and list, and the ledger reconciliation read.
const TENANT = '11111111-1111-4111-8111-111111111111';
const GRANTED = '22222222-2222-4222-8222-222222222222';
const SIBLING = '23232323-2323-4323-8323-232323232323';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SCOPE = { tenantWide: false, organizationIds: [GRANTED] };

function untouchedPrisma() {
  const never = () =>
    jest.fn(() => {
      throw new Error('database touched before refusal');
    });
  return {
    $transaction: never(),
    $executeRaw: never(),
    $queryRaw: never(),
    finance_due_policies: { findFirst: never(), create: never() },
    finance_fee_items: { findFirst: never(), create: never() },
  };
}

function expectUntouched(prisma: ReturnType<typeof untouchedPrisma>) {
  expect(prisma.$transaction).not.toHaveBeenCalled();
  expect(prisma.$executeRaw).not.toHaveBeenCalled();
  expect(prisma.$queryRaw).not.toHaveBeenCalled();
  expect(prisma.finance_due_policies.findFirst).not.toHaveBeenCalled();
  expect(prisma.finance_due_policies.create).not.toHaveBeenCalled();
  expect(prisma.finance_fee_items.findFirst).not.toHaveBeenCalled();
  expect(prisma.finance_fee_items.create).not.toHaveBeenCalled();
}

const feeTerms = {
  intent_id: '77777777-7777-4777-8777-777777777777',
  organization_id: SIBLING,
  academic_year_id: '33333333-3333-4333-8333-333333333333',
  cohort_grade_level_id: '44444444-4444-4444-8444-444444444444',
  name: 'Tuition',
  category: 'tuition',
  amount: '1500.00',
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 5,
};

describe('finance-collection handlers refuse a client-named sibling school (row 91a)', () => {
  it('the guard derives scope from grants whatever school the request names', async () => {
    const capability = {
      organizationsWith: jest.fn().mockResolvedValue([GRANTED]),
    };
    const guard = new FinanceCollectionCapabilityGuard(
      new Reflector(),
      capability as never,
    );
    const req: Record<string, unknown> = {
      user: { tenant_id: TENANT, sub: ACTOR },
      query: { organization_id: SIBLING },
      body: { organization_id: SIBLING },
    };
    class Ctl {
      handle(): void {}
    }
    Reflect.defineMetadata(
      'financeCollectionCapability',
      'finance.adjustment.read',
      Ctl.prototype.handle,
    );
    await expect(
      guard.canActivate({
        getClass: () => Ctl,
        getHandler: () => Ctl.prototype.handle,
        switchToHttp: () => ({ getRequest: () => req }),
      } as never),
    ).resolves.toBe(true);
    expect(req.organizationScope).toEqual(SCOPE);
  });

  it('due-policy record refuses a sibling school before any database call', async () => {
    const prisma = untouchedPrisma();
    const service = new FinanceDuePolicyService(
      prisma as unknown as PrismaService,
    );
    const dto = {
      intent_id: feeTerms.intent_id,
      organization_id: SIBLING,
      allowed_consequences: [],
      approval_reference: 'ref',
    } as FinanceDuePolicyRecordDto;
    const outcome = await Promise.resolve()
      .then(() => service.record(TENANT, SCOPE, ACTOR, dto))
      .then(
        () => 'resolved',
        (error: unknown) => error,
      );
    expect(outcome).toBeInstanceOf(NotFoundException);
    expectUntouched(prisma);
  });

  it('due-policy current refuses a sibling school before any database call', async () => {
    const prisma = untouchedPrisma();
    const service = new FinanceDuePolicyService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.current(TENANT, SCOPE, SIBLING),
    ).rejects.toBeInstanceOf(NotFoundException);
    expectUntouched(prisma);
  });

  it('fee-item create refuses a sibling school before any database call', async () => {
    const prisma = untouchedPrisma();
    const service = new FinanceFeeItemService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.create(TENANT, SCOPE, ACTOR, feeTerms as FinanceFeeItemCreateDto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expectUntouched(prisma);
  });

  it('fee-item supersede refuses a sibling school before any database call', async () => {
    const prisma = untouchedPrisma();
    const service = new FinanceFeeItemService(
      prisma as unknown as PrismaService,
    );
    const dto = {
      ...feeTerms,
      expected_version: 1,
    } as FinanceFeeItemSupersedeDto;
    await expect(
      service.supersede(
        '99999999-9999-4999-8999-999999999999',
        TENANT,
        SCOPE,
        ACTOR,
        dto,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expectUntouched(prisma);
  });

  it('fee-item list narrows a sibling school to an empty school set', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new FinanceFeeItemService({
      finance_fee_items: { findMany },
    } as unknown as PrismaService);
    await service.list(TENANT, SCOPE, { organization_id: SIBLING });
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [] },
    });
  });

  it('ledger reconciliation refuses a sibling school before any aggregate', async () => {
    const groupBy = jest.fn();
    const tx = {
      collection_settlements: { groupBy },
      ledger_allocations: { groupBy },
      ledger_adjustments: { groupBy },
    };
    const service = new FinanceLedgerReadModelService({
      $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService);
    await expect(
      service.reconciliation(TENANT, SCOPE, { organization_id: SIBLING }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(groupBy).not.toHaveBeenCalled();
  });
});
