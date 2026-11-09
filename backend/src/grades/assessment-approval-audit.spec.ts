import { assertHodAuthorityAudited } from './hod-department-guard';

/**
 * Adjudication repro (INV-SEC-010 audit producer; cycle-2 r2 high). The
 * verify/release authority decision reaches assertHodAuthorityAudited, which
 * named its audit parameter `_audit` and never called record(), so an approval
 * decision left no audit row.
 */
describe('assessment approval authority decision is audited', () => {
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
