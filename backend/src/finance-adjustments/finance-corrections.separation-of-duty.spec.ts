import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceCorrectionsService } from './finance-corrections.service';
import { APPROVER, INTENT_2, principal } from './rows/row-fixtures';
import { correctionPrisma, correctionRow } from './rows/correction-fixtures';

/**
 * BP-FIN-CORRECTION-001 FR-011 (separation of duty). Module suite for the
 * correction service boundary: the real decide guard runs against a mocked
 * Prisma client; no authorization is mocked. Catalogue operations:
 * finance.correction.prepare (preparer) and finance.correction.approve
 * (a distinct approver). The preparer refusal must leave every row unchanged.
 */
async function correctionService(prisma: ReturnType<typeof correctionPrisma>) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceCorrectionsService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return moduleRef.get(FinanceCorrectionsService);
}

describe('BP-FIN-CORRECTION-001 FR-011 separation of duty (finance.correction.prepare / finance.correction.approve)', () => {
  it('separation of duty: the preparer of a correction cannot approve it; refused with FINANCE.APPROVAL.SAME_ACTOR and no state change', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    const svc = await correctionService(prisma);

    await expect(
      svc.decide(principal(), correctionRow().id, {
        intent_id: INTENT_2,
        decision: 'approved',
      }),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.APPROVAL.SAME_ACTOR' },
    });

    expect(prisma.ledger_correction_decisions.create).not.toHaveBeenCalled();
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
  });

  it('separation of duty: a different authorized approver decides the same correction and the decision is appended once', async () => {
    const prisma = correctionPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(correctionRow());
    prisma.ledger_correction_decisions.create.mockResolvedValue({
      id: 'decision-1',
      request_digest: 'digest',
    });
    const svc = await correctionService(prisma);

    await svc.decide(principal({ actorId: APPROVER }), correctionRow().id, {
      intent_id: INTENT_2,
      decision: 'approved',
    });

    expect(prisma.ledger_correction_decisions.create).toHaveBeenCalledTimes(1);
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
  });
});
