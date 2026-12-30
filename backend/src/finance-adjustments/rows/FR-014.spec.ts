import { AidAppealsService } from '../aid-appeals.service';
import {
  APPROVER,
  INTENT,
  INTENT_2,
  PREPARER,
  principal,
} from './row-fixtures';
import {
  APPEAL,
  CONFLICTED,
  DECISION,
  THIRD,
  decisionRow,
} from './aid-fixtures';

const appealDto = {
  intent_id: INTENT,
  decision_id: DECISION,
  grounds: 'income changed after decision',
  evidence_refs: [],
};

describe('FR-014 aid appeal without rewriting the original decision', () => {
  it('only the applicant has standing, inside the appeal window', async () => {
    const prisma = (await import('./row-fixtures')).prismaMock();
    prisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    const svc = new AidAppealsService(prisma as never);
    await expect(
      svc.submit(
        principal({ actorId: THIRD }),
        appealDto,
        new Date('2026-11-05T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      svc.submit(
        principal({ actorId: PREPARER }),
        appealDto,
        new Date('2026-12-30T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('the appeal decider differs from the original decider, the appellant and conflicted reviewers', async () => {
    const { prismaMock } = await import('./row-fixtures');
    const prisma = prismaMock();
    prisma.aid_appeals.findFirst.mockResolvedValue({
      id: APPEAL,
      submitted_by: PREPARER,
      outcome: null,
      decision: decisionRow(),
    });
    const svc = new AidAppealsService(prisma as never);
    const dto = {
      intent_id: INTENT_2,
      outcome: 'overturned' as const,
      reason: 'evidence supports award',
    };
    for (const actor of [APPROVER, PREPARER, CONFLICTED]) {
      await expect(
        svc.decide(principal({ actorId: actor }), APPEAL, dto),
      ).rejects.toMatchObject({ status: 403 });
    }
    prisma.aid_appeal_decisions.create.mockResolvedValue({
      appeal_id: APPEAL,
      outcome: 'overturned',
      request_digest: 'x',
    });
    await svc.decide(principal({ actorId: THIRD }), APPEAL, dto);
    expect(prisma.aid_decisions.create).not.toHaveBeenCalled();
    expect(prisma.aid_appeal_decisions.create).toHaveBeenCalledTimes(1);
  });
});
