/**
 * Boundary-mapper tests for GET /alumni.
 *
 * The alumni table (schema.prisma model alumni) has NO current_occupation /
 * current_company / current_location / degree_earned / is_willing_to_mentor
 * columns. GET /alumni returns raw Prisma rows, so before this mapper existed
 * every alumni screen rendered blank bodies and "-" cells. These tests pin the
 * derivations to the REAL column names.
 */

import { describe, it, expect } from 'vitest';
import {
  mapAlumnusRow,
  mapAlumniRows,
  selectCareerNetwork,
} from '@/lib/api/alumni-mapper';

/** A raw row exactly as findAllAlumni sends it (include students + take-1 employment). */
const rawRow = {
  id: 'al1',
  tenant_id: 't1',
  student_id: 's1',
  graduation_year: 2019,
  degree_obtained: 'BSc Computer Science',
  current_city: 'Nairobi',
  current_country: 'KE',
  full_name: null,
  is_contactable: true,
  linkedin_url: 'https://linkedin.com/in/jdoe',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  students: { first_name: 'Jane', last_name: 'Doe', admission_number: 'ADM-1' },
  alumni_employment: [
    {
      company_name: 'Safaricom PLC',
      job_title: 'Software Engineer',
      start_date: '2022-03-01',
      is_current: true,
    },
  ],
};

describe('mapAlumnusRow — employment derivation', () => {
  it('derives current_occupation from alumni_employment[].job_title', () => {
    expect(mapAlumnusRow(rawRow).current_occupation).toBe('Software Engineer');
  });

  it('derives current_company from alumni_employment[].company_name', () => {
    expect(mapAlumnusRow(rawRow).current_company).toBe('Safaricom PLC');
  });

  it('yields null occupation/company when no employment row is joined', () => {
    const mapped = mapAlumnusRow({ ...rawRow, alumni_employment: [] });
    expect(mapped.current_occupation).toBeNull();
    expect(mapped.current_company).toBeNull();
  });

  it('prefers the is_current row over an undated one (Postgres sorts NULL start_date FIRST on DESC)', () => {
    const mapped = mapAlumnusRow({
      ...rawRow,
      alumni_employment: [
        { company_name: 'Old Co', job_title: 'Intern', start_date: null, is_current: false },
        { company_name: 'Safaricom PLC', job_title: 'Software Engineer', start_date: '2022-03-01', is_current: true },
      ],
    });
    expect(mapped.current_company).toBe('Safaricom PLC');
    expect(mapped.current_occupation).toBe('Software Engineer');
  });
});

describe('mapAlumnusRow — location and degree derivation', () => {
  it('joins current_city + current_country into current_location', () => {
    expect(mapAlumnusRow(rawRow).current_location).toBe('Nairobi, KE');
  });

  it('uses whichever of city/country is present', () => {
    expect(
      mapAlumnusRow({ ...rawRow, current_country: null }).current_location,
    ).toBe('Nairobi');
    expect(
      mapAlumnusRow({ ...rawRow, current_city: null }).current_location,
    ).toBe('KE');
  });

  it('returns null current_location when neither column is set', () => {
    expect(
      mapAlumnusRow({ ...rawRow, current_city: null, current_country: null })
        .current_location,
    ).toBeNull();
  });

  it('derives degree_earned from the real degree_obtained column', () => {
    expect(mapAlumnusRow(rawRow).degree_earned).toBe('BSc Computer Science');
    expect(mapAlumnusRow({ ...rawRow, degree_obtained: null }).degree_earned).toBeNull();
  });
});

describe('mapAlumnusRow — full_name fallback', () => {
  it('falls back to the joined student identity when full_name is NULL', () => {
    // No write path populates alumni.full_name, so it is NULL for every
    // portal-created alumnus and the admin Name column rendered blank.
    expect(mapAlumnusRow(rawRow).full_name).toBe('Jane Doe');
  });

  it('keeps a stored full_name when present', () => {
    expect(mapAlumnusRow({ ...rawRow, full_name: 'Jane A. Doe' }).full_name).toBe('Jane A. Doe');
  });

  it('falls back to the student profile name when first/last are absent', () => {
    const mapped = mapAlumnusRow({
      ...rawRow,
      students: { profiles: { full_name: 'Jane Profile' } },
    });
    expect(mapped.full_name).toBe('Jane Profile');
  });

  it('is null when nothing identifies the alumnus', () => {
    expect(mapAlumnusRow({ ...rawRow, students: null }).full_name).toBeNull();
  });
});

describe('mapAlumnusRow — is_contactable normalisation', () => {
  it('keeps an explicit opt-out', () => {
    expect(mapAlumnusRow({ ...rawRow, is_contactable: false }).is_contactable).toBe(false);
  });

  it('FR-002 treats a missing value as opt-out (a Boolean default is not consent)', () => {
    const { is_contactable: _drop, ...withoutFlag } = rawRow;
    expect(mapAlumnusRow(withoutFlag).is_contactable).toBe(false);
  });
});

describe('mapAlumniRows', () => {
  it('maps every row', () => {
    const mapped = mapAlumniRows([rawRow, { ...rawRow, id: 'al2' }]);
    expect(mapped).toHaveLength(2);
    expect(mapped.every((m) => m.current_company === 'Safaricom PLC')).toBe(true);
  });

  it('returns [] for a non-array payload instead of throwing', () => {
    expect(mapAlumniRows(undefined)).toEqual([]);
    expect(mapAlumniRows({ error: 'boom' })).toEqual([]);
  });
});

describe('selectCareerNetwork', () => {
  const contactableEmployed = { id: 'a', is_contactable: true, current_company: 'Acme', current_occupation: 'Dev' };
  const optedOut = { id: 'b', is_contactable: false, current_company: 'Acme', current_occupation: 'Dev' };
  const noEmployment = { id: 'c', is_contactable: true, current_company: null, current_occupation: null };

  it('keeps contactable alumni who have employment on file', () => {
    expect(selectCareerNetwork([contactableEmployed]).map((a) => a.id)).toEqual(['a']);
  });

  it('excludes alumni who opted out of contact', () => {
    expect(selectCareerNetwork([optedOut])).toEqual([]);
  });

  it('excludes alumni with no employment on file', () => {
    expect(selectCareerNetwork([noEmployment])).toEqual([]);
  });

  it('keeps a row that has only an occupation (company unknown)', () => {
    expect(
      selectCareerNetwork([{ id: 'd', is_contactable: true, current_occupation: 'Teacher', current_company: null }]),
    ).toHaveLength(1);
  });

  it('tolerates undefined/null input', () => {
    expect(selectCareerNetwork(undefined)).toEqual([]);
    expect(selectCareerNetwork(null)).toEqual([]);
  });
});
