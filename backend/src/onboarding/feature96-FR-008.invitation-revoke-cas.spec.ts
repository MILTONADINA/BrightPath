import {
  BASE_VERSION,
  INVITATION,
  TENANT,
  actor,
  revokeBody,
  revokePrisma,
} from './invitation-revoke.spec-helper';
import { claimInvitation } from './onboarding-invitation-acceptance.guard';

describe('Feature 96 FR-008 (BP-INVITATION-REVOKE-001): revoke and accept ordered by one compare-and-set', () => {
  it('revoke CAS re-states status, version, token digest, tenant and database-time expiry', async () => {
    const { service, tx } = revokePrisma();
    await service.revoke(actor, INVITATION, revokeBody);
    const sql = tx.$queryRaw.mock.calls[0][0];
    const text = sql.strings.join('?');
    expect(text).toContain("status = 'pending'");
    expect(text).toContain('expires_at > now()');
    expect(text).toContain('invitation_token =');
    expect(text).toContain(
      'floor(extract(epoch FROM updated_at) * 1000)::bigint =',
    );
    expect(sql.values).toEqual(
      expect.arrayContaining([INVITATION, TENANT, BASE_VERSION]),
    );
  });

  it('when the CAS loses (accept won first) revoke fails generically and records no revocation', async () => {
    const { service, tx } = revokePrisma({ casWins: false });
    await expect(
      service.revoke(actor, INVITATION, revokeBody),
    ).rejects.toMatchObject({
      code: 'INVITATION.NOT_REVOCABLE',
    });
    expect(tx.invitation_revocations.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('accept claims only a still-pending row, so a revoked invitation can never be claimed', async () => {
    const tx = {
      user_invitations_v2: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      organizations: { findFirst: jest.fn() },
    };
    await expect(
      claimInvitation(
        tx as never,
        {
          id: INVITATION,
          tenant_id: TENANT,
          organization_id: null,
          role: 'principal',
          email: 'a@b.c',
        },
        'digest',
        new Date(),
      ),
    ).rejects.toThrow();
    expect(
      tx.user_invitations_v2.updateMany.mock.calls[0][0].where.status,
    ).toBe('pending');
  });
});
