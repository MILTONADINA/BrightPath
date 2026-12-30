import {
  ACTOR,
  INTENT,
  INVITATION,
  SCHOOL,
  actor,
  pendingInvitation,
  revokeBody,
  revokePrisma,
} from './invitation-revoke.spec-helper';
import { InvitationRevokeController } from './invitation-revoke.controller';

describe('Feature 96 FR-011 (BP-INVITATION-REVOKE-001): current authority, ceiling, rate limit and intent idempotency', () => {
  it('re-reads the actor role rows at revoke time (never a cached role)', async () => {
    const { service, prisma } = revokePrisma();
    await service.revoke(actor, INVITATION, revokeBody);
    expect(prisma.user_roles.findMany).toHaveBeenCalled();
  });

  it('refuses an invitation above the actor delegation ceiling', async () => {
    const { service } = revokePrisma({
      roles: [{ role: 'admin', organization_id: SCHOOL }],
      invitation: pendingInvitation({ role: 'principal' }),
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
  });

  it('refuses an operator invitation to a school administrator and to the operator', async () => {
    for (const roles of [
      [{ role: 'admin', organization_id: SCHOOL }],
      [{ role: 'platform_admin', organization_id: null }],
    ]) {
      const { service } = revokePrisma({
        roles,
        invitation: pendingInvitation({
          role: 'platform_admin',
          organization_id: null,
        }),
      });
      await expect(
        service.revoke(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({
        code: 'INVITATION.NOT_REVOCABLE',
      });
    }
  });

  it('a repeat with the same intent id returns the stored outcome without a second write', async () => {
    const { service, prisma, tx } = revokePrisma({
      replay: {
        invitation_id: INVITATION,
        actor_id: ACTOR,
        reason_class: 'wrong_recipient',
        revoked_version: '123',
      },
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).resolves.toEqual({
      invitation_id: INVITATION,
      status: 'revoked',
      version: '123',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('the same intent id for a different invitation is refused', async () => {
    const { service } = revokePrisma({
      replay: {
        invitation_id: 'other',
        actor_id: ACTOR,
        reason_class: 'wrong_recipient',
        revoked_version: '1',
      },
    });
    await expect(
      service.revoke(actor, INVITATION, { ...revokeBody, intent_id: INTENT }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it.each(['teacher', 'admin'])(
    'SEC-022: a stored outcome cannot bypass the current %s delegation ceiling',
    async (role) => {
      const { service, prisma, tx } = revokePrisma({
        roles: [{ role, organization_id: SCHOOL }],
        invitation: pendingInvitation({ status: 'revoked', role: 'principal' }),
        replay: {
          invitation_id: INVITATION,
          actor_id: ACTOR,
          reason_class: revokeBody.reason_class,
          revoked_version: '123',
        },
      });
      await expect(
        service.revoke(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({
        code: 'INVITATION.NOT_REVOCABLE',
      });
      expect(prisma.invitation_revocations.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it.each([INVITATION, 'different-invitation'])(
    'SEC-022: a hidden target is refused before replay or intent conflict (%s)',
    async (storedId) => {
      const { service, prisma, tx } = revokePrisma({
        invitation: null,
        replay: {
          invitation_id: storedId,
          actor_id: ACTOR,
          reason_class: revokeBody.reason_class,
          revoked_version: '123',
        },
      });
      await expect(
        service.revoke(actor, INVITATION, revokeBody),
      ).rejects.toMatchObject({
        code: 'RESOURCE.NOT_FOUND',
      });
      expect(prisma.invitation_revocations.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it('SEC-022: a still-authorized caller can replay a terminal invitation without writing', async () => {
    const { service, prisma, tx } = revokePrisma({
      invitation: pendingInvitation({ status: 'revoked' }),
      replay: {
        invitation_id: INVITATION,
        actor_id: ACTOR,
        reason_class: revokeBody.reason_class,
        revoked_version: '123',
      },
    });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).resolves.toEqual({
      invitation_id: INVITATION,
      status: 'revoked',
      version: '123',
    });
    expect(prisma.user_roles.findMany).toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('the revoke route carries a revoke-specific throttle', () => {
    const handler = InvitationRevokeController.prototype.revoke;
    const keys = Reflect.getMetadataKeys(handler).map(String);
    expect(keys.some((k) => k.startsWith('THROTTLER:LIMIT'))).toBe(true);
  });
});
