import {
  deleteCourseSafely,
  deleteGradeLevelSafely,
  deleteProgramSafely,
  deleteTermSafely,
} from './academic-delete-guard';
import { LIVE_CASCADE_CHILDREN } from './live-cascade-children.helper';

type DeleteOperation = (
  prisma: never,
  id: string,
  tenantId: string,
) => Promise<unknown>;

/**
 * The guards that count through the LIVE DDL reject a non-uuid parent id before
 * they will run an unqualified count, so the harness uses real uuids. (The
 * production callers always do: `lockAcademicParent` casts `id::uuid` first, so
 * a malformed id never reaches the count anyway.)
 */
const PARENT_ID = '0a0a0a0a-0000-4000-8000-000000009012';
const TENANT_ID = '11111111-1111-4111-8111-111111119012';

/**
 * Every `(child_table, fk_column)` the live cascade map knows about, so one
 * harness serves BOTH count mechanisms: the guards that ask Prisma delegates
 * and the guards that ask the live DDL over `$queryRaw`. `countLiveCascadeChildren`
 * looks its children up by key and ignores rows it did not ask for, so
 * answering with the superset is safe for every parent.
 */
const ALL_CASCADE_CHILDREN = [
  ...new Map(
    Object.values(LIVE_CASCADE_CHILDREN)
      .flat()
      .map((child) => [`${child.table}.${child.fkColumn}`, child]),
  ).values(),
];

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
    $queryRaw: jest.fn(async (query: { strings?: string[] }) => {
      const sql = query?.strings?.join('') ?? '';
      if (!sql.includes('child_table')) {
        parentLocked = true;
        return parentExists ? [{ id: PARENT_ID }] : [];
      }
      // The live-DDL cascade count. Same snapshot semantics as the delegate
      // `count` below: capture what the guard can see, then let a second
      // connection try to slip a child into the old check->delete gap.
      const snapshot = children;
      countStarted();
      await countsMayFinish;
      return ALL_CASCADE_CHILDREN.map((child) => ({
        child_table: child.table,
        fk_column: child.fkColumn,
        total: BigInt(snapshot),
        in_tenant: child.hasTenantId ? BigInt(snapshot) : null,
      }));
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
    terms: { deleteMany, findFirst: jest.fn(async () => null) },
    grade_levels: {
      deleteMany,
      findFirst: jest.fn(async () => (parentExists ? { id: PARENT_ID } : null)),
    },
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
    const deletion = remove(db.prisma as never, PARENT_ID, TENANT_ID);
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
