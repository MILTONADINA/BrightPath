import {
  DEPARTMENT_OPERATION_IDS,
  DEPARTMENT_RELEASE_PROFILE,
  DEPARTMENT_RELEASE_PROFILE_ID,
  departmentOperationAdmitted,
  departmentOperationInProfile,
  departmentsControllerRegistered,
  type DepartmentProfileState,
} from './department-release-profile.helper';

const PRODUCTION = { NODE_ENV: 'production' };
const DEVELOPMENT = { NODE_ENV: 'development' };
const TEST = { NODE_ENV: 'test' };
const VERCEL_PREVIEW = { NODE_ENV: 'development', VERCEL_ENV: 'preview' };

describe('department release profile helper (Feature 13 FR-003)', () => {
  it('lists every /departments operation ABSENT in FIRST_SCHOOL_PORTAL_V1 (O-13-1)', () => {
    expect(DEPARTMENT_RELEASE_PROFILE_ID).toBe('FIRST_SCHOOL_PORTAL_V1');
    expect(Object.keys(DEPARTMENT_RELEASE_PROFILE).sort()).toEqual(
      [...DEPARTMENT_OPERATION_IDS].sort(),
    );
    for (const id of DEPARTMENT_OPERATION_IDS) {
      expect(DEPARTMENT_RELEASE_PROFILE[id]).toBe('ABSENT');
      expect(departmentOperationInProfile(id)).toBe(false);
    }
    // Version-controlled data, not a mutable switch.
    expect(Object.isFrozen(DEPARTMENT_RELEASE_PROFILE)).toBe(true);
  });

  it('admits an operation only when the profile lists it ENABLED', () => {
    const profile: Record<string, DepartmentProfileState> = {
      'department.list': 'ENABLED',
      'department.create': 'ABSENT',
    };
    expect(departmentOperationInProfile('department.list', profile)).toBe(true);
    expect(departmentOperationInProfile('department.create', profile)).toBe(
      false,
    );
    expect(departmentOperationInProfile('department.unknown', profile)).toBe(
      false,
    );
    expect(departmentOperationInProfile(undefined, profile)).toBe(false);
    // An inherited key is never a profile row.
    expect(departmentOperationInProfile('toString', profile)).toBe(false);
  });

  it('does not register the controller in a release-restricted runtime', () => {
    expect(departmentsControllerRegistered(PRODUCTION)).toBe(false);
    expect(departmentsControllerRegistered({ NODE_ENV: 'staging' })).toBe(
      false,
    );
    expect(departmentsControllerRegistered(VERCEL_PREVIEW)).toBe(false);
    expect(
      departmentsControllerRegistered({ NODE_ENV: 'test', VERCEL: '1' }),
    ).toBe(false);
  });

  it('keeps the routes in development and test so the capability guard stays verifiable', () => {
    expect(departmentsControllerRegistered(DEVELOPMENT)).toBe(true);
    expect(departmentsControllerRegistered(TEST)).toBe(true);
  });

  it('registers the controller in a restricted runtime only once an operation is ENABLED', () => {
    const enabled = {
      ...DEPARTMENT_RELEASE_PROFILE,
      'department.list': 'ENABLED' as const,
    };
    expect(departmentsControllerRegistered(PRODUCTION, enabled)).toBe(true);
  });

  it('denies a compiled-in operation in a restricted runtime unless ENABLED', () => {
    for (const id of DEPARTMENT_OPERATION_IDS) {
      expect(departmentOperationAdmitted(id, PRODUCTION)).toBe(false);
      expect(departmentOperationAdmitted(id, TEST)).toBe(true);
    }
    expect(departmentOperationAdmitted(undefined, PRODUCTION)).toBe(false);
    const enabled = {
      ...DEPARTMENT_RELEASE_PROFILE,
      'department.read': 'ENABLED' as const,
    };
    expect(
      departmentOperationAdmitted('department.read', PRODUCTION, enabled),
    ).toBe(true);
    expect(
      departmentOperationAdmitted('department.delete', PRODUCTION, enabled),
    ).toBe(false);
  });
});
