import {
  deleteCourseSafely,
  deleteGradeLevelSafely,
  deleteProgramSafely,
  deleteTermSafely,
} from './academic-delete-guard';

type DeleteOperation = (
  prisma: never,
  id: string,
  tenantId: string,
) => Promise<unknown>;

function twoConnectionHarness() {
  let parentExists = true;
  let parentLocked = false;
  let children = 0;
  let releaseCounts!: () => void;
  let releaseParentLock!: () => void;
  let countStarted!: () => void;
  const countsMayFinish = new Promise<void>(
    (resolve) => (releaseCounts = resolve),
  );
  const parentUnlocked = new Promise<void>(
    (resolve) => (releaseParentLock = resolve),
  );
  const reachedCount = new Promise<void>((resolve) => (countStarted = resolve));

  const count = jest.fn(async () => {
    // Capture the guard's zero snapshot. A creator that is not blocked can now
    // commit in the old check→delete gap without changing this snapshot.
    const snapshot = children;
    countStarted();
    await countsMayFinish;
    return snapshot;
  });
  const deleteMany = jest.fn(async () => {
    parentExists = false;
    children = 0; // mirrors ON DELETE CASCADE
    return { count: 1 };
  });
  const tx = {
    $queryRaw: jest.fn(async () => {
      parentLocked = true;
      return parentExists ? [{ id: 'parent-W012' }] : [];
    }),
    grades: { count },
    student_enrollments: { count },
    invoices: { count },
    classes: { count },
    student_course_enrollments: { count },
    course_offerings: { count },
    lms_assignments: { count },
    student_program_enrollments: { count },
    competency_units: { count },
    terms: { deleteMany },
    grade_levels: { deleteMany },
    courses: { deleteMany },
    programs: { deleteMany },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (operation: (client: typeof tx) => unknown) => {
      try {
        return await operation(tx);
      } finally {
        parentLocked = false;
        releaseParentLock();
      }
    }),
  };

  return {
    prisma,
    reachedCount,
    releaseCounts,
    async createDependentFromSecondConnection() {
      if (parentLocked) await parentUnlocked;
      if (!parentExists) throw new Error('foreign key parent missing');
      children += 1;
      return { id: 'dependent-W012' };
    },
    state: () => ({ parentExists, children }),
  };
}

describe.each<[string, DeleteOperation]>([
  ['term', deleteTermSafely as DeleteOperation],
  ['grade level', deleteGradeLevelSafely as DeleteOperation],
  ['course', deleteCourseSafely as DeleteOperation],
  ['program', deleteProgramSafely as DeleteOperation],
])('%s delete serialization', (_label, remove) => {
  it('does not acknowledge a dependent that would be cascade-deleted in the guard gap', async () => {
    const db = twoConnectionHarness();
    const deletion = remove(db.prisma as never, 'parent-W012', 'tenant-W012');
    await db.reachedCount;

    const dependentCreate = db.createDependentFromSecondConnection();
    await Promise.resolve();
    db.releaseCounts();

    await expect(deletion).resolves.toEqual({ count: 1 });
    await expect(dependentCreate).rejects.toThrow('foreign key parent missing');
    expect(db.state()).toEqual({ parentExists: false, children: 0 });
    expect(db.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    const sql = db.prisma.$queryRaw.mock.calls[0][0].strings.join('');
    expect(sql).toContain('FOR UPDATE');
  });
});
