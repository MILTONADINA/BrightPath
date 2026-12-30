import {
  INVITATION,
  SCHOOL,
  actor,
  pendingInvitation,
  revokeBody,
  revokePrisma,
} from './invitation-revoke.spec-helper';
import {
  ENABLED_INVITATION_CLASSES,
  classifyInvitationRole,
} from './invitation-revoke.policy';

describe('Feature 96 FR-012 (BP-INVITATION-REVOKE-001): staff-only scope; disabled invitation classes are refused', () => {
  it('guardian and student classes are not enabled in the active profile', () => {
    expect(classifyInvitationRole('parent')).toBe('guardian');
    expect(classifyInvitationRole('student')).toBe('student');
    expect(ENABLED_INVITATION_CLASSES.has('guardian')).toBe(false);
    expect(ENABLED_INVITATION_CLASSES.has('student')).toBe(false);
    expect(classifyInvitationRole('teacher')).toBe('staff');
  });

  it.each(['parent', 'student'])(
    'refuses to revoke a %s invitation, writing nothing',
    async (role) => {
      const { service, tx } = revokePrisma({
        roles: [{ role: 'admin', organization_id: SCHOOL }],
        invitation: pendingInvitation({ role }),
      });
      await expect(
        service.revoke(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({
        code: 'INVITATION.NOT_REVOCABLE',
      });
      expect(tx.$queryRaw).not.toHaveBeenCalled();
    },
  );
});
