import { describe, expect, it } from 'vitest';
import { isProfile, isRiskLevel, isUserRole, isUserStatus, type Profile } from './domain';

const validProfile: Profile = {
  id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
  tenant_id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
  first_name: 'Ama',
  last_name: 'Owusu',
  email: 'ama.owusu@school.edu.gh',
  role: 'principal',
  status: 'active',
};

describe('domain enum guards', () => {
  it('accepts only canonical roles, including the TVET and university roles', () => {
    expect(isUserRole('principal')).toBe(true);
    expect(isUserRole('tvet_principal')).toBe(true);
    expect(isUserRole('vice_chancellor')).toBe(true);
    expect(isUserRole('janitor')).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
  });

  it('accepts only the four account statuses and four risk levels', () => {
    expect(isUserStatus('suspended')).toBe(true);
    expect(isUserStatus('deleted')).toBe(false);
    expect(isRiskLevel('critical')).toBe(true);
    expect(isRiskLevel('severe')).toBe(false);
  });
});

describe('isProfile', () => {
  it('accepts a complete profile row', () => {
    expect(isProfile(validProfile)).toBe(true);
  });

  it('rejects a profile whose tenant_id is not a UUID or whose email is malformed', () => {
    expect(isProfile({ ...validProfile, tenant_id: 'tenant-1' })).toBe(false);
    expect(isProfile({ ...validProfile, email: 'not-an-email' })).toBe(false);
  });

  it('rejects a profile with an unknown role and a non-object value', () => {
    expect(isProfile({ ...validProfile, role: 'superuser' })).toBe(false);
    expect(isProfile(validProfile.id)).toBe(false);
  });
});
