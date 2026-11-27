import { describe, it, expect } from 'vitest';
import { filterStudentRows, type FilterableStudentRow } from './filterStudentRows';

const students: FilterableStudentRow[] = [
  {
    first_name: 'Amina',
    last_name: 'Otieno',
    admission_number: 'ADM-2041',
    status: 'active',
    student_enrollments: [{ classes: { id: 'cls-7', name: 'Form 2' } }],
  },
  {
    first_name: 'Brian',
    last_name: 'Kiprop',
    admission_number: 'ADM-1187',
    status: 'graduated',
    student_enrollments: [{ classes: { id: 'cls-3', name: 'Form 4' } }],
  },
  {
    first_name: 'Cecilia',
    last_name: 'Mwangi',
    admission_number: 'ADM-3300',
    status: null,
    student_enrollments: [],
  },
];

describe('filterStudentRows', () => {
  it('returns every row when no filter is set or the filters are "all"', () => {
    expect(filterStudentRows(students, { classFilter: 'all', statusFilter: 'all' })).toHaveLength(3);
  });

  it('matches the search query case-insensitively against full name and admission number', () => {
    expect(filterStudentRows(students, { searchQuery: '  OTIENO ' }).map((s) => s.admission_number)).toEqual([
      'ADM-2041',
    ]);
    expect(filterStudentRows(students, { searchQuery: 'adm-1187' }).map((s) => s.first_name)).toEqual(['Brian']);
  });

  it('narrows by the enrolled class id and by status, treating a missing status as active', () => {
    expect(filterStudentRows(students, { classFilter: 'cls-3' }).map((s) => s.first_name)).toEqual(['Brian']);
    expect(filterStudentRows(students, { statusFilter: 'active' }).map((s) => s.first_name)).toEqual([
      'Amina',
      'Cecilia',
    ]);
  });
});
