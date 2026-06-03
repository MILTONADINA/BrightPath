/**
 * Tests for lib/rbac/visibility.ts
 */

import { describe, it, expect } from 'vitest';
import {
  hasSchoolContext,
  hasTenantContext,
  hasOrganizationContext,
  hasPlatformContext,
  getDefaultRedirectPath,
  getVisibilityFlags,
} from '@/lib/rbac/visibility';
import type { Profile } from '@/types/common';

// Helper to build minimal Profile objects
function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'user-1',
    tenant_id: 'tenant-1',
    school_id: 'school-1',
    full_name: 'Test User',
    email: 'test@test.com',
    ...overrides,
  } as Profile;
}

describe('hasSchoolContext', () => {
  it('returns false for null profile', () => {
    expect(hasSchoolContext(null, ['teacher'])).toBe(false);
  });

  it('returns false when profile has no school_id', () => {
    const p = makeProfile({ school_id: undefined });
    expect(hasSchoolContext(p, ['teacher'])).toBe(false);
  });

  it('returns false for owner even with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(hasSchoolContext(p, ['owner'])).toBe(false);
  });

  it('returns false for platform_admin even with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(hasSchoolContext(p, ['platform_admin'])).toBe(false);
  });

  it('returns true for teacher with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(hasSchoolContext(p, ['teacher'])).toBe(true);
  });

  it('returns true for principal with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(hasSchoolContext(p, ['principal'])).toBe(true);
  });
});

describe('hasTenantContext', () => {
  it('returns false for null profile', () => {
    expect(hasTenantContext(null)).toBe(false);
  });

  it('returns false when no tenant_id', () => {
    const p = makeProfile({ tenant_id: undefined });
    expect(hasTenantContext(p)).toBe(false);
  });

  it('returns true when tenant_id is present', () => {
    const p = makeProfile({ tenant_id: 'tenant-1' });
    expect(hasTenantContext(p)).toBe(true);
  });
});

describe('hasOrganizationContext', () => {
  it('returns true for owner role', () => {
    expect(hasOrganizationContext(null, ['owner'])).toBe(true);
  });

  it('returns true for org_admin role', () => {
    expect(hasOrganizationContext(null, ['org_admin'])).toBe(true);
  });

  it('returns false for principal role', () => {
    expect(hasOrganizationContext(null, ['principal'])).toBe(false);
  });

  it('returns false for empty roles', () => {
    expect(hasOrganizationContext(null, [])).toBe(false);
  });
});

describe('hasPlatformContext', () => {
  it('returns true for platform_admin', () => {
    expect(hasPlatformContext(null, ['platform_admin'])).toBe(true);
  });

  it('returns true for vendor', () => {
    expect(hasPlatformContext(null, ['vendor'])).toBe(true);
  });

  it('returns false for owner', () => {
    expect(hasPlatformContext(null, ['owner'])).toBe(false);
  });

  it('returns false for empty roles', () => {
    expect(hasPlatformContext(null, [])).toBe(false);
  });
});

describe('getDefaultRedirectPath', () => {
  it('returns /auth for null profile', () => {
    expect(getDefaultRedirectPath(null, [])).toBe('/auth');
  });

  it('returns platform admin dashboard for platform_admin', () => {
    const p = makeProfile();
    expect(getDefaultRedirectPath(p, ['platform_admin'])).toBe('/platform-admin/dashboard');
  });

  it('returns vendor dashboard for vendor', () => {
    const p = makeProfile();
    expect(getDefaultRedirectPath(p, ['vendor'])).toBe('/vendor/dashboard');
  });

  it('returns owner dashboard for owner', () => {
    const p = makeProfile();
    expect(getDefaultRedirectPath(p, ['owner'])).toBe('/owner/dashboard');
  });

  it('returns /setup-required when school_id missing and not org-level', () => {
    const p = makeProfile({ school_id: undefined });
    expect(getDefaultRedirectPath(p, ['teacher'])).toBe('/setup-required');
  });

  it('returns principal dashboard for principal with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(getDefaultRedirectPath(p, ['principal'])).toBe('/principal/dashboard');
  });

  it('returns teacher home for teacher with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(getDefaultRedirectPath(p, ['teacher'])).toBe('/teacher/home');
  });

  it('returns finance dashboard for finance role', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(getDefaultRedirectPath(p, ['finance'])).toBe('/finance/dashboard');
  });

  it('returns parent home for parent', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(getDefaultRedirectPath(p, ['parent'])).toBe('/parent/home');
  });

  it('returns student home for student', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(getDefaultRedirectPath(p, ['student'])).toBe('/student/home');
  });

  it('returns / for unknown role with school_id', () => {
    const p = makeProfile({ school_id: 'school-1' });
    expect(getDefaultRedirectPath(p, ['unknown_role'])).toBe('/');
  });
});

describe('getVisibilityFlags', () => {
  it('returns all false for null profile', () => {
    const flags = getVisibilityFlags(null, []);
    expect(flags.canAddStaff).toBe(false);
    expect(flags.canAddStudents).toBe(false);
    expect(flags.canManageGrades).toBe(false);
  });

  it('school admin (principal + school_id) gets full management flags', () => {
    const p = makeProfile({ school_id: 'school-1' });
    const flags = getVisibilityFlags(p, ['principal']);
    expect(flags.canAddStaff).toBe(true);
    expect(flags.canImportStaff).toBe(true);
    expect(flags.canAddStudents).toBe(true);
    expect(flags.canManageDepartments).toBe(true);
    expect(flags.canManageInvoices).toBe(true);
  });

  it('teacher with school context can manage attendance and grades but not add staff', () => {
    const p = makeProfile({ school_id: 'school-1' });
    const flags = getVisibilityFlags(p, ['teacher']);
    expect(flags.canManageAttendance).toBe(true);
    expect(flags.canManageGrades).toBe(true);
    expect(flags.canAddStaff).toBe(false);
    expect(flags.canAddStudents).toBe(false);
  });

  it('owner without school_id gets org settings but no school CRUD', () => {
    const p = makeProfile({ school_id: undefined });
    const flags = getVisibilityFlags(p, ['owner']);
    expect(flags.canViewOrgSettings).toBe(true);
    expect(flags.canAddStaff).toBe(false);
  });

  it('platform_admin gets platform settings flag', () => {
    const p = makeProfile({ school_id: undefined });
    const flags = getVisibilityFlags(p, ['platform_admin']);
    expect(flags.canViewPlatformSettings).toBe(true);
  });
});
