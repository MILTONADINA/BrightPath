import { describe, expect, it, vi } from 'vitest';
import {
  mapCourseUnitImportErrors,
  parseCSV,
  parseExcel,
  validateRow,
} from '@/components/onboarding/steps/imports/courseUnitsTypes';

describe('course unit import wire preservation', () => {
  it('retains invalid CSV numeric tokens so validation rejects them', () => {
    const [row] = parseCSV(
      'course_code,unit_code,unit_name,credits,order_number\nMATH101,U1,Algebra,three,second',
    );

    expect(row).toMatchObject({ creditsRaw: 'three', orderNumberRaw: 'second' });
    expect(validateRow(row).map((error) => error.field)).toEqual([
      'credits',
      'order_number',
    ]);
  });

  it('retains invalid Excel numeric tokens so validation rejects them', async () => {
    const [row] = await parseExcel(new File([], 'units.xlsx'), vi.fn().mockResolvedValue({
      data: [{
        course_code: 'MATH101',
        unit_code: 'U1',
        unit_name: 'Algebra',
        credits: 'three',
        order_number: 'second',
      }],
    }));

    expect(row).toMatchObject({ creditsRaw: 'three', orderNumberRaw: 'second' });
    expect(validateRow(row)).toHaveLength(2);
  });

  it('maps backend one-based array indexes back to spreadsheet row numbers', () => {
    const parsed = parseCSV(
      'course_code,unit_code,unit_name\nMATH101,U1,Algebra\nMATH101,U2,Geometry',
    );

    expect(mapCourseUnitImportErrors([
      { row: 2, field: 'unit_code', message: 'duplicate' },
    ], parsed)).toEqual([
      { row: 3, field: 'unit_code', message: 'duplicate' },
    ]);
  });
});
