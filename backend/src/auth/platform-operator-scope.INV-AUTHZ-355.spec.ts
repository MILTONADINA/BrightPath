/**
 * INV-AUTHZ-355 / INV-TENANCY-001 (ledger BM-239): the three by-id reads of the
 * platform operator rule state their scope in the query itself.
 */
import { namesOperatorGrant } from './role-grants/platform-grant-ending.helper';
import { platformOperatorAuthorityRead } from './role-grants/role-grant.resolver';
import { ensureInvitationSetupProfile } from './web-ceremonies/invitation-setup.helper';

const ID = '00000000-0000-4000-8000-000000000001';

describe('INV-AUTHZ-355: platform operator reads carry their scope', () => {
  it('asks only for a tenant-less profile when deciding platform authority', async () => {
    const findUnique = jest.fn().mockResolvedValue(null);
    const client = { profiles: { findUnique } };

    const held = await platformOperatorAuthorityRead(client as never, {
      principalId: ID,
      now: new Date(),
    });

    expect(held).toEqual({ rows: [], complete: true });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: ID, tenant_id: null },
      select: { tenant_id: true },
    });
  });

  it('asks only for a tenant-less operator grant when naming an account', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'grant' });

    await expect(
      namesOperatorGrant({ access_grants: { findFirst } } as never, ID),
    ).resolves.toBe(true);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        principal_id: ID,
        tenant_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
      },
      select: { id: true },
    });
  });

  it('neither reads nor writes a profile for an account an operator grant names', async () => {
    const profiles = {
      findUnique: jest.fn().mockResolvedValue({ id: ID }),
      upsert: jest.fn(),
    };
    const access_grants = {
      findFirst: jest.fn().mockResolvedValue({ id: 'grant' }),
    };

    await ensureInvitationSetupProfile(
      { profiles, access_grants } as never,
      ID,
      'person@example.test',
    );

    expect(profiles.findUnique).not.toHaveBeenCalled();
    expect(profiles.upsert).not.toHaveBeenCalled();
  });
});
