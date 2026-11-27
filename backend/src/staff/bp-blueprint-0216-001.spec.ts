import { PATH_METADATA } from '@nestjs/common/constants';
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import {
  HR_FAMILY_STATUS,
  PAYROLL_FAMILY_STATUS,
  payrollFamilyEnabled,
} from '../common/graph-employment-relationships-policy-helper';

function routePaths(controller: new (...args: never[]) => unknown): string[] {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller) ?? '');
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => {
      const handler = proto[name] as object;
      const path = Reflect.getMetadata(PATH_METADATA, handler) as
        string | undefined;
      return path === undefined ? null : `${base}/${path}`;
    })
    .filter((p): p is string => p !== null);
}

describe('BP-BLUEPRINT-0216-001 HR and payroll remain separate unactivated families', () => {
  it('no HR staff record or subscription can enable payroll', () => {
    expect(HR_FAMILY_STATUS).toBe('UNAPPROVED');
    expect(PAYROLL_FAMILY_STATUS).toBe('UNAPPROVED');
    expect(
      payrollFamilyEnabled({
        hrStaffRecordExists: true,
        subscriptionMentionsPayroll: true,
        payrollProfileRowApproved: false,
      }),
    ).toBe(false);
  });

  it('this feature exposes no payroll route', () => {
    const paths = [
      ...routePaths(EmploymentRelationshipsController),
      ...routePaths(EmploymentRelationshipsBoundaryController),
    ];
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths)
      expect(path.toLowerCase()).not.toContain('payroll');
  });
});
