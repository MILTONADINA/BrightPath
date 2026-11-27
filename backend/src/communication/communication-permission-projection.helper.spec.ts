import { ForbiddenException } from '@nestjs/common';
import {
  canonicalCommunicationProjectionRoles,
  communicationAssignedPolicyRolesFromRequest,
  communicationProjectionRolesFromRequest,
} from './communication-permission-projection.helper';

const row = (role: string, organization_id: string | null = null) => ({
  role,
  organization_id,
});

describe('canonicalCommunicationProjectionRoles', () => {
  it('rejects an empty or non-array role set', () => {
    expect(() => canonicalCommunicationProjectionRoles([])).toThrow(
      'roles are required',
    );
    expect(() =>
      canonicalCommunicationProjectionRoles(undefined as never),
    ).toThrow(ForbiddenException);
  });

  it('rejects non-strings, unknown roles and non-sender roles (a student cannot project as a sender)', () => {
    for (const bad of [
      [42],
      ['not-a-role'],
      ['student'],
      ['teacher', 'student'],
    ]) {
      expect(() => canonicalCommunicationProjectionRoles(bad)).toThrow(
        'Invalid communication role context',
      );
    }
  });

  it('canonicalises and de-duplicates sender roles', () => {
    const out = canonicalCommunicationProjectionRoles([
      'teacher',
      'TEACHER',
      'admin',
    ]);
    expect([...out].sort()).toEqual(['admin', 'teacher']);
  });
});

describe('communicationAssignedPolicyRolesFromRequest', () => {
  const ok = () => ({
    authorizedRoles: ['teacher'],
    authorizedRoleRows: [row('teacher', 'orgA')],
    organizationScope: { tenantWide: false, organizationIds: ['orgA'] },
  });

  it('returns the ASSIGNED role of each authorizing row for a consistent context', () => {
    expect(communicationAssignedPolicyRolesFromRequest(ok())).toEqual([
      'teacher',
    ]);
  });

  it('fails closed on every missing or malformed piece of the guard context', () => {
    const cases: Array<Record<string, unknown>> = [
      { ...ok(), authorizedRoles: [] },
      { ...ok(), authorizedRoles: undefined },
      { ...ok(), authorizedRoleRows: [] },
      { ...ok(), authorizedRoleRows: undefined },
      { ...ok(), organizationScope: undefined },
      {
        ...ok(),
        organizationScope: { tenantWide: 'yes', organizationIds: [] },
      },
      {
        ...ok(),
        organizationScope: { tenantWide: false, organizationIds: 'orgA' },
      },
    ];
    for (const c of cases) {
      expect(() =>
        communicationAssignedPolicyRolesFromRequest(c as never),
      ).toThrow('role context is required');
    }
  });

  it('rejects non-string / unknown effective roles', () => {
    expect(() =>
      communicationAssignedPolicyRolesFromRequest({
        ...ok(),
        authorizedRoles: [7],
      } as never),
    ).toThrow('Invalid communication role context');
    expect(() =>
      communicationAssignedPolicyRolesFromRequest({
        ...ok(),
        authorizedRoles: ['nope'],
      } as never),
    ).toThrow('Invalid communication role context');
  });

  it('enforces the allowed effective-role ceiling when one is given', () => {
    expect(
      communicationAssignedPolicyRolesFromRequest(ok(), ['teacher', 'admin']),
    ).toEqual(['teacher']);
    expect(() =>
      communicationAssignedPolicyRolesFromRequest(ok(), ['admin']),
    ).toThrow('Invalid communication role context');
    expect(() => communicationAssignedPolicyRolesFromRequest(ok(), [])).toThrow(
      ForbiddenException,
    );
  });

  it('rejects malformed role rows', () => {
    const bad = [
      null,
      { role: 5, organization_id: null },
      { role: 'teacher' }, // organization_id key absent
      { role: 'teacher', organization_id: 5 },
      { role: 'teacher', organization_id: '' },
      { role: 'not-a-role', organization_id: null },
    ];
    for (const r of bad) {
      expect(() =>
        communicationAssignedPolicyRolesFromRequest({
          ...ok(),
          authorizedRoleRows: [r],
        } as never),
      ).toThrow('Invalid communication role-row context');
    }
  });

  it('rejects a row that contributes no effective role, and an effective set the rows do not derive', () => {
    expect(() =>
      communicationAssignedPolicyRolesFromRequest({
        ...ok(),
        authorizedRoleRows: [row('admin', 'orgA')],
      } as never),
    ).toThrow('Inconsistent communication role context');
    expect(() =>
      communicationAssignedPolicyRolesFromRequest({
        ...ok(),
        authorizedRoles: ['teacher', 'admin'],
      } as never),
    ).toThrow('Inconsistent communication role context');
  });

  it('rejects a declared scope that differs from what the role rows grant', () => {
    const base = ok();
    for (const scope of [
      { tenantWide: true, organizationIds: ['orgA'] }, // claims tenant-wide the row never granted
      { tenantWide: false, organizationIds: ['orgA', 'orgB'] }, // extra school
      { tenantWide: false, organizationIds: [] },
      { tenantWide: false, organizationIds: [''] },
      { tenantWide: false, organizationIds: [9] },
    ]) {
      expect(() =>
        communicationAssignedPolicyRolesFromRequest({
          ...base,
          organizationScope: scope,
        } as never),
      ).toThrow('Inconsistent communication scope context');
    }
  });

  it('accepts a tenant-wide row with a tenant-wide scope', () => {
    expect(
      communicationAssignedPolicyRolesFromRequest({
        authorizedRoles: ['admin'],
        authorizedRoleRows: [row('admin', null)],
        organizationScope: { tenantWide: true, organizationIds: [] },
      }),
    ).toEqual(['admin']);
  });
});

describe('communicationProjectionRolesFromRequest', () => {
  it('applies the sender-role ceiling', () => {
    expect(
      communicationProjectionRolesFromRequest({
        authorizedRoles: ['teacher'],
        authorizedRoleRows: [row('teacher', 'orgA')],
        organizationScope: { tenantWide: false, organizationIds: ['orgA'] },
      } as never),
    ).toEqual(['teacher']);
    expect(() =>
      communicationProjectionRolesFromRequest({
        authorizedRoles: ['student'],
        authorizedRoleRows: [row('student', 'orgA')],
        organizationScope: { tenantWide: false, organizationIds: ['orgA'] },
      } as never),
    ).toThrow('Invalid communication role context');
  });
});
