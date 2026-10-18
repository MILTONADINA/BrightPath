import { PayloadTooLargeException } from '@nestjs/common';
import {
  findBoundedClassTeacherSubjects,
  PARENT_CLASS_TEACHER_PAIR_LIMIT,
} from './parents-class-timetable.helper';

describe('bounded parent class teacher aggregation', () => {
  it('groups in PostgreSQL and applies an explicit sentinel ceiling', async () => {
    const queryRaw = jest.fn().mockResolvedValue([
      {
        teacher_id: 'teacher-1',
        subject_id: 'subject-1',
        subject_name: 'Math',
      },
    ]);

    await expect(
      findBoundedClassTeacherSubjects(
        { $queryRaw: queryRaw } as never,
        'tenant-1',
        'class-1',
      ),
    ).resolves.toEqual([
      {
        teacher_id: 'teacher-1',
        subject_id: 'subject-1',
        subjects: { name: 'Math' },
      },
    ]);

    const sql = queryRaw.mock.calls[0][0];
    const text = sql.strings.join(' ');
    expect(text).toMatch(/GROUP BY entry\.teacher_id, entry\.subject_id/);
    expect(text).toMatch(/JOIN public\.staff/);
    expect(text).toMatch(/teacher\.deleted_at IS NULL/);
    expect(text).toMatch(/LIMIT/);
    expect(sql.values).toEqual([
      'tenant-1',
      'class-1',
      PARENT_CLASS_TEACHER_PAIR_LIMIT + 1,
    ]);
  });

  it('fails distinctly instead of truncating a class over the ceiling', async () => {
    const rows = Array.from(
      { length: PARENT_CLASS_TEACHER_PAIR_LIMIT + 1 },
      (_, index) => ({
        teacher_id: `teacher-${index}`,
        subject_id: `subject-${index}`,
        subject_name: `Subject ${index}`,
      }),
    );

    await expect(
      findBoundedClassTeacherSubjects(
        { $queryRaw: jest.fn().mockResolvedValue(rows) } as never,
        'tenant-1',
        'class-1',
      ),
    ).rejects.toThrow(PayloadTooLargeException);
  });
});
