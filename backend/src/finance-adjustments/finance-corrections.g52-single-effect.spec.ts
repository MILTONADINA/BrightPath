/**
 * PREFLIGHT G5.2 (client: `apps/portal` g52-corrections-receipt.test.tsx asserts
 * the same intent id on the wire). Backend single effect for
 * POST /finance/corrections (prepare): a lost response is retried with the same
 * intent, and that retry must record exactly one correction, returning the
 * original on replay. The database is simulated by one stored row that a replay
 * of the same intent can see.
 */
jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-corrections-headroom.helper', () => ({
  ...jest.requireActual('./finance-corrections-headroom.helper'),
  lockSettlement: jest.fn(),
  settlementHeadroom: jest.fn(),
}));

import {
  lockSettlement,
  settlementHeadroom,
} from './finance-corrections-headroom.helper';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import { FinanceCorrectionsService } from './finance-corrections.service';
import { FinanceAdjustmentsPrepareCorrectionDto } from './dto/finance-adjustments-correction.dto';
import { ErrorCode } from '../common/errors/error-codes';

const P: FinanceAdjustmentsPrincipal = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'approver',
  operationId: 'op',
};
const SOURCE = {
  id: 'src-1',
  currency: 'USD',
  payer_ref: 'payer',
  student_id: 'stu',
  amount_minor: 10_000n,
};

const prep = (over: Partial<FinanceAdjustmentsPrepareCorrectionDto> = {}) =>
  Object.assign(
    new FinanceAdjustmentsPrepareCorrectionDto(),
    {
      intent_id: 'i1',
      source_id: 'src-1',
      kind: 'reversal',
      amount: '10.00',
      currency: 'USD',
      base_version: 0,
      reason: 'duplicate',
      evidence_ref: 'ev',
    },
    over,
  );

async function build() {
  let stored: Record<string, unknown> | null = null;
  const create = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      stored = {
        id: 'c1',
        prior_correction_id: null,
        decision: null,
        decided_by: null,
        ...data,
      };
      return stored;
    },
  );
  const findFirst = jest.fn(
    async ({ where }: { where: { intent_id: string } }) =>
      stored && stored.intent_id === where.intent_id ? stored : null,
  );
  const tx = { ledger_corrections: { findFirst: jest.fn(), create } };
  const prisma = {
    ledger_corrections: { findFirst },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  // The service is resolved through Nest so the Prisma double needs no cast.
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceCorrectionsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { create, svc: moduleRef.get(FinanceCorrectionsService) };
}

describe('G5.2 finance correction prepare: one effect per intent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (lockSettlement as jest.Mock).mockResolvedValue(SOURCE);
    (settlementHeadroom as jest.Mock).mockResolvedValue({
      remaining: 10_000n,
      version: 0,
    });
  });

  it('a retry with the same intent replays the first correction and records no second one', async () => {
    const { create, svc } = await build();
    const first = await svc.prepare(P, prep());
    const second = await svc.prepare(P, prep());

    expect(create).toHaveBeenCalledTimes(1);
    expect(first.replayed).toBe(false);
    expect(second).toEqual(
      expect.objectContaining({ id: first.id, replayed: true }),
    );
  });

  it('the same intent with a different amount is refused and records nothing more', async () => {
    const { create, svc } = await build();
    await svc.prepare(P, prep());

    await expect(
      svc.prepare(P, prep({ amount: '20.00' })),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_INTENT_REUSED,
    });
    expect(create).toHaveBeenCalledTimes(1);
  });
});
