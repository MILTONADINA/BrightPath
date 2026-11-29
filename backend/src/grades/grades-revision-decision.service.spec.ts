import { GradesRevisionDecisionService } from './grades-revision-decision.service';
import { decideGradeRevision } from './grades-revision-decision.helper';

// The BP-GRADE-APPROVE-001 grant is held here; it is proven against a
// predicate-applying fake in grades-write-authority.FR-004.spec.ts.
jest.mock('./grades-write-authority.helper', () => ({
  assertGradeRevisionDecidable: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('./grades-revision-decision.helper', () => ({
  decideGradeRevision: jest.fn(),
}));

describe('GradesRevisionDecisionService', () => {
  it('delegates with the tenant and actor from the caller and returns the stored outcome', async () => {
    const prisma = {} as never;
    const audit = {} as never;
    const outcome = { id: 'r1', status: 'APPROVED' };
    (decideGradeRevision as jest.Mock).mockResolvedValue(outcome);
    const svc = new GradesRevisionDecisionService(prisma, audit);

    await expect(svc.decide('g1', 'r1', 't1', 'u1', 'APPROVE')).resolves.toBe(
      outcome,
    );
    expect(decideGradeRevision).toHaveBeenCalledWith(prisma, audit, {
      gradeId: 'g1',
      revisionId: 'r1',
      tenantId: 't1',
      userId: 'u1',
      decision: 'APPROVE',
    });
  });

  it('propagates helper failures (e.g. wrong-tenant not found) unchanged', async () => {
    const err = new Error('Grade revision not found');
    (decideGradeRevision as jest.Mock).mockRejectedValue(err);
    const svc = new GradesRevisionDecisionService({} as never, {} as never);
    await expect(svc.decide('g1', 'r1', 't2', 'u1', 'REJECT')).rejects.toBe(
      err,
    );
  });
});
