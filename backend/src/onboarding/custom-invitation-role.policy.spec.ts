import { BadRequestException } from '@nestjs/common';
import {
  assertCustomInvitationRoleSupported,
  isCustomInvitationRoleSupported,
} from './custom-invitation-role.policy';

describe('custom invitation role policy', () => {
  it.each(['owner', 'school_owner', 'org_admin', 'OWNER'])(
    'permits the profile-plus-role lifecycle for %s',
    (role) => {
      expect(isCustomInvitationRoleSupported(role)).toBe(true);
      expect(() => assertCustomInvitationRoleSupported(role)).not.toThrow();
    },
  );

  it.each([
    'teacher',
    'student',
    'parent',
    'admin',
    'platform_admin',
    'vendor',
    'unknown',
  ])(
    'rejects %s because this flow cannot provision its domain identity',
    (role) => {
      expect(isCustomInvitationRoleSupported(role)).toBe(false);
      expect(() => assertCustomInvitationRoleSupported(role)).toThrow(
        BadRequestException,
      );
    },
  );
});
