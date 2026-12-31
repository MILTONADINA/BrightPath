import { findLiveQuizAssignment } from './lms-quiz-journey-publish.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('findLiveQuizAssignment', () => {
  it('queries the live section in the school and returns its id', async () => {
    const tx = staffedAt(
      {
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ id: 'asg-1' }),
        },
      },
      'org-1',
    );
    const now = new Date('2026-04-02T15:00:00.000Z');
    await expect(
      findLiveQuizAssignment(
        tx as never,
        'tenant-1',
        'org-1',
        'teacher-1',
        'section-1',
        'subject-1',
        now,
      ),
    ).resolves.toBe('asg-1');
    expect(tx.class_subjects.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          teacher_id: 'teacher-1',
          class_sections: expect.objectContaining({
            classes: { tenant_id: 'tenant-1', organization_id: 'org-1' },
          }),
        }),
      }),
    );
  });
});
