jest.mock('./ceremony-effect.helper', () => ({
  ...jest.requireActual('./ceremony-effect.helper'),
  claimEffect: jest.fn(),
  settleEffect: jest.fn(),
}));

import { IdentityLinkService } from './identity-link.service';
import { IdentityRepairService } from './identity-repair.service';
import { claimEffect, settleEffect } from './ceremony-effect.helper';
import { ErrorCode } from '../common/errors/error-codes';

const snap = { subjectId: 'p-1', tenantId: 't-1', leafSchoolId: 'sch-1' } as never;

function setup() {
  const tx = { $queryRaw: jest.fn(), public_users: { findFirst: jest.fn() } };
  const prisma = { $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)) };
  const authz = { require: jest.fn() };
  const provider = { verifyIdentityProof: jest.fn() };
  (claimEffect as jest.Mock).mockResolvedValue({ kind: 'first' });
  (settleEffect as jest.Mock).mockResolvedValue(undefined);
  return {
    tx,
    authz,
    provider,
    link: new IdentityLinkService(prisma as never, authz as never, provider as never),
    repair: new IdentityRepairService(prisma as never, authz as never),
  };
}

describe('IdentityLinkService.link', () => {
  const input = { provider: 'google', proof: 'pr', intent_id: 'i-1' };

  it('requires the scoped capability at aal2', async () => {
    const { link, authz } = setup();
    authz.require.mockImplementation(() => {
      throw new Error('denied');
    });
    await expect(link.link(snap, input)).rejects.toThrow('denied');
    expect(authz.require).toHaveBeenCalledWith(snap, {
      capability: 'identity.link',
      tenantId: 't-1',
      leafSchoolId: 'sch-1',
      minimumAssurance: 'aal2',
    });
  });

  it('passes an empty tenant for an identity-scope snapshot', async () => {
    const { link, authz } = setup();
    authz.require.mockImplementation(() => {
      throw new Error('denied');
    });
    await expect(link.link({ subjectId: 'p', tenantId: null } as never, input)).rejects.toThrow();
    expect(authz.require.mock.calls[0][1].tenantId).toBe('');
  });

  it('fails closed when the provider is unavailable', async () => {
    const { link, provider } = setup();
    provider.verifyIdentityProof.mockResolvedValue({ kind: 'unavailable' });
    await expect(link.link(snap, input)).rejects.toBeDefined();
    expect(claimEffect).not.toHaveBeenCalled();
  });

  it('links a fresh, unheld identity', async () => {
    const { link, provider, tx } = setup();
    provider.verifyIdentityProof.mockResolvedValue({ kind: 'ok', value: { providerSubject: 'sub' } });
    tx.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'l-1' }]);
    await expect(link.link(snap, input)).resolves.toEqual({ id: 'l-1', status: 'linked' });
    expect((tx.$queryRaw.mock.calls[1][0] as { values: unknown[] }).values).toEqual([
      't-1', 'p-1', 'google', 'sub', 'i-1',
    ]);
    expect(settleEffect).toHaveBeenCalledWith(tx, expect.objectContaining({ scope: 't-1' }), 'l-1');
  });

  it('replays a settled intent', async () => {
    const { link, provider, tx } = setup();
    provider.verifyIdentityProof.mockResolvedValue({ kind: 'ok', value: { providerSubject: 'sub' } });
    (claimEffect as jest.Mock).mockResolvedValue({ kind: 'replay', resultRef: 'l-0' });
    await expect(link.link(snap, input)).resolves.toEqual({ id: 'l-0', status: 'linked' });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a collision with another principal and a rejected proof', async () => {
    const { link, provider, tx } = setup();
    provider.verifyIdentityProof.mockResolvedValue({ kind: 'ok', value: { providerSubject: 'sub' } });
    tx.$queryRaw.mockResolvedValueOnce([{ principal_id: 'p-other' }]);
    await expect(link.link(snap, input)).rejects.toMatchObject({
      code: ErrorCode.AUTH_IDENTITY_LINK_CONFLICT,
    });
    provider.verifyIdentityProof.mockResolvedValue({ kind: 'rejected' });
    (claimEffect as jest.Mock).mockResolvedValue({ kind: 'replay', resultRef: null });
    tx.$queryRaw.mockResolvedValueOnce([]);
    await expect(link.link(snap, input)).rejects.toMatchObject({
      code: ErrorCode.AUTH_IDENTITY_LINK_CONFLICT,
    });
  });
});

