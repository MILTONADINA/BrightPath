import { ClassAudienceLmsVideoLessonRoster } from './lms-video-lesson-roster.adapter';
import { isCurrentParticipant } from '../video/lms-video-join.helper';

jest.mock('../video/lms-video-join.helper', () => ({
  isCurrentParticipant: jest.fn(),
}));

describe('ClassAudienceLmsVideoLessonRoster', () => {
  const findFirst = jest.fn();
  const prisma = { lms_lessons: { findFirst } } as never;
  const svc = new ClassAudienceLmsVideoLessonRoster(prisma);
  beforeEach(() => jest.clearAllMocks());

  it('is false when the lesson is not in the tenant/school scope', async () => {
    findFirst.mockResolvedValue(null);
    await expect(svc.isCurrentParticipant('t', 'o', 'l', 'u')).resolves.toBe(
      false,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'l', tenant_id: 't', organization_id: 'o' },
      select: { class_id: true, subject_id: true },
    });
    expect(isCurrentParticipant).not.toHaveBeenCalled();
  });

  it('delegates to the join audience with the lesson class and subject', async () => {
    findFirst.mockResolvedValue({ class_id: 'c', subject_id: 's' });
    (isCurrentParticipant as jest.Mock).mockResolvedValue(true);
    await expect(svc.isCurrentParticipant('t', 'o', 'l', 'u')).resolves.toBe(
      true,
    );
    expect(isCurrentParticipant).toHaveBeenCalledWith(
      prisma,
      { tenantId: 't', organizationId: 'o', classId: 'c', subjectId: 's' },
      'u',
    );
  });
});
