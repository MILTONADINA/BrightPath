/**
 * PREFLIGHT G5.2 (client: `apps/portal` g52-settlement-receipt.test.tsx asserts
 * the same intent id on the wire). Backend single effect for
 * POST /finance/settlements/manual: a lost response is retried with the same
 * intent, and that retry must record exactly one settlement fact, returning the
 * original on replay. Scope and projection helpers are mocked; the database is
 * simulated by one stored row that a replay of the same intent can see.
 */
jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-adjustments-scope.helper', () => ({
  ...jest.requireActual('./finance-adjustments-scope.helper'),
  assertLearnerInLeaf: jest.fn().mockResolvedValue(undefined),
  assertPayerForLearner: jest.fn().mockResolvedValue(undefined),
  assertObligationMatches: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-settlement-projection.helper', () => ({
  ...jest.requireActual('./finance-settlement-projection.helper'),
  writeManualCollectionFact: jest.fn().mockResolvedValue(undefined),
}));

import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { FinanceSettlementsService } from './finance-settlements.service';
import {
  FinanceAdjustmentsRecordSettlementDto,
  SETTLEMENT_NAMESPACE,
} from './dto/finance-adjustments-settlement.dto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  financeAdmissionSnapshot,
  financeFenceFixture,
} from './finance-effect-fence.spec-helper';

const P: FinanceAdjustmentsPrincipal = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'recorder',
  operationId: 'op',
};
// SEC-038: the settlement effect is fenced on an admission-time authority snapshot.
const ADMITTED: FinanceAdjustmentsPrincipal = {
  ...P,
  operationId: 'finance.settlement.record_manual',
  authoritySnapshot: financeAdmissionSnapshot(P),
};

const dto = (over: Partial<FinanceAdjustmentsRecordSettlementDto> = {}) =>
  Object.assign(
    new FinanceAdjustmentsRecordSettlementDto(),
    {
      kind: 'cash',
      reference_namespace: SETTLEMENT_NAMESPACE.cash,
      reference: 'RCPT-0042',
      student_id: 'stu-1',
      payer_ref: 'pay-1',
      captured_on: '2026-11-10',
      amount: '15.00',
      currency: 'USD',
      custody_evidence_ref: 'CASHBOOK-12',
      custody_holder_id: 'holder-1',
      intent_id: 'i1',
    },
    over,
  );

async function build() {
  let stored: Record<string, unknown> | null = null;
  const create = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      stored = {
        id: 's1',
        proposed_obligation_id: null,
        created_at: new Date(0),
        ...data,
      };
      return stored;
    },
  );
  const findFirst = jest.fn(
    async ({ where }: { where: { intent_id: string } }) =>
      stored && stored.intent_id === where.intent_id ? stored : null,
  );
  const tx = {
    ...financeFenceFixture(ADMITTED),
    ledger_settlements: { create },
    staff: { findMany: jest.fn().mockResolvedValue([{ id: 'holder-1' }]) },
  };
  const prisma = {
    ledger_settlements: { findFirst },
    collection_settlements: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  // The service is resolved through Nest so the Prisma double needs no cast.
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceSettlementsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { create, svc: moduleRef.get(FinanceSettlementsService) };
}

describe('G5.2 manual settlement route: one effect per intent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('a retry with the same intent replays the first settlement and records no second one', async () => {
    const { create, svc } = await build();
    const first = await svc.record(ADMITTED, dto());
    const second = await svc.record(ADMITTED, dto());

    expect(create).toHaveBeenCalledTimes(1);
    expect(first.replayed).toBe(false);
    expect(second).toEqual(
      expect.objectContaining({ id: first.id, replayed: true }),
    );
  });

  it('the same intent with a different amount is refused and records nothing more', async () => {
    const { create, svc } = await build();
    await svc.record(ADMITTED, dto());

    await expect(
      svc.record(ADMITTED, dto({ amount: '20.00' })),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_INTENT_REUSED,
    });
    expect(create).toHaveBeenCalledTimes(1);
  });
});
