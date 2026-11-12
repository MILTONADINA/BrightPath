import 'reflect-metadata';
import { ROLES_KEY } from '../auth/roles.decorator';
import { APP_ROLES } from '../auth/app-roles';
import {
  CLINICAL_CAPABILITY,
  CLINICAL_CAPABILITY_ROLES,
} from './clinical-capability.catalogue';
import { ClinicalConsentPolicyController } from './clinical-consent-policy.controller';

/**
 * FR-002 / LB-07: publishing a consent/assent policy is the
 * CLINICAL_POLICY_PUBLISH capability. The route's role metadata must equal the
 * catalogue grant, and the initial grant is school administrators only.
 */
describe('clinical consent policy publish capability', () => {
  it('CLINICAL_POLICY_PUBLISH is granted to school admin only', () => {
    expect(
      CLINICAL_CAPABILITY_ROLES[CLINICAL_CAPABILITY.CLINICAL_POLICY_PUBLISH],
    ).toEqual([APP_ROLES.ADMIN]);
  });

  it('the publish route reads its role list from the catalogue', () => {
    const routeRoles = Reflect.getMetadata(
      ROLES_KEY,
      ClinicalConsentPolicyController.prototype.publish,
    );
    expect(routeRoles).toEqual([
      ...CLINICAL_CAPABILITY_ROLES[CLINICAL_CAPABILITY.CLINICAL_POLICY_PUBLISH],
    ]);
  });

  it('roles outside the grant, including principal and nurse, cannot publish', () => {
    const granted: readonly string[] =
      CLINICAL_CAPABILITY_ROLES[CLINICAL_CAPABILITY.CLINICAL_POLICY_PUBLISH];
    for (const role of [
      APP_ROLES.PRINCIPAL,
      APP_ROLES.NURSE,
      APP_ROLES.TEACHER,
    ]) {
      expect(granted).not.toContain(role);
    }
  });
});