describe('IdentityLinkService.unlink', () => {
  const input = { link_id: 'l-1', intent_id: 'i-1' };

  it('unlinks one of several own links and fences sessions', async () => {
    const { link, tx } = setup();
    tx.$queryRaw
      .mockResolvedValueOnce([
        { id: 'l-1', principal_id: 'p-1' },
        { id: 'l-2', principal_id: 'p-1' },
      ])
      .mockResolvedValue([]);
    await expect(link.unlink(snap, input)).resolves.toEqual({ id: 'l-1', status: 'unlinked' });
    expect((tx.$queryRaw.mock.calls[2][0] as { sql: string }).sql).toContain('bff_revoke_all');
    expect(settleEffect).toHaveBeenCalled();
  });

  it('replays a settled unlink', async () => {
    const { link, tx } = setup();
    (claimEffect as jest.Mock).mockResolvedValue({ kind: 'replay', resultRef: 'l-1' });
    await expect(link.unlink(snap, input)).resolves.toEqual({ id: 'l-1', status: 'unlinked' });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses removing the last sign-in method', async () => {
    const { link, tx } = setup();
    tx.$queryRaw.mockResolvedValueOnce([{ id: 'l-1', principal_id: 'p-1' }]);
    await expect(link.unlink(snap, input)).rejects.toMatchObject({
      code: ErrorCode.AUTH_IDENTITY_LAST_FACTOR,
    });
  });

  it("refuses another principal's link or an unknown link", async () => {
    const { link, tx } = setup();
    tx.$queryRaw.mockResolvedValueOnce([{ id: 'l-1', principal_id: 'p-other' }]);
    await expect(link.unlink(snap, input)).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_REFUSED,
    });
    tx.$queryRaw.mockResolvedValueOnce([]);
    await expect(link.unlink(snap, input)).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_REFUSED,
    });
  });
});

describe('IdentityRepairService.split', () => {
  const input = {
    evidence_refs: ['ev-1'],
    moves: [{ record_type: 'grade', record_id: 'g-1', settled: false }],
    intent_id: 'i-1',
  };

  it('refuses an invalid plan before any write', async () => {
    const { repair, tx } = setup();
    await expect(repair.split(snap, 'src', { ...input, evidence_refs: [] })).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_REFUSED,
      details: { reason: 'EVIDENCE_REQUIRED' },
    });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a source principal outside the tenant', async () => {
    const { repair, tx } = setup();
    tx.public_users.findFirst.mockResolvedValue(null);
    await expect(repair.split(snap, 'src', input)).rejects.toMatchObject({
      code: ErrorCode.AUTH_CEREMONY_REFUSED,
    });
    expect(tx.public_users.findFirst.mock.calls[0][0].where).toEqual({ id: 'src', tenant_id: 't-1' });
  });

  it('records the case and fences the source sessions', async () => {
    const { repair, tx, authz } = setup();
    tx.public_users.findFirst.mockResolvedValue({ id: 'src' });
    tx.$queryRaw.mockResolvedValueOnce([{ id: 'case-1' }]).mockResolvedValue([]);
    await expect(repair.split(snap, 'src', input)).resolves.toEqual({
      id: 'case-1',
      status: 'split_recorded',
    });
    expect(authz.require.mock.calls[0][1].capability).toBe('identity.repair.split');
    expect((tx.$queryRaw.mock.calls[1][0] as { sql: string }).sql).toContain('bff_revoke_all');
    expect(settleEffect).toHaveBeenCalledWith(tx, expect.anything(), 'case-1');
  });

  it('replays the same case for a retried intent', async () => {
    const { repair, tx } = setup();
    (claimEffect as jest.Mock).mockResolvedValue({ kind: 'replay', resultRef: 'case-1' });
    await expect(
      repair.split({ subjectId: 'p-1', tenantId: null } as never, 'src', input),
    ).resolves.toEqual({ id: 'case-1', status: 'split_recorded' });
    expect(tx.public_users.findFirst).not.toHaveBeenCalled();
  });
});
