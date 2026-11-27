import { describe, it, expect } from 'vitest';
import { filterStaffDirectory } from './staffDirectoryFilter';
import type { StaffMember } from '@/types/common';

function staff(
  id: string,
  name: string,
  employeeNumber: string,
  departments: Array<{ department_id: string; department_name: string }>,
): StaffMember {
  return {
    id,
    profile_id: `p-${id}`,
    employee_id: employeeNumber,
    school_id: 'school-1',
    first_name: name,
    last_name: '',
    email: null,
    phone: null,
    hire_date: null,
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    employee_number: employeeNumber,
    profiles: { full_name: name, email: `${id}@school.test`, phone: null },
    departments: departments.map((d) => ({ ...d, department_code: d.department_id, is_primary: true })),
  };
}

const directory = [
  staff('s1', 'Mary Teacher', 'EMP-100', [{ department_id: 'd-math', department_name: 'Teaching Mathematics' }]),
  staff('s2', 'Peter Office', 'EMP-200', [{ department_id: 'd-adm', department_name: 'Administration' }]),
  staff('s3', 'Lucy Groundskeeper', 'EMP-300', [{ department_id: 'd-sup', department_name: 'Grounds' }]),
];

describe('filterStaffDirectory', () => {
  it('filters by role category, separating teaching, administration and support staff', () => {
    expect(filterStaffDirectory(directory, '', 'teacher', 'all').map((m) => m.id)).toEqual(['s1']);
    expect(filterStaffDirectory(directory, '', 'admin', 'all').map((m) => m.id)).toEqual(['s2']);
    expect(filterStaffDirectory(directory, '', 'support', 'all').map((m) => m.id)).toEqual(['s3']);
  });

  it('searches by name or employee number and narrows by department id', () => {
    expect(filterStaffDirectory(directory, 'peter', 'all', 'all').map((m) => m.id)).toEqual(['s2']);
    expect(filterStaffDirectory(directory, 'emp-300', 'all', 'all').map((m) => m.id)).toEqual(['s3']);
    expect(filterStaffDirectory(directory, '', 'all', 'd-math').map((m) => m.id)).toEqual(['s1']);
  });
});
