import { SCHOOL_CAPABILITIES } from '../../auth/role-grants/school-capability.catalogue';
import { authoritySourceOf } from './authority-sources.capabilities';
import {
  COUNTRY_PROFILE_CAPABILITIES as C,
  isCountryProfileCapability,
} from './country-profiles.capabilities';

describe('isCountryProfileCapability', () => {
  it('accepts only the exact known ids', () => {
    for (const c of Object.values(C))
      expect(isCountryProfileCapability(c)).toBe(true);
    for (const v of ['settings.*', '*', 'SELECT', 7, null, undefined]) {
      expect(isCountryProfileCapability(v)).toBe(false);
    }
  });
});

describe('who can hold a country-profile duty', () => {
  it('school duties are named school capabilities; select needs a second factor', () => {
    expect(SCHOOL_CAPABILITIES[C.SELECT].mfa).toBe('REQUIRED');
    expect(SCHOOL_CAPABILITIES[C.LABELS_MANAGE].mfa).toBe('NONE');
    expect(authoritySourceOf(C.SELECT)).toBeNull();
    expect(authoritySourceOf(C.LABELS_MANAGE)).toBeNull();
  });

  it('publishing is a platform duty, never a school grant', () => {
    expect(authoritySourceOf(C.CATALOGUE_PUBLISH)).toEqual({
      holder: 'PLATFORM_OPERATOR',
      scope: 'PLATFORM',
      writes: true,
    });
    expect(Object.keys(SCHOOL_CAPABILITIES)).not.toContain(C.CATALOGUE_PUBLISH);
  });
});
