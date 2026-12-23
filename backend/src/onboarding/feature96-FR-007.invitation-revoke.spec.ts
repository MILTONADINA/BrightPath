import {
  INVITATION,
  SCHOOL,
  actor,
  pendingInvitation,
  revokeBody,
  revokePrisma,
} from './invitation-revoke.spec-helper';

describe('Feature 96 FR-007 (BP-INVITATION-REVOKE-001): revoke one unused invitation immediately', () => {
  it('a school administrator revokes a staff invitation of their own school', async () => {
    const { service, tx } = revokePrisma();
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).resolves.toMatchObject({
      invitation_id: INVITATION,
      status: 'revoked',
    });
    expect(JSON.stringify(tx.$queryRaw.mock.calls[0][0])).toContain(
      "status = 'revoked'",
    );
  });

  it('a platform role row filed in a school cannot revoke an administrator invitation (INV-AUTHZ-350)', async () => {
    const { service, tx } = revokePrisma({
      roles: [{ role: 'platform_admin', organization_id: null }],
      invitation: pendingInvitation({ role: 'admin' }),
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('a school administrator cannot revoke an administrator invitation', async () => {
    const { service } = revokePrisma({
      roles: [{ role: 'admin', organization_id: SCHOOL }],
      invitation: pendingInvitation({ role: 'admin' }),
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
  });

  it('touches only the invitation: no principal, grant, profile or session is altered', async () => {
    const { service, tx } = revokePrisma();
    await service.revoke(actor, INVITATION, revokeBody);
    expect(tx.user_roles.create).not.toHaveBeenCalled();
    expect(tx.user_roles.update).not.toHaveBeenCalled();
    expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
    expect(tx.profiles.update).not.toHaveBeenCalled();
  });

  it('an unknown or foreign invitation answers a 404 shape', async () => {
    const { service } = revokePrisma({ invitation: null });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
  });
});
