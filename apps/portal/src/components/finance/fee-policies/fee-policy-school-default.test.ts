import { describe, expect, it } from 'vitest';
import { defaultFeePolicySchoolId } from './fee-policy-school-default';

const ALPHA = { organization_id: 'school-alpha', name: 'Alpha' };
const BETA = { organization_id: 'school-beta', name: 'Beta' };

describe('defaultFeePolicySchoolId (ADR-006 one school per draft)', () => {
  it('defaults a single-school user to that school', () => {
    expect(defaultFeePolicySchoolId([ALPHA], null)).toBe('school-alpha');
  });

  it('defaults to the user own school when it is one of several choices', () => {
    expect(defaultFeePolicySchoolId([ALPHA, BETA], 'school-beta')).toBe('school-beta');
  });

  it('requires an explicit pick for a multi-school admin with no own school in scope', () => {
    expect(defaultFeePolicySchoolId([ALPHA, BETA], null)).toBeNull();
    expect(defaultFeePolicySchoolId([ALPHA, BETA], 'school-elsewhere')).toBeNull();
  });

  it('offers no default when there are no choices', () => {
    expect(defaultFeePolicySchoolId([], 'school-alpha')).toBeNull();
  });
});
