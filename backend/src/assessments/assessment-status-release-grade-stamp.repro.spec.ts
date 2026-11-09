import { transitionAssessmentStatus } from './assessment-status-transition';

/**
 * Adjudication repro (INV-AUTHZ-023; cycle-1 r1 medium, cycle-2 r1 medium).
 * The named release path stamps grades.verified_at / verified_by in the same
 * transaction (grades/grades-assessment-transition.helper.ts). The generic
 * PATCH /assessments/:id/status to `released` writes only the assessments row,
 * so release evidence on the official grade rows is missing.
 */
describe('generic status release stamps grade release evidence (repro)', () => {
  it('stamps grades.verified_at when an admin releases a verified assessment via PATCH /status', async () => {
    const row = {
      id: 'a1',
      tenant_id: 't1',
      status: 'verified',
      class_section_id: 'c1',
      subject_id: 's1',
    };
    const assessments = {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const grades = { updateMany: jest.fn().mockResolvedValue({ count: 2 }) };
    const prisma = {
      assessments,
      grades,
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-a' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    } as never;

    await transitionAssessmentStatus(prisma, 'a1', 't1', 'released', {
      userId: 'admin-1',
      roles: ['admin'],
    });

    expect(grades.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ assessment_id: 'a1', tenant_id: 't1' }),
        data: expect.objectContaining({ verified_at: expect.any(Date) }),
      }),
    );
  });
});
