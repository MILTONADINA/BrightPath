import { IdentityLinkService } from './identity-link.service';
import {
  createIdentityDb,
  P1,
  P2,
  proofProvider,
  snapshotFor,
} from './identity-ceremony-db.spec-helper';

// FR-006 / BP-IDENTITY-LINK-001 through the real IdentityLinkService and real
// AuthorizationSnapshotService; only the database and provider are faked.

const U = [
  { id: P1, tenant_id: '10000000-0000-4000-8000-0000000000a1' },
  { id: P2, tenant_id: '10000000-0000-4000-8000-0000000000a1' },
];
const build = (proofs: Record<string, string>, outage = false) => {
  const h = createIdentityDb(U);
  const provider = proofProvider(proofs, outage);
  return {
    ...h,
    provider,
    svc: new IdentityLinkService(h.prisma, h.authz, provider as never),
  };
};
const input = (proof: string, intent: string) => ({
  provider: 'google',
  proof,
  intent_id: intent,
});

describe('BP-IDENTITY-LINK-001 FR-006', () => {
  it('BP-IDENTITY-LINK-001 FR-006: links one provider identity to the existing principal after fresh proof', async () => {
    const h = build({ okp: 'sub-a' });
    const r = await h.svc.link(
      await snapshotFor(P1, ['identity.link']),
      input('okp', 'intent-l-01'),
    );
    expect(r.status).toBe('linked');
    expect(h.db.links).toEqual([
      expect.objectContaining({
        principal: P1,
        subject: 'google:sub-a',
        state: 'active',
      }),
    ]);
  });

  it('BP-IDENTITY-LINK-001 FR-006: proof replay fails and creates no second link', async () => {
    const h = build({ okp: 'sub-a' });
    const s = await snapshotFor(P1, ['identity.link']);
    await h.svc.link(s, input('okp', 'intent-l-01'));
    await expect(
      h.svc.link(s, input('okp', 'intent-l-02')),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.IDENTITY.LINK_CONFLICT' },
    });
    expect(h.db.links).toHaveLength(1);
  });

  it('BP-IDENTITY-LINK-001 FR-006: lost proof (rejected by provider) fails without a link', async () => {
    const h = build({});
    await expect(
      h.svc.link(
        await snapshotFor(P1, ['identity.link']),
        input('nope', 'intent-l-03'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.IDENTITY.LINK_CONFLICT' },
    });
    expect(h.db.links).toHaveLength(0);
  });

  it('BP-IDENTITY-LINK-001 FR-006: a subject already linked to another principal is a conflict, never a merge or scope widening', async () => {
    const h = build({ p1: 'sub-a', p2: 'sub-a' });
    await h.svc.link(
      await snapshotFor(P1, ['identity.link']),
      input('p1', 'intent-l-04'),
    );
    await expect(
      h.svc.link(
        await snapshotFor(P2, ['identity.link']),
        input('p2', 'intent-l-05'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.IDENTITY.LINK_CONFLICT' },
    });
    expect(h.db.links).toEqual([expect.objectContaining({ principal: P1 })]);
    expect(h.db.fenced).toEqual([]);
  });

  it('BP-IDENTITY-LINK-001 FR-006: re-linking an already linked subject to the same principal fails', async () => {
    const h = build({ p1: 'sub-a', p2: 'sub-a' });
    const s = await snapshotFor(P1, ['identity.link']);
    await h.svc.link(s, input('p1', 'intent-l-06'));
    await expect(
      h.svc.link(s, input('p2', 'intent-l-07')),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.IDENTITY.LINK_CONFLICT' },
    });
    expect(h.db.links).toHaveLength(1);
  });

  it('BP-IDENTITY-LINK-001 FR-006: a session without aal2 (session theft) is denied before the provider is even asked', async () => {
    const h = build({ okp: 'sub-a' });
    await expect(
      h.svc.link(
        await snapshotFor(P1, ['identity.link'], { assurance: 'aal1' }),
        input('okp', 'intent-l-08'),
      ),
    ).rejects.toMatchObject({ response: { code: 'AUTH.CAPABILITY.DENIED' } });
    expect(h.provider.calls).toEqual([]);
    expect(h.db.links).toHaveLength(0);
  });

  it('BP-IDENTITY-LINK-001 FR-006: email equality never links: two principals with different provider subjects stay separate', async () => {
    // The contact email is not an input at all; each principal only gets a
    // link for the subject its own fresh proof returned.
    const h = build({ p1: 'sub-a', p2: 'sub-b' });
    await h.svc.link(
      await snapshotFor(P1, ['identity.link']),
      input('p1', 'intent-l-09'),
    );
    await h.svc.link(
      await snapshotFor(P2, ['identity.link']),
      input('p2', 'intent-l-10'),
    );
    expect(h.db.links.map((l) => [l.principal, l.subject])).toEqual([
      [P1, 'google:sub-a'],
      [P2, 'google:sub-b'],
    ]);
  });

  it('BP-IDENTITY-LINK-001 FR-006: provider outage keeps the control unavailable and writes nothing', async () => {
    const h = build({ okp: 'sub-a' }, true);
    await expect(
      h.svc.link(
        await snapshotFor(P1, ['identity.link']),
        input('okp', 'intent-l-11'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'AUTH.CEREMONY.UNAVAILABLE' },
    });
    expect(h.db.links).toHaveLength(0);
    expect(h.db.txOpened).toBe(0);
  });

  it('BP-IDENTITY-LINK-001 FR-006: a lost response replays the same link for the same intent, one link only', async () => {
    // Proofs are single-use, so the retry carries a fresh proof for the same subject.
    const h = build({ okp: 'sub-a', okp2: 'sub-a' });
    const s = await snapshotFor(P1, ['identity.link']);
    const a = await h.svc.link(s, input('okp', 'intent-l-12'));
    const b = await h.svc.link(s, input('okp2', 'intent-l-12'));
    expect(b).toEqual(a);
    expect(h.db.links).toHaveLength(1);
  });
});
