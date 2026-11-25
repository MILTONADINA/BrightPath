import { AFRICAN_COUNTRIES } from './african-countries';
import {
  findUnsupportedClaims,
  projectClaims,
  type ProfileCellRow,
} from './profile-claims.helper';

const cell = (
  subject: string,
  status: string,
  evidence_ref: string | null,
  dimension = 'country',
  label = subject,
): ProfileCellRow => ({ dimension, subject, label, status, evidence_ref });

describe('feature 08 reach claims proof', () => {
  it('FR-001 BP-BLUEPRINT-0022-001: an availability claim is allowed only for an evidenced cell, and a missing cell stays unavailable', () => {
    const rows = [cell('KE', 'EVIDENCED', 'ev-ke')];
    const found = findUnsupportedClaims(
      ['Serving schools in Kenya and Ghana.'],
      rows,
    );
    expect(found.map((f) => f.subject)).toEqual(['GH']);
    const cells = projectClaims(rows);
    expect(cells.find((c) => c.subject === 'KE')?.status).toBe('EVIDENCED');
    expect(cells.find((c) => c.subject === 'GH')?.status).toBe('UNAVAILABLE');
  });

  it('FR-001 BP-BLUEPRINT-0022-001: an EVIDENCED cell with no evidence reference or a PLANNED cell supports no claim', () => {
    const rows = [
      cell('KE', 'EVIDENCED', null),
      cell('sw', 'PLANNED', 'ev-sw', 'locale', 'Kiswahili'),
    ];
    const found = findUnsupportedClaims(['Kenya, in Kiswahili'], rows);
    expect(found.map((f) => f.subject).sort()).toEqual(['KE', 'sw']);
    expect(projectClaims(rows).every((c) => c.status === 'UNAVAILABLE')).toBe(
      true,
    );
  });

  it('FR-001 BP-BLUEPRINT-0022-001: all 54 countries stay in engineering scope when no cell is evidenced', () => {
    const cells = projectClaims([]);
    const countries = cells.filter((c) => c.dimension === 'country');
    expect(countries.map((c) => c.subject).sort()).toEqual(
      AFRICAN_COUNTRIES.map((c) => c.code).sort(),
    );
    expect(countries).toHaveLength(54);
    expect(countries.every((c) => c.status === 'UNAVAILABLE')).toBe(true);
  });
});
