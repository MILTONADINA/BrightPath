import { describe, it, expect } from 'vitest';
import { SELECT_COLUMNS, getTableColumns, selectColumns } from '@/lib/utils/query-helpers';

describe('SELECT_COLUMNS', () => {
  it('has column strings for core tables', () => {
    expect(typeof SELECT_COLUMNS.profiles).toBe('string');
    expect(SELECT_COLUMNS.profiles.length).toBeGreaterThan(0);
  });

  it('profiles columns include expected fields', () => {
    expect(SELECT_COLUMNS.profiles).toContain('id');
    expect(SELECT_COLUMNS.profiles).toContain('email');
    expect(SELECT_COLUMNS.profiles).toContain('role');
  });

  it('students columns include essential fields', () => {
    expect(SELECT_COLUMNS.students).toContain('id');
    expect(SELECT_COLUMNS.students).toContain('admission_number');
  });

  it('grades columns include grade-specific fields', () => {
    expect(SELECT_COLUMNS.grades).toContain('assessment_id');
    expect(SELECT_COLUMNS.grades).toContain('student_id');
    expect(SELECT_COLUMNS.grades).toContain('marks_obtained');
  });

  it('defines columns for all expected tables', () => {
    const expectedTables = [
      'profiles', 'students', 'staff', 'departments', 'courses',
      'assessments', 'grades', 'invoices', 'payments', 'fee_profiles',
      'attendance_sessions', 'attendance_records', 'audit_logs',
      'tenants', 'schools',
    ];
    expectedTables.forEach((table) => {
      expect(SELECT_COLUMNS).toHaveProperty(table);
    });
  });

  it('columns are comma-separated strings (no SELECT * )', () => {
    expect(Object.values(SELECT_COLUMNS).length).toBeGreaterThan(0);
    Object.values(SELECT_COLUMNS).forEach((cols) => {
      expect(cols).not.toBe('*');
      expect(cols).toContain('id');
    });
  });
});

describe('getTableColumns()', () => {
  it('returns the correct column string for known tables', () => {
    expect(getTableColumns('profiles')).toBe(SELECT_COLUMNS.profiles);
    expect(getTableColumns('students')).toBe(SELECT_COLUMNS.students);
  });

  it('is case-insensitive for table names', () => {
    expect(getTableColumns('PROFILES')).toBe(SELECT_COLUMNS.profiles);
    expect(getTableColumns('Students')).toBe(SELECT_COLUMNS.students);
  });

  it('returns "*" for unknown tables', () => {
    expect(getTableColumns('unknown_table_xyz')).toBe('*');
  });

  it('converts hyphens and spaces to underscores before lookup', () => {
    // 'audit-logs' → 'audit_logs'
    expect(getTableColumns('audit-logs')).toBe(SELECT_COLUMNS.audit_logs);
  });
});

describe('selectColumns()', () => {
  it('calls select() on the query builder with known table columns', () => {
    const selectFn = vi.fn((cols: string) => ({ cols }));
    const query = { select: selectFn };
    selectColumns(query, 'profiles');
    expect(selectFn).toHaveBeenCalledWith(SELECT_COLUMNS.profiles);
  });

  it('calls select() with custom columns when provided', () => {
    const selectFn = vi.fn((cols: string) => ({ cols }));
    const query = { select: selectFn };
    selectColumns(query, 'profiles', 'id,email');
    expect(selectFn).toHaveBeenCalledWith('id,email');
  });

  it('calls select() with "*" for unknown table and no custom columns', () => {
    const selectFn = vi.fn((cols: string) => ({ cols }));
    const query = { select: selectFn };
    selectColumns(query, 'nonexistent_table');
    expect(selectFn).toHaveBeenCalledWith('*');
  });

  it('returns the result of select()', () => {
    const result = { data: [] };
    const query = { select: vi.fn(() => result) };
    const returned = selectColumns(query, 'grades');
    expect(returned).toBe(result);
  });
});

// Vitest needs import for vi.fn when used in describe
import { vi } from 'vitest';
