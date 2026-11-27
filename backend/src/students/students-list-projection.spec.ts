import { STUDENTS_LIST_SELECT } from './students-list-select';

/**
 * The student list projects the PRIMARY guardian contact only: the list row
 * shows one primary-guardian line (students-list-select.ts header contract,
 * student_guardians.is_primary_contact). Not every guardian's phone.
 */
type Row = Record<string, unknown>;

/** Applies a `student_guardians` relation select to the rows it would return. */
function guardiansFor(rows: Row[]): Row[] {
  const relation = STUDENTS_LIST_SELECT.student_guardians as {
    where?: Record<string, unknown>;
    take?: number;
  };
  const kept = rows.filter((row) =>
    Object.entries(relation.where ?? {}).every(
      ([key, want]) => row[key] === want,
    ),
  );
  return kept.slice(0, relation.take);
}

describe('student list projects the primary guardian only (INV-TENANCY-013 / INV-TRUTH-004)', () => {
  it('filters student_guardians to the primary contact and takes one', () => {
    const guardians = STUDENTS_LIST_SELECT.student_guardians as {
      where?: Record<string, unknown>;
      take?: number;
    };
    expect(guardians.where).toEqual({ is_primary_contact: true });
    expect(guardians.take).toBe(1);
  });

  it('a student with a primary and a secondary guardian lists only the primary phone', () => {
    const rows: Row[] = [
      {
        id: 'sg-secondary',
        is_primary_contact: false,
        guardians: {
          id: 'g-2',
          first_name: 'Ken',
          phone_primary: '+254-OTHER',
        },
      },
      {
        id: 'sg-primary',
        is_primary_contact: true,
        guardians: {
          id: 'g-1',
          first_name: 'Grace',
          phone_primary: '+254-MAIN',
        },
      },
    ];
    const listed = guardiansFor(rows);
    expect(listed.map((row) => row.id)).toEqual(['sg-primary']);
    expect(JSON.stringify(listed)).not.toContain('+254-OTHER');
  });
});
