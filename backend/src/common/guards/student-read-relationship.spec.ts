import {
  readerAuthorityIn,
  sectionReadRelationshipHolds,
  studentReadRelationshipHolds,
} from './student-read-relationship';
import {
  teacherTeachesSection,
  teacherTeachesStudent,
} from '../../guardians/guardians-access.helper';
import { asPrisma } from '../testing/in-memory-where';

jest.mock('../../guardians/guardians-access.helper', () => ({
  teacherTeachesStudent: jest.fn(),
  teacherTeachesSection: jest.fn(),
}));

const S1 = 'school-1';
const S2 = 'school-2';
const prisma = asPrisma({});
const actor = (rows: { role: string; organization_id: string | null }[]) => ({
  tenantId: 't-1',
  userId: 'u-1',
  authorizedRoleRows: rows,
});

beforeEach(() => jest.clearAllMocks());

describe('readerAuthorityIn', () => {
  it.each([
    ['admin of the school', [{ role: 'admin', organization_id: S1 }], 'school'],
    ['tenant-wide admin', [{ role: 'admin', organization_id: null }], 'school'],
    [
      'teacher of the school',
      [{ role: 'teacher', organization_id: S1 }],
      'teacher',
    ],
    [
      'class teacher of the school',
      [{ role: 'class_teacher', organization_id: S1 }],
      'teacher',
    ],
    [
      'admin of ANOTHER school',
      [{ role: 'admin', organization_id: S2 }],
      'none',
    ],
    ['no rows', [], 'none'],
    [
      'an unknown role string',
      [{ role: 'wizard', organization_id: S1 }],
      'none',
    ],
    ['a parent row only', [{ role: 'parent', organization_id: S1 }], 'none'],
    [
      'admin@other school + teacher@this school (no donation)',
      [
        { role: 'admin', organization_id: S2 },
        { role: 'teacher', organization_id: S1 },
      ],
      'teacher',
    ],
  ])('%s -> %s', (_label, rows, expected) => {
    expect(readerAuthorityIn(actor(rows), S1)).toBe(expected);
  });

  it('no authorizedRoleRows at all fails closed', () => {
    expect(readerAuthorityIn({}, S1)).toBe('none');
  });
});

describe('studentReadRelationshipHolds', () => {
  const student = { id: 'stu-1', organization_id: S1 };

  it('a school-wide role needs no teaching link', async () => {
    await expect(
      studentReadRelationshipHolds(
        prisma,
        actor([{ role: 'admin', organization_id: S1 }]),
        student,
      ),
    ).resolves.toBe(true);
    expect(teacherTeachesStudent).not.toHaveBeenCalled();
  });

  it('a role that covers no school is refused without a lookup', async () => {
    await expect(
      studentReadRelationshipHolds(prisma, actor([]), student),
    ).resolves.toBe(false);
    expect(teacherTeachesStudent).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'a teacher is decided by the teaching relationship (%s)',
    async (teaches) => {
      (teacherTeachesStudent as jest.Mock).mockResolvedValue(teaches);
      await expect(
        studentReadRelationshipHolds(
          prisma,
          actor([{ role: 'teacher', organization_id: S1 }]),
          student,
        ),
      ).resolves.toBe(teaches);
      expect(teacherTeachesStudent).toHaveBeenCalledWith(
        prisma,
        't-1',
        'u-1',
        'stu-1',
        S1,
      );
    },
  );
});

describe('sectionReadRelationshipHolds', () => {
  const section = { id: 'sec-1', organization_id: S1 };

  it('a school-wide role needs no section link', async () => {
    await expect(
      sectionReadRelationshipHolds(
        prisma,
        actor([{ role: 'principal', organization_id: S1 }]),
        section,
      ),
    ).resolves.toBe(true);
    expect(teacherTeachesSection).not.toHaveBeenCalled();
  });

  it('a role covering no school is refused', async () => {
    await expect(
      sectionReadRelationshipHolds(prisma, actor([]), section),
    ).resolves.toBe(false);
  });

  it.each([true, false])(
    'a teacher is decided by the section relationship (%s)',
    async (holds) => {
      (teacherTeachesSection as jest.Mock).mockResolvedValue(holds);
      await expect(
        sectionReadRelationshipHolds(
          prisma,
          actor([{ role: 'teacher', organization_id: S1 }]),
          section,
        ),
      ).resolves.toBe(holds);
      expect(teacherTeachesSection).toHaveBeenCalledWith(
        prisma,
        't-1',
        'u-1',
        'sec-1',
        S1,
      );
    },
  );
});
