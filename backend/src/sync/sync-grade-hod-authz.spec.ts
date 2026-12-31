import { ForbiddenException } from '@nestjs/common';
import {
  assertSyncGradeAuthorized,
  assertSyncGradeMutable,
} from './sync-upsert.helpers';
import { assertHodOwnsSubject } from '../grades/hod-department-guard';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

jest.mock('../grades/hod-department-guard', () => ({
  isHodDeptBound: jest.fn((roles?: string[]) => (roles ?? []).includes('hod')),
  assertHodOwnsSubject: jest.fn().mockResolvedValue(undefined),
}));

const dto = { class_section_id: 'cs1', subject_id: 'sub1' };
const prismaWith = (assigned: unknown) =>
  staffedAt(
    {
      class_subjects: { findFirst: jest.fn().mockResolvedValue(assigned) },
    },
    'school-1',
  );

describe('assertSyncGradeAuthorized (offline grade write)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('a department-bound HOD is checked against their department subjects, not the teacher assignment table', async () => {
    const p = prismaWith(null);
    await expect(
      assertSyncGradeAuthorized(p as never, dto, 't1', 'u1', ['hod']),
    ).resolves.toBeUndefined();
    expect(assertHodOwnsSubject).toHaveBeenCalledWith(p, {
      userId: 'u1',
      tenantId: 't1',
      subjectId: 'sub1',
      roles: ['hod'],
    });
    expect(p.class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('an HOD outside the department is refused by the department guard', async () => {
    (assertHodOwnsSubject as jest.Mock).mockRejectedValueOnce(
      new ForbiddenException('not your department'),
    );
    await expect(
      assertSyncGradeAuthorized(prismaWith(null) as never, dto, 't1', 'u1', [
        'hod',
      ]),
    ).rejects.toThrow('not your department');
  });

  it('privileged roles and anonymous system calls bypass; a teacher must be assigned to the class and subject', async () => {
    const p = prismaWith(null);
    await expect(
      assertSyncGradeAuthorized(p as never, dto, 't1', 'u1', ['principal']),
    ).resolves.toBeUndefined();
    await expect(
      assertSyncGradeAuthorized(p as never, dto, 't1', undefined, ['teacher']),
    ).resolves.toBeUndefined();
    expect(p.class_subjects.findFirst).not.toHaveBeenCalled();
    await expect(
      assertSyncGradeAuthorized(p as never, dto, 't1', 'u1', ['teacher']),
    ).rejects.toThrow('assigned to');
    expect(p.class_subjects.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      class_section_id: 'cs1',
      subject_id: 'sub1',
      teacher_id: 'u1',
      AND: [
        {
          class_sections: {
            OR: [
              { classes: { organization_id: { in: ['school-1'] } } },
              { programs: { organization_id: { in: ['school-1'] } } },
            ],
          },
        },
      ],
    });
    await expect(
      assertSyncGradeAuthorized(
        prismaWith({ id: 'x' }) as never,
        dto,
        't1',
        'u1',
        ['teacher'],
      ),
    ).resolves.toBeUndefined();
  });
});

describe('assertSyncGradeMutable (offline grade update by id)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('a department-bound HOD is decided by the department guard even for a grade a co-teacher entered', async () => {
    await expect(
      assertSyncGradeMutable({} as never, 't1', 'sub1', 'someone-else', 'u1', [
        'hod',
      ]),
    ).resolves.toBeUndefined();
    expect(assertHodOwnsSubject).toHaveBeenCalledWith(
      {},
      { userId: 'u1', tenantId: 't1', subjectId: 'sub1', roles: ['hod'] },
    );
  });

  it('a non-privileged caller may only modify grades they entered', async () => {
    await expect(
      assertSyncGradeMutable({} as never, 't1', 'sub1', 'someone-else', 'u1', [
        'teacher',
      ]),
    ).rejects.toThrow('only modify grades you entered');
    await expect(
      assertSyncGradeMutable({} as never, 't1', 'sub1', 'u1', 'u1', [
        'teacher',
      ]),
    ).resolves.toBeUndefined();
    await expect(
      assertSyncGradeMutable({} as never, 't1', 'sub1', null, 'u1', [
        'teacher',
      ]),
    ).resolves.toBeUndefined();
  });

  it('privileged roles bypass the ownership check', async () => {
    await expect(
      assertSyncGradeMutable({} as never, 't1', 'sub1', 'someone-else', 'u1', [
        'admin',
      ]),
    ).resolves.toBeUndefined();
  });
});
