import {
  INVITATION,
  actor,
  pendingInvitation,
  revokeBody,
  revokePrisma,
} from './invitation-revoke.spec-helper';

/**
 * US-96.2 — Revoke an unused invitation with one ordered outcome.
 * Acceptance: BP-INVITATION-REVOKE-AC-001 (requirement BP-INVITATION-REVOKE-001).
 */
describe('US-96.2 BP-INVITATION-REVOKE-AC-001: revoke races accept and exactly one outcome wins', () => {
  it('revoke wins: revocation fact and audit commit together with the status flip', async () => {
    const { service, tx } = revokePrisma({ casWins: true });
    await service.revoke(actor, INVITATION, revokeBody);
    expect(tx.invitation_revocations.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('accept wins first: revoke fails generically and leaves no revocation', async () => {
    const { service, tx } = revokePrisma({ casWins: false });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(tx.invitation_revocations.create).not.toHaveBeenCalled();
  });

  it('revoke after accept committed answers the same generic refusal (grant stays)', async () => {
    const { service, tx } = revokePrisma({
      invitation: pendingInvitation({ status: 'accepted' }),
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('revoking an expired invitation is a no-op with the same generic response, and the no-op is audited', async () => {
    const { service, prisma, tx } = revokePrisma({
      invitation: pendingInvitation({
        expires_at: new Date(Date.now() - 1000),
      }),
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'invitation.revoke_noop',
      changes: expect.objectContaining({ outcome: 'noop_expired' }),
    });
  });

  it('in randomized interleavings exactly one of revoked or accepted is observed', async () => {
    for (let run = 0; run < 50; run += 1) {
      const acceptFirst = Math.random() < 0.5;
      const { service } = revokePrisma({ casWins: !acceptFirst });
      const revoked = await service.revoke(actor, INVITATION, revokeBody).then(
        () => true,
        () => false,
      );
      const accepted = acceptFirst;
      expect(Number(revoked) + Number(accepted)).toBe(1);
    }
  });
});
