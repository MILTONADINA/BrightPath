import {
  COUNTRY_PROFILE_CAPABILITIES as C,
  COUNTRY_PROFILE_CAPABILITY_GRANTS,
  holdsCountryProfileCapability,
  isCountryProfileCapability,
  type CountryProfileCapabilityGrant,
} from './country-profiles.capabilities';

const grant = (
  capability: CountryProfileCapabilityGrant['capability'],
  role = 'school_admin',
  receipt = 'OWNER-GRANT-001#1',
): CountryProfileCapabilityGrant => ({ capability, role, receipt });

describe('isCountryProfileCapability', () => {
  it('accepts only the exact known ids', () => {
    for (const c of Object.values(C))
      expect(isCountryProfileCapability(c)).toBe(true);
    for (const v of ['settings.*', '*', 'SELECT', 7, null, undefined]) {
      expect(isCountryProfileCapability(v)).toBe(false);
    }
  });
});

describe('holdsCountryProfileCapability', () => {
  it('ships with no grants, so every capability is denied by default', () => {
    expect(COUNTRY_PROFILE_CAPABILITY_GRANTS).toEqual([]);
    expect(
      holdsCountryProfileCapability({
        capability: C.SELECT,
        roleRows: [{ role: 'school_admin', organization_id: null }],
        organizationId: 's1',
      }),
    ).toBe(false);
  });
  it('denies an unknown capability even when a grant names it', () => {
    expect(
      holdsCountryProfileCapability({
        capability: 'settings.anything',
        roleRows: [{ role: 'school_admin' }],
        organizationId: 's1',
        grants: [
          {
            capability: 'settings.anything' as never,
            role: 'school_admin',
            receipt: 'r',
          },
        ],
      }),
    ).toBe(false);
  });
  it('allows a role row at the same school, or a tenant-wide NULL row', () => {
    const base = {
      capability: C.SELECT,
      organizationId: 's1',
      grants: [grant(C.SELECT)],
    };
    expect(
      holdsCountryProfileCapability({
        ...base,
        roleRows: [{ role: 'school_admin', organization_id: 's1' }],
      }),
    ).toBe(true);
    expect(
      holdsCountryProfileCapability({
        ...base,
        roleRows: [{ role: 'school_admin', organization_id: null }],
      }),
    ).toBe(true);
    expect(
      holdsCountryProfileCapability({
        ...base,
        roleRows: [{ role: 'school_admin' }],
      }),
    ).toBe(true);
  });
  it('denies a role row for a different school', () => {
    expect(
      holdsCountryProfileCapability({
        capability: C.LABELS_MANAGE,
        organizationId: 's1',
        grants: [grant(C.LABELS_MANAGE)],
        roleRows: [{ role: 'school_admin', organization_id: 's2' }],
      }),
    ).toBe(false);
  });
  it('requires a leaf school for school capabilities', () => {
    expect(
      holdsCountryProfileCapability({
        capability: C.SELECT,
        organizationId: null,
        grants: [grant(C.SELECT)],
        roleRows: [{ role: 'school_admin', organization_id: null }],
      }),
    ).toBe(false);
  });
  it('matches roles case-insensitively after trimming but never a different role', () => {
    const base = {
      capability: C.SELECT,
      organizationId: 's1',
      grants: [grant(C.SELECT, ' School_Admin ')],
    };
    expect(
      holdsCountryProfileCapability({
        ...base,
        roleRows: [{ role: 'SCHOOL_ADMIN ' }],
      }),
    ).toBe(true);
    expect(
      holdsCountryProfileCapability({
        ...base,
        roleRows: [{ role: 'teacher' }],
      }),
    ).toBe(false);
    expect(holdsCountryProfileCapability({ ...base, roleRows: [] })).toBe(
      false,
    );
  });
  it('ignores grants for other capabilities and grants without an owner receipt', () => {
    const roleRows = [{ role: 'school_admin' }];
    expect(
      holdsCountryProfileCapability({
        capability: C.SELECT,
        organizationId: 's1',
        roleRows,
        grants: [grant(C.LABELS_MANAGE)],
      }),
    ).toBe(false);
    expect(
      holdsCountryProfileCapability({
        capability: C.SELECT,
        organizationId: 's1',
        roleRows,
        grants: [grant(C.SELECT, 'school_admin', '   ')],
      }),
    ).toBe(false);
  });
  describe('platform catalogue publish', () => {
    const grants = [grant(C.CATALOGUE_PUBLISH, 'platform_admin')];
    it('needs a global role row and a null school', () => {
      expect(
        holdsCountryProfileCapability({
          capability: C.CATALOGUE_PUBLISH,
          organizationId: null,
          grants,
          roleRows: [{ role: 'platform_admin', organization_id: null }],
        }),
      ).toBe(true);
    });
    it('a school-scoped role row never publishes, and a school target never matches', () => {
      expect(
        holdsCountryProfileCapability({
          capability: C.CATALOGUE_PUBLISH,
          organizationId: null,
          grants,
          roleRows: [{ role: 'platform_admin', organization_id: 's1' }],
        }),
      ).toBe(false);
      expect(
        holdsCountryProfileCapability({
          capability: C.CATALOGUE_PUBLISH,
          organizationId: 's1',
          grants,
          roleRows: [{ role: 'platform_admin', organization_id: null }],
        }),
      ).toBe(false);
    });
  });
});
