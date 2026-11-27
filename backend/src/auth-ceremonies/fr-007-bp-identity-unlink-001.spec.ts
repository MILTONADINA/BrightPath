import { IdentityLinkService } from './identity-link.service';
import {
  createIdentityDb,
  P1,
  P2,
  proofProvider,
  snapshotFor,
  T1,
} from './identity-ceremony-db.spec-helper';

// FR-007 / BP-IDENTITY-UNLINK-001 through the real IdentityLinkService.

const build = () => {
  const h = createIdentityDb([
    { id: P1, tenant_id: T1 },
    { id: P2, tenant_id: T1 },
  ]);
  const svc = new IdentityLinkService(
    h.prisma,
    h.authz,
    proofProvider({}) as never,
  );
  const seed = (principal: string, subject: string, tenant = T1) => {
    const id = `seed-${h.db.links.length + 1}`;
    h.db.links.push({
      id,
      tenant,
      principal,
      provider: 'google',
      subject,
      state: 'active',
    });
    return id;
  };
  return { ...h, svc, seed };
};
const cap = (p: string) => snapshotFor(p, ['identity.unlink']);

describe('BP-IDENTITY-UNLINK-001 FR-007', () => {
  it('BP-IDENTITY-UNLINK-001 FR-006 FR-007: removes one of two identities and fences every active session of the actor', async () => {
    const h = build();
    const a = h.seed(P1, 'google:a');
    const b = h.seed(P1, 'google:b');
    await expect(
      h.svc.unlink(await cap(P1), { link_id: a, intent_id: 'intent-u-01' }),
    ).resolves.toEqual({ id: a, status: 'unlinked' });
    expect(h.db.links.map((l) => [l.id, l.state])).toEqual([
      [a, 'unlinked'],
      [b, 'active'],
    ]);
    expect(h.db.fenced).toEqual([P1]);
  });

  it('BP-IDENTITY-UNLINK-001 FR-007: the last factor cannot be removed, nothing changes and no session is fenced', async () => {
    const h = build();
    const only = h.seed(P1, 'google:a');
    await expect(
      h.svc.unlink(await cap(P1), { link_id: only, intent_id: 'intent-u-02' }),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.IDENTITY.LAST_FACTOR' },
    });
    expect(h.db.links[0].state).toBe('active');
    expect(h.db.fenced).toEqual([]);
  });

  it("BP-IDENTITY-UNLINK-001 FR-007: another person's identity is never detached, answered with the generic refusal", async () => {
    const h = build();
    h.seed(P1, 'google:a');
    h.seed(P1, 'google:b');
    const theirs = h.seed(P2, 'google:c');
    await expect(
      h.svc.unlink(await cap(P1), {
        link_id: theirs,
        intent_id: 'intent-u-03',
      }),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.REFUSED' },
    });
    expect(h.db.links.find((l) => l.id === theirs)?.state).toBe('active');
    expect(h.db.fenced).toEqual([]);
  });

  it('BP-IDENTITY-UNLINK-001 FR-007: a link in another tenant is not visible to the actor', async () => {
    const h = build();
    h.seed(P1, 'google:a');
    h.seed(P1, 'google:b');
    const foreign = h.seed(
      P2,
      'google:c',
      '10000000-0000-4000-8000-0000000000a2',
    );
    await expect(
      h.svc.unlink(await cap(P1), {
        link_id: foreign,
        intent_id: 'intent-u-04',
      }),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.REFUSED' },
    });
    expect(h.db.links.find((l) => l.id === foreign)?.state).toBe('active');
  });

  it('BP-IDENTITY-UNLINK-001 FR-007: a removed credential cannot be removed again or count as a remaining factor', async () => {
    const h = build();
    const a = h.seed(P1, 'google:a');
    const b = h.seed(P1, 'google:b');
    const s = await cap(P1);
    await h.svc.unlink(s, { link_id: a, intent_id: 'intent-u-05' });
    await expect(
      h.svc.unlink(s, { link_id: a, intent_id: 'intent-u-06' }),
    ).rejects.toMatchObject({ response: { code: 'AUTH.CEREMONY.REFUSED' } });
    // The only remaining active link is now the last factor.
    await expect(
      h.svc.unlink(s, { link_id: b, intent_id: 'intent-u-07' }),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.IDENTITY.LAST_FACTOR' },
    });
  });

  it('BP-IDENTITY-UNLINK-001 FR-007: a lost response replays the same unlink without a second session fence', async () => {
    const h = build();
    const a = h.seed(P1, 'google:a');
    h.seed(P1, 'google:b');
    const s = await cap(P1);
    const first = await h.svc.unlink(s, {
      link_id: a,
      intent_id: 'intent-u-08',
    });
    const again = await h.svc.unlink(s, {
      link_id: a,
      intent_id: 'intent-u-08',
    });
    expect(again).toEqual(first);
    expect(h.db.fenced).toEqual([P1]);
  });

  it('BP-IDENTITY-UNLINK-001 FR-007: without aal2 or the exact capability nothing is removed', async () => {
    const h = build();
    const a = h.seed(P1, 'google:a');
    h.seed(P1, 'google:b');
    await expect(
      h.svc.unlink(
        await snapshotFor(P1, ['identity.unlink'], { assurance: 'aal1' }),
        { link_id: a, intent_id: 'intent-u-09' },
      ),
    ).rejects.toMatchObject({ response: { code: 'AUTH.CAPABILITY.DENIED' } });
    await expect(
      h.svc.unlink(await snapshotFor(P1, ['identity.link']), {
        link_id: a,
        intent_id: 'intent-u-10',
      }),
    ).rejects.toMatchObject({ response: { code: 'AUTH.CAPABILITY.DENIED' } });
    expect(h.db.links[0].state).toBe('active');
    expect(h.db.fenced).toEqual([]);
  });
});
