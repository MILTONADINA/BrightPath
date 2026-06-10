/**
 * Tests for the client-side student search filter (pages/studentsSearchFilter.ts)
 */
import { describe, it, expect } from 'vitest';
import { filterStudentsBySearch } from '@/pages/studentsSearchFilter';

const students = [
  {
    first_name: 'Amani',
    last_name: 'Ochieng',
    admission_number: 'BP2026-001',
    student_guardians: [
      { guardians: { first_name: 'Grace', last_name: 'Ochieng', phone_primary: '+254700000001' } },
    ],
  },
  {
    first_name: 'Brian',
    last_name: 'Mwangi',
    admission_number: 'BP2026-002',
    student_guardians: [],
  },
  {
    first_name: 'Cynthia',
    last_name: 'Wanjiru',
    admission_number: null,
    student_guardians: [{ guardians: { first_name: 'Peter', last_name: 'Kamau', phone_primary: null } }],
  },
];

describe('filterStudentsBySearch', () => {
  it('returns all students for an empty or whitespace query', () => {
    expect(filterStudentsBySearch(students, '')).toHaveLength(3);
    expect(filterStudentsBySearch(students, '   ')).toHaveLength(3);
  });

  it('matches by student name, case-insensitively', () => {
    expect(filterStudentsBySearch(students, 'amani')).toHaveLength(1);
    expect(filterStudentsBySearch(students, 'MWANGI')).toHaveLength(1);
    expect(filterStudentsBySearch(students, 'amani mwangi')).toHaveLength(0);
  });

  it('matches across the full name boundary', () => {
    expect(filterStudentsBySearch(students, 'Amani Ochieng')).toHaveLength(1);
  });

  it('matches by admission number', () => {
    expect(filterStudentsBySearch(students, 'BP2026-002')).toHaveLength(1);
    expect(filterStudentsBySearch(students, 'bp2026')).toHaveLength(2);
  });

  it('matches by guardian name and phone', () => {
    expect(filterStudentsBySearch(students, 'Grace')).toHaveLength(1);
    expect(filterStudentsBySearch(students, 'Kamau')).toHaveLength(1);
    expect(filterStudentsBySearch(students, '+254700000001')).toHaveLength(1);
  });

  it('returns empty for a query that matches nothing', () => {
    expect(filterStudentsBySearch(students, 'zebra')).toHaveLength(0);
  });

  it('handles students with missing guardians and admission numbers', () => {
    // Cynthia has admission_number null + guardian without phone — must not throw
    expect(filterStudentsBySearch(students, 'Wanjiru')).toHaveLength(1);
  });
});
