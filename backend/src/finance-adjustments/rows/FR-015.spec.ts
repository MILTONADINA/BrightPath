import { AidIntakeService } from '../aid-intake.service';
import { prismaMock, principal, INTENT, STUDENT } from './row-fixtures';
import { APPLICATION, POLICY, policyRow } from './aid-fixtures';

const dto = {
  intent_id: INTENT,
  policy_id: POLICY,
  student_id: STUDENT,
  evidence_refs: ['file-1'],
  conflicted_reviewer_ids: [],
};

describe('FR-015 one minimum-data aid application without eligibility or award inference', () => {
  it('creates one application and no decision or credit', async () => {
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.aid_applications.create.mockResolvedValue({
      id: APPLICATION,
      request_digest: 'x',
    });
    const res = await new AidIntakeService(prisma as never).submitApplication(
      principal(),
      dto,
      new Date('2026-06-01T00:00:00Z'),
    );
    expect(res).toMatchObject({ id: APPLICATION, state: 'submitted' });
    expect(prisma.aid_decisions.create).not.toHaveBeenCalled();
    expect(prisma.aid_credits.create).not.toHaveBeenCalled();
  });

  it('a late application is refused', async () => {
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    await expect(
      new AidIntakeService(prisma as never).submitApplication(
        principal(),
        dto,
        new Date('2027-02-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('a duplicate retry under the same intent replays the one application', async () => {
    const prisma = prismaMock();
    const svc = new AidIntakeService(prisma as never);
    const { semanticDigest } =
      await import('../finance-adjustments-intent.helper');
    prisma.aid_applications.findFirst.mockResolvedValue({
      id: APPLICATION,
      request_digest: semanticDigest(principal(), dto),
    });
    await expect(
      svc.submitApplication(principal(), dto),
    ).resolves.toMatchObject({ replayed: true });
    expect(prisma.aid_applications.create).not.toHaveBeenCalled();
  });
});
