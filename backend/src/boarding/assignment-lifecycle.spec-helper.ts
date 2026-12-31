export type AssignmentRow = Record<string, unknown>;

/** Small predicate double; database persistence is independently exercised by the row proof. */
export function assignmentFixture(family: 'welfare' | 'placement' = 'welfare') {
  const assignments: AssignmentRow[] = [];
  const endings: AssignmentRow[] = [];
  const audits: AssignmentRow[] = [];
  let counter = 1;
  const id = () =>
    `10000000-0000-4000-8000-${String(counter++).padStart(12, '0')}`;
  function matches(row: AssignmentRow, where: unknown): boolean {
    if (!where || typeof where !== 'object')
      throw new Error('Missing predicate');
    return Object.entries(where).every(([field, value]: [string, unknown]) => {
      if (field === 'OR' && Array.isArray(value)) {
        return value.some((part: AssignmentRow) => matches(row, part));
      }
      if (field === 'endings' && value && typeof value === 'object') {
        const none: unknown = Reflect.get(value, 'none');
        return !endings.some(
          (end) => end.assignment_id === row.id && matches(end, none),
        );
      }
      const actual = row[field] ?? null;
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        return Object.entries(value).every(
          ([op, expected]: [string, unknown]) => {
            const left = actual instanceof Date ? actual.getTime() : actual;
            const right =
              expected instanceof Date ? expected.getTime() : expected;
            if (op === 'in' && Array.isArray(expected))
              return expected.includes(actual);
            if (typeof left !== 'number' || typeof right !== 'number')
              return false;
            if (op === 'lt') return left < right;
            if (op === 'lte') return left <= right;
            if (op === 'gt') return left > right;
            if (op === 'gte') return left >= right;
            throw new Error(`Unsupported predicate ${op}`);
          },
        );
      }
      return actual === value;
    });
  }
  function table(rows: AssignmentRow[]) {
    return {
      findFirst: jest.fn(({ where }: { where: AssignmentRow }) =>
        Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
      ),
      findMany: jest.fn(({ where }: { where: AssignmentRow }) =>
        Promise.resolve(rows.filter((row) => matches(row, where))),
      ),
      create: jest.fn(({ data }: { data: AssignmentRow }) => {
        const row = { id: id(), revoked_at: null, ...data };
        rows.push(row);
        return Promise.resolve(row);
      }),
    };
  }
  const tx = {
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $queryRaw: jest.fn(() => Promise.resolve([{ id: 'dorm-1' }])),
    staff: {
      // As the database answers: the stored value, whatever spelling was asked.
      findFirst: jest.fn((args?: { where: { user_id?: string } }) =>
        Promise.resolve<{ id: string; user_id: string } | null>({
          id: 'staff-1',
          user_id: args?.where.user_id?.toLowerCase() ?? 'person-1',
        }),
      ),
    },
    boarding_welfare_assignments: table(assignments),
    boarding_welfare_assignment_endings: table(endings),
    boarding_placement_assignments: table(assignments),
    boarding_placement_assignment_endings: table(endings),
    // The staff family's own tables: same rows, separate mocks.
    hr_staff_assignments: table(assignments),
    hr_staff_assignment_endings: table(endings),
    audit_logs: table(audits),
    bed_allocations: {
      findFirst: jest.fn(() => Promise.resolve({ dormitory_id: 'dorm-1' })),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (work: (db: typeof tx) => Promise<unknown>) => {
      const sizes = [assignments.length, endings.length, audits.length];
      try {
        return await work(tx);
      } catch (error) {
        assignments.splice(sizes[0]);
        endings.splice(sizes[1]);
        audits.splice(sizes[2]);
        throw error;
      }
    }),
  };
  return {
    prisma,
    tx,
    assignments,
    endings,
    audits,
    family,
  };
}
