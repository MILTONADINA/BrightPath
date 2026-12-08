import { buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';
import { describe, expect, it } from 'vitest';
import {
  normalizeCourseRow,
  normalizeFeeStructureRow,
  normalizeStaffRow,
  normalizeStudentRow,
  parseCSV,
} from './normalizers';

describe('normalizeStudentRow', () => {
  it('maps header aliases onto canonical student fields and trims values', () => {
    const out = normalizeStudentRow({
      'student name': '  Ama Owusu ',
      adm_no: 'A-102',
      dob: '2014-05-01',
      'parent name': 'Kofi Owusu',
      medical: 'Asthma',
    });
    expect(out.full_name).toBe('Ama Owusu');
    expect(out.admission_number).toBe('A-102');
    expect(out.date_of_birth).toBe('2014-05-01');
    expect(out.guardian_name).toBe('Kofi Owusu');
    expect(out.medical_info).toBe('Asthma');
  });

  it('yields an empty string for fields with no value or alias present', () => {
    expect(normalizeStudentRow({}).guardian_phone).toBe('');
  });
});

describe('normalizeStaffRow', () => {
  it('maps common role spellings to canonical role codes', () => {
    expect(normalizeStaffRow({ role: 'Head of Department' }).role).toBe('hod');
    expect(normalizeStaffRow({ role: '  Finance   Officer ' }).role).toBe('finance');
    expect(normalizeStaffRow({ role: 'Exam Officer' }).role).toBe('exam_officer');
  });

  it('falls back to their columns for name, department and hire date', () => {
    const out = normalizeStaffRow({
      name: 'Esi Mensah',
      dept: 'Science',
      date_hired: '2020-01-06',
    });
    expect(out.full_name).toBe('Esi Mensah');
    expect(out.department_name).toBe('Science');
    expect(out.hire_date).toBe('2020-01-06');
    expect(out.role).toBe('');
  });
});

describe('normalizeCourseRow and normalizeFeeStructureRow', () => {
  it('renames course aliases to code, name, department and keeps unknown columns', () => {
    const out = normalizeCourseRow({
      Code: 'MTH101',
      Title: 'Mathematics',
      Dept: 'Science',
      room: 'L2',
    });
    expect(out.code).toBe('MTH101');
    expect(out.name).toBe('Mathematics');
    expect(out.department).toBe('Science');
    expect(out).toMatchObject({ room: 'L2' });
  });

  it('coerces mandatory flags from yes/true/1 spellings only', () => {
    expect(normalizeFeeStructureRow({ mandatory: 'yes' }).is_mandatory).toBe(true);
    expect(normalizeFeeStructureRow({ mandatory: 1 }).is_mandatory).toBe(true);
    expect(normalizeFeeStructureRow({ mandatory: 'no' }).is_mandatory).toBe(false);
  });
});

describe('parseCSV', () => {
  it('parses data rows into keyed records with 1-based sheet row numbers', async () => {
    const file = new File(
      [buildCsv(parseCsvRows('name,age\nAma,10\nKofi,12\n'), { lineEnding: '\n' })],
      'students.csv',
      { type: 'text/csv' }
    );
    await expect(parseCSV(file)).resolves.toEqual([
      { _rowNumber: 2, name: 'Ama', age: '10' },
      { _rowNumber: 3, name: 'Kofi', age: '12' },
    ]);
  });

  it('rejects a file with only a header row', async () => {
    const file = new File(
      [buildCsv(parseCsvRows('name,age\n'), { lineEnding: '\n' })],
      'empty.csv',
      { type: 'text/csv' }
    );
    await expect(parseCSV(file)).rejects.toThrow(
      'CSV file must have header and at least one data row'
    );
  });
});
