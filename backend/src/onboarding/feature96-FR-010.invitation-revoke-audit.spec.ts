import { Logger } from '@nestjs/common';
import {
  INVITATION,
  INVITEE_EMAIL,
  INVITEE_NAME,
  INVITEE_TOKEN,
  actor,
  pendingInvitation,
  revokeBody,
  revokePrisma,
} from './invitation-revoke.spec-helper';
import { INVITATION_REVOKE_AUDIT_KEYS } from './invitation-revoke-audit.helper';

describe('Feature 96 FR-010 (BP-INVITATION-REVOKE-001): revocation audit and logs hold ids and classes only', () => {
  it('audit records invitation id, actor, school, intended grant and reason class — nothing else', async () => {
    const { service, tx } = revokePrisma({
      invitation: pendingInvitation({
        email: INVITEE_EMAIL,
        display_name: INVITEE_NAME,
        username: 'jdoe',
        invitation_token: INVITEE_TOKEN,
      }),
    });
    await service.revoke(actor, INVITATION, revokeBody);
    const row = tx.audit_logs.create.mock.calls[0][0].data;
    expect(row).toMatchObject({
      action: 'invitation.revoked',
      resource_type: 'invitation',
      resource_id: INVITATION,
      user_id: actor.actorId,
    });
    expect(Object.keys(row.changes).sort()).toEqual(
      [...INVITATION_REVOKE_AUDIT_KEYS].sort(),
    );
    expect(row.changes.intended_grant).toBe('teacher');
    expect(row.changes.reason_class).toBe('wrong_recipient');
  });

  it('PII scan: no audit row, revocation fact or log line contains e-mail, name or token (SC-005)', async () => {
    const logs: string[] = [];
    jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((m) => void logs.push(String(m)));
    const { service, tx } = revokePrisma({
      invitation: pendingInvitation({
        email: INVITEE_EMAIL,
        display_name: INVITEE_NAME,
        invitation_token: INVITEE_TOKEN,
      }),
    });
    await service.revoke(actor, INVITATION, revokeBody);
    const written = JSON.stringify([
      tx.audit_logs.create.mock.calls,
      tx.invitation_revocations.create.mock.calls,
      logs,
    ]);
    for (const secret of [INVITEE_EMAIL, INVITEE_NAME, INVITEE_TOKEN, 'jane']) {
      expect(written).not.toContain(secret);
    }
  });
});
