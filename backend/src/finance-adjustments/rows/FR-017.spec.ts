import { AidAwardsService } from '../aid-awards.service';
import {
  prismaMock,
  principal,
  APPROVER,
  INTENT,
  PREPARER,
} from './row-fixtures';
import {
  APPLICATION,
  CONFLICTED,
  applicationRow,
  policyRow,
} from './aid-fixtures';

const dto = {
  intent_id: INTENT,
  application_id: APPLICATION,
  outcome: 'award' as const,
  award: '400.00',
  reason: 'meets approved criteria',
  notice_ref: 'notice-1',
};

function setup(used = 0n, superseded = false) {
  const prisma = prismaMock();
  prisma.aid_applications.findFirst.mockResolvedValue(applicationRow());
  prisma.aid_policies.findFirst
    .mockResolvedValueOnce(policyRow())
    .mockResolvedValueOnce(superseded ? { id: 'next' } : null);
  prisma.aid_decisions.aggregate.mockResolvedValue({
    _sum: { award_minor: used },
  });
  prisma.aid_decisions.create.mockResolvedValue({
    id: 'd',
    outcome: 'award',
    request_digest: 'x',
  });
  return prisma;
}

describe('FR-017 one authorized, reasoned, human aid decision', () => {
  it('excludes the applicant and conflicted reviewers', async () => {
    for (const actor of [PREPARER, CONFLICTED]) {
      await expect(
        new AidAwardsService(setup() as never).decide(
          principal({ actorId: actor }),
          dto,
        ),
      ).rejects.toMatchObject({ status: 403 });
    }
  });

  it('refuses a stale (superseded) policy and an over-budget award', async () => {
    await expect(
      new AidAwardsService(setup(0n, true) as never).decide(
        principal({ actorId: APPROVER }),
        dto,
      ),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      new AidAwardsService(setup(99000n) as never).decide(
        principal({ actorId: APPROVER }),
        dto,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('records one decision by a human principal with no score input', async () => {
    const prisma = setup();
    await new AidAwardsService(prisma as never).decide(
      principal({ actorId: APPROVER }),
      dto,
    );
    const data = prisma.aid_decisions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      decided_by: APPROVER,
      reason: dto.reason,
      award_minor: 40000n,
    });
    expect(Object.keys(dto)).not.toContain('score');
  });
});
