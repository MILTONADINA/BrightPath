import { assertHodAuthorityAudited } from './hod-department-guard';

/**
 * Adjudication repro (INV-VERIFY-068 "unaudited mutation of official records";
 * cycle-2 r2 high). GradesAssessmentsWorkflowService passes this.audit to
 * assertHodAuthorityAudited on verify/release, but the helper names the audit
 * parameter `_audit` and never calls record(), so an approval decision leaves
 * no audit row.
 */
describe('assessment approval authority decision is audited (repro)', () => {
  it('records an audit entry when a verify/release authority decision is taken', async () => {
    const audit = { record: jest.fn().mockResolvedValue({}) };
    const prisma = { assessments: { findFirst: jest.fn() } } as never;

    await assertHodAuthorityAudited(prisma, audit as never, {
      userId: 'exam-1',
      tenantId: 't1',
      assessmentId: 'a1',
      roles: ['exam_officer'],
      action: 'status-released',
    });

    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        userId: 'exam-1',
        action: 'status-released',
        resourceId: 'a1',
      }),
    );
  });
});
