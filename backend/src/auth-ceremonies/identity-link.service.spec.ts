import { ForbiddenException } from '@nestjs/common';
import { IdentityLinkService } from './identity-link.service';
import { claimEffect, settleEffect } from './ceremony-effect.helper';

jest.mock('./ceremony-effect.helper', () => ({
  effectDigest: jest.fn((x: unknown) => `digest:${JSON.stringify(x)}`),
  claimEffect: jest.fn(),
  settleEffect: jest.fn(),
}));

const claim = claimEffect as jest.Mock;
const settle = settleEffect as jest.Mock;
const snap = { subjectId: 'p1', tenantId: 't1', leafSchoolId: 'sch1' } as never;
const values = (call: unknown[]) => (call[0] as { values: unknown[] }).values;

function build() {
  const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  const authz = { require: jest.fn() };
  const provider = {
    verifyIdentityProof: jest
      .fn()
      .mockResolvedValue({ kind: 'ok', value: { providerSubject: 'sub-1' } }),
  };
  return {
    tx,
    prisma,
    authz,
    provider,
    svc: new IdentityLinkService(
      prisma as never,
      authz as never,
      provider as never,
    ),
  };
}
const linkInput = { provider: 'google', proof: 'pr', intent_id: 'i1' };

beforeEach(() => {
  jest.resetAllMocks();
  claim.mockResolvedValue({ kind: 'fresh' });
});

