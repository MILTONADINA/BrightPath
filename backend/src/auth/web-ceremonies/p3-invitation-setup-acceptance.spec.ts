import { randomUUID } from 'node:crypto';
import { InvitationSetupCeremony } from './invitation-setup.helper';
import { p3InvitationWorld } from '../../identity/p3-invitation-world.spec-helper';
import { roleGrantInvitationPorts } from '../role-grants/role-grant-invitation.ports';
import { TENANT_A, SCHOOL_A, TENANT_B } from '../role-grants/role-grants.spec-helper';
import { resetPurposeKeysForTest } from '../../common/purpose-keys.helper';
import { ceremonyLinkInvalid } from './ceremony-errors.helper';

function fixture() {
  const world = p3InvitationWorld();
  const ceremony = new InvitationSetupCeremony({
    db: world.prisma, provider: world.provider, signals: { emit: () => undefined },
    acceptance: { prisma: world.prisma, ports: roleGrantInvitationPorts(world.prisma) },
    successFloorMs: 0, refusalFloorMs: 0,
  });
  const input = { token: world.token, contactEmail: world.recipient,
    newPassword: 'Practice-Only-Password42!', intentId: randomUUID() };
  return { ...world, ceremony, input };
}

describe('P3 combined setup/acceptance (unit database; real grant and consume primitives)', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeEach(() => { process.env.ENCRYPTION_KEY = 'test-only-p3-acceptance'; resetPurposeKeysForTest(); });
  afterEach(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY; else process.env.ENCRYPTION_KEY = saved;
    resetPurposeKeysForTest();
  });

  it('setup consumes the invitation, writes only its school-scoped grant and issues no session', async () => {
    const w = fixture();
    await expect(w.ceremony.complete(w.input)).resolves.toBeUndefined();
    expect(w.store.identity_invitations.rows[0]).toMatchObject({ state: 'consumed', consumed_by_subject: w.users[0].id });
    const grants = w.store.access_grants.rows.filter((g) => g.principal_id === w.users[0].id);
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({ tenant_id: TENANT_A, organization_id: SCHOOL_A,
      scope_kind: 'SCHOOL', role: 'school_administrator' });
    expect(w.store.profiles.rows.find((p) => p.id === w.users[0].id)?.tenant_id).toBe(TENANT_A);
    expect(w.users[0].password).toBe(w.input.newPassword);
    expect(w.provider.createEmailPasswordSubject).toHaveBeenCalledTimes(1);
  });

  it.each(['replayed', 'expired', 'foreign', 'revoked'])(
    '%s setup tokens have the uniform invalid-link answer and write no new grant', async (kind) => {
      const w = fixture();
      if (kind === 'replayed') await w.ceremony.complete(w.input);
      if (kind === 'expired') w.source.expires_at = new Date(0);
      if (kind === 'foreign') w.input.contactEmail = 'foreign@example.test';
      if (kind === 'revoked') w.source.state = 'revoked';
      const before = w.store.access_grants.rows.length;
      await expect(w.ceremony.complete(w.input)).rejects.toMatchObject({ code: ceremonyLinkInvalid().code });
      expect(w.store.access_grants.rows).toHaveLength(before);
    },
  );

  it('concurrent double-use has exactly one winner, one provider create and one grant', async () => {
    const w = fixture();
    const results = await Promise.allSettled([
      w.ceremony.complete(w.input),
      w.ceremony.complete({ ...w.input, intentId: randomUUID(), newPassword: 'Other-Practice-Password42!' }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1);
    const failure = results.find((r) => r.status === 'rejected');
    expect(failure?.status === 'rejected' ? failure.reason : null).toMatchObject({ code: ceremonyLinkInvalid().code });
    expect(w.provider.createEmailPasswordSubject).toHaveBeenCalledTimes(1);
    expect(w.store.access_grants.rows.filter((g) => g.principal_id === w.users[0].id)).toHaveLength(1);
    expect(w.users[0].password).toBe(w.input.newPassword);
  });

  it('caller-supplied tenant, school and role cannot replace invitation provenance', async () => {
    const w = fixture();
    await w.ceremony.complete({ ...w.input, ...{ tenant_id: TENANT_B,
      school_id: randomUUID(), role: 'platform_operator' } });
    expect(w.store.access_grants.rows.filter((g) => g.principal_id === w.users[0].id)).toEqual([
      expect.objectContaining({ tenant_id: TENANT_A, organization_id: SCHOOL_A, role: 'school_administrator' }),
    ]);
  });

  it('provider failure before subject creation leaves the invitation pending, no grant and no session', async () => {
    const w = fixture();
    w.provider.createEmailPasswordSubject.mockRejectedValue(new Error('test-only-provider-down'));
    await expect(w.ceremony.complete(w.input)).rejects.toMatchObject({ code: 'AUTH.CEREMONY.UNAVAILABLE' });
    expect(w.store.identity_invitations.rows[0].state).toBe('pending');
    expect(w.store.access_grants.rows.filter((g) => g.scope_kind === 'SCHOOL')).toHaveLength(0);
    expect(w.users).toHaveLength(0);
  });
});
