/**
 * Regression spec for grades-grading.service.ts publishByAssessments.
 *
 * Moved from grades-convergence.repro.spec.ts; the assertions are unchanged.
 * Clause: INV-CONC-044 (a state-change audit is written only after the change
 * commits). audit.log is fire-and-forget, so an audit written inside the
 * transaction survives a rollback. Fakes are typed from the real classes
 * (Object.create + jest.spyOn), not cast.
 */
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesGradingService } from './grades-grading.service';

// Authorization is not under test; the publish audit ordering is. The
// APPROVE + PUBLISH grant is proven in hod/grade-release-target.FR-009.spec.ts.
jest.mock('./grades-assessment-publish-authz.helper', () => ({
  assertAssessmentPublishBatch: jest.fn(async () => ['a1']),
}));
jest.mock('../hod/grade-review-target.helper', () => ({
  assertAssessmentsReviewable: jest.fn(async () => ['school-a']),
}));

const T1 = 't1';

const typedPrisma = (tx: unknown): { prisma: PrismaService } => {
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  jest
    .spyOn(prisma, '$transaction')
    .mockImplementation(async (fn: unknown) =>
      (fn as (c: unknown) => Promise<unknown>)(tx),
    );
  return { prisma };
};

const typedAudit = () => {
  const audit: AuditService = Object.create(AuditService.prototype);
  const log = jest.spyOn(audit, 'log').mockImplementation();
  return { audit, log };
};

const typedCrud = (): GradesCrudService =>
  Object.create(GradesCrudService.prototype);

describe('grades-grading.service.ts:134 publishByAssessments audits inside a transaction', () => {
  it('writes no publish audit when the assessment update in the same transaction fails', async () => {
    const { audit, log } = typedAudit();
    const tx = {
      grades: { updateMany: jest.fn(async () => ({ count: 1 })) },
      assessments: {
        updateMany: jest.fn(async () => {
          throw new Error('db down');
        }),
      },
    };
    const { prisma } = typedPrisma(tx);
    const svc = new GradesGradingService(prisma, typedCrud(), audit);
    await expect(svc.publishByAssessments(['a1'], T1, 'u1')).rejects.toThrow(
      'db down',
    );
    expect(log).not.toHaveBeenCalled();
  });

  it('control: a committed publish writes one publish audit for the authorized assessments', async () => {
    const { audit, log } = typedAudit();
    const tx = {
      grades: { updateMany: jest.fn(async () => ({ count: 1 })) },
      assessments: { updateMany: jest.fn(async () => ({ count: 1 })) },
    };
    const { prisma } = typedPrisma(tx);
    const svc = new GradesGradingService(prisma, typedCrud(), audit);
    await svc.publishByAssessments(['a1'], T1, 'u1');
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        resourceId: 'bulk',
        changes: { operation: 'publish', assessmentIds: ['a1'] },
      }),
    );
  });
});