describe('IdentityLinkService.link', () => {
  it('requires identity.link at aal2 on the live tenant and leaf school', async () => {
    const t = build();
    t.tx.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'link1' }]);
    await t.svc.link(snap, linkInput);
    expect(t.authz.require).toHaveBeenCalledWith(snap, {
      capability: 'identity.link',
      tenantId: 't1',
      leafSchoolId: 'sch1',
      minimumAssurance: 'aal2',
    });
  });

  it('denial from the snapshot stops everything before the provider is called', async () => {
    const t = build();
    t.authz.require.mockImplementation(() => {
      throw new Error('denied');
    });
    await expect(t.svc.link(snap, linkInput)).rejects.toThrow('denied');
    expect(t.provider.verifyIdentityProof).not.toHaveBeenCalled();
    expect(t.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a snapshot without a tenant is refused (403) before the snapshot check, never coerced', async () => {
    const t = build();
    await expect(
      t.svc.link(
        { subjectId: 'p1', tenantId: null, leafSchoolId: null } as never,
        linkInput,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.authz.require).not.toHaveBeenCalled();
    expect(t.provider.verifyIdentityProof).not.toHaveBeenCalled();
    expect(t.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('links after fresh proof, inserting under the actor tenant and principal, and settles the effect', async () => {
    const t = build();
    t.tx.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'link1' }]);
    await expect(t.svc.link(snap, linkInput)).resolves.toEqual({
      id: 'link1',
      status: 'linked',
    });
    expect(t.provider.verifyIdentityProof).toHaveBeenCalledWith(
      'p1',
      'google',
      'pr',
    );
    expect(values(t.tx.$queryRaw.mock.calls[1])).toEqual([
      't1',
      'p1',
      'google',
      'sub-1',
      'i1',
    ]);
    expect(claim.mock.calls[0][1]).toMatchObject({
      operation: 'auth.identities.link',
      actorId: 'p1',
      scope: 't1',
      intentId: 'i1',
    });
    expect(settle).toHaveBeenCalledWith(t.tx, expect.anything(), 'link1');
  });

  it('degrades to the opaque unavailable error when the provider is unavailable', async () => {
    const t = build();
    t.provider.verifyIdentityProof.mockResolvedValue({ kind: 'unavailable' });
    await expect(t.svc.link(snap, linkInput)).rejects.toBeDefined();
    expect(t.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a rejected proof reaches the policy as PROOF_REQUIRED and inserts nothing', async () => {
    const t = build();
    t.provider.verifyIdentityProof.mockResolvedValue({ kind: 'rejected' });
    await expect(t.svc.link(snap, linkInput)).rejects.toMatchObject({
      message: 'This identity cannot be linked.',
    });
    expect(t.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(settle).not.toHaveBeenCalled();
  });

  it('a subject held by another principal is a conflict, never a merge', async () => {
    const t = build();
    t.tx.$queryRaw.mockResolvedValueOnce([{ principal_id: 'other' }]);
    await expect(t.svc.link(snap, linkInput)).rejects.toMatchObject({
      message: 'This identity cannot be linked.',
    });
    expect(t.tx.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('replays the first outcome for the exact same intent without touching the tables', async () => {
    const t = build();
    claim.mockResolvedValue({ kind: 'replay', resultRef: 'link-first' });
    await expect(t.svc.link(snap, linkInput)).resolves.toEqual({
      id: 'link-first',
      status: 'linked',
    });
    expect(t.tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('a replay without a result reference is processed again, not trusted', async () => {
    const t = build();
    claim.mockResolvedValue({ kind: 'replay', resultRef: null });
    t.tx.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'link2' }]);
    await expect(t.svc.link(snap, linkInput)).resolves.toMatchObject({
      id: 'link2',
    });
  });
});

describe('IdentityLinkService.unlink', () => {
  const input = { link_id: 'l1', intent_id: 'i1' };
  const mine = (id: string) => ({ id, principal_id: 'p1' });

  it('requires identity.unlink at aal2', async () => {
    const t = build();
    t.authz.require.mockImplementation(() => {
      throw new Error('denied');
    });
    await expect(t.svc.unlink(snap, input)).rejects.toThrow('denied');
    expect(t.authz.require.mock.calls[0][1]).toMatchObject({
      capability: 'identity.unlink',
      minimumAssurance: 'aal2',
    });
    expect(t.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('unlinks an owned link, predicated on tenant and principal, and fences every session', async () => {
    const t = build();
    t.tx.$queryRaw.mockResolvedValueOnce([mine('l1'), mine('l2')]);
    await expect(t.svc.unlink(snap, input)).resolves.toEqual({
      id: 'l1',
      status: 'unlinked',
    });
    expect(values(t.tx.$queryRaw.mock.calls[0])).toEqual(['t1', 'p1', 'l1']);
    expect(values(t.tx.$queryRaw.mock.calls[1])).toEqual(['l1', 't1', 'p1']);
    expect(values(t.tx.$queryRaw.mock.calls[2])).toEqual(['p1']);
    expect(settle).toHaveBeenCalledWith(t.tx, expect.anything(), 'l1');
  });

  it('refuses to remove the last sign-in method', async () => {
    const t = build();
    t.tx.$queryRaw.mockResolvedValueOnce([mine('l1')]);
    await expect(t.svc.unlink(snap, input)).rejects.toMatchObject({
      message: 'The last sign-in method cannot be removed.',
    });
    expect(t.tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(settle).not.toHaveBeenCalled();
  });

  it('refuses another principal link or an unknown link with the generic refusal', async () => {
    const t = build();
    t.tx.$queryRaw.mockResolvedValueOnce([
      { id: 'l1', principal_id: 'other' },
      mine('l2'),
    ]);
    await expect(t.svc.unlink(snap, input)).rejects.toMatchObject({
      message: 'This identity cannot be unlinked.',
    });
    t.tx.$queryRaw.mockResolvedValueOnce([mine('l2')]);
    await expect(t.svc.unlink(snap, input)).rejects.toMatchObject({
      message: 'This identity cannot be unlinked.',
    });
  });

  it('replays the first unlink without touching the tables', async () => {
    const t = build();
    claim.mockResolvedValue({ kind: 'replay', resultRef: 'l1' });
    await expect(t.svc.unlink(snap, input)).resolves.toEqual({
      id: 'l1',
      status: 'unlinked',
    });
    expect(t.tx.$queryRaw).not.toHaveBeenCalled();
  });
});
