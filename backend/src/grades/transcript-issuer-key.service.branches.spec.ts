import { ConflictException } from '@nestjs/common';
import { TranscriptIssuerKeyService } from './transcript-issuer-key.service';
import * as store from './transcript-issuer-key-store.helper';
import * as state from './transcript-issuer-key-state.helper';

jest.mock('./transcript-issuer-key-store.helper');
jest.mock('./transcript-issuer-key-state.helper');

const T = 't1';
const m = (f: unknown) => f as jest.Mock;
const regDto = {
  intent_id: 'i1',
  issuer_id: 'iss1',
  public_key_pem: 'PEM',
  custody_ref: 'vault://k',
} as never;
const revDto = { intent_id: 'r1', reason: '  compromised  ' } as never;

function setup() {
  const tx = {
    transcript_issuer_keys: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    transcript_issuer_key_events: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    transcript_issuer_keys: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(),
    },
    transcript_issuer_key_events: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return {
    tx,
    prisma,
    audit,
    svc: new TranscriptIssuerKeyService(prisma as never, audit as never),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  m(store.isUniqueViolation).mockImplementation(
    (e: any) => e?.code === 'P2002',
  );
  m(state.assertSameRegistration).mockImplementation((row: unknown) => row);
  m(store.assertSameRevocation).mockImplementation((row: unknown) => row);
});

describe('register', () => {
  it('replays a committed intent through the same-registration check without validating the key again', async () => {
    const { prisma, svc } = setup();
    const replay = { id: 'k1' };
    prisma.transcript_issuer_keys.findFirst.mockResolvedValue(replay);
    await expect(svc.register(T, 'u1', regDto)).resolves.toBe(replay);
    expect(state.assertSameRegistration).toHaveBeenCalledWith(replay, regDto);
    expect(state.assertEd25519PublicKey).not.toHaveBeenCalled();
  });

  it('registers version 1 with no superseded event and audits it', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_issuer_keys.create.mockResolvedValue({ id: 'k1' });
    await expect(svc.register(T, 'u1', regDto)).resolves.toEqual({ id: 'k1' });
    expect(state.assertEd25519PublicKey).toHaveBeenCalledWith('PEM');
    expect(
      tx.transcript_issuer_keys.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      issuer_id: 'iss1',
      key_version: 1,
      algorithm: 'ed25519',
      custody_ref: 'vault://k',
      registered_by: 'u1',
    });
    expect(store.appendSupersededEvent).not.toHaveBeenCalled();
    expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
      issuer_id: 'iss1',
      key_version: 1,
      algorithm: 'ed25519',
      supersedes_version: null,
    });
  });

  it('rotation supersedes the prior version in the same transaction', async () => {
    const { tx, audit, svc } = setup();
    tx.transcript_issuer_keys.findFirst.mockResolvedValue({ key_version: 3 });
    tx.transcript_issuer_keys.create.mockResolvedValue({ id: 'k4' });
    await svc.register(T, 'u1', regDto);
    expect(
      tx.transcript_issuer_keys.create.mock.calls[0][0].data.key_version,
    ).toBe(4);
    expect(store.appendSupersededEvent).toHaveBeenCalledWith(tx, T, 'u1', {
      issuerId: 'iss1',
      keyVersion: 3,
      supersededBy: 4,
    });
    expect(audit.logAwait.mock.calls[0][0].changes.supersedes_version).toBe(3);
  });

  it('handles a unique race: replay, lost version, and other errors', async () => {
    const { tx, prisma, svc } = setup();
    tx.transcript_issuer_keys.create.mockRejectedValue({ code: 'P2002' });
    const raced = { id: 'k-raced' };
    prisma.transcript_issuer_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(raced);
    await expect(svc.register(T, 'u1', regDto)).resolves.toBe(raced);
    prisma.transcript_issuer_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(svc.register(T, 'u1', regDto)).rejects.toThrow(
      'concurrent issuer key registration won the version',
    );
    const boom = new Error('boom');
    tx.transcript_issuer_keys.create.mockRejectedValue(boom);
    await expect(svc.register(T, 'u1', regDto)).rejects.toBe(boom);
  });
});

describe('revoke', () => {
  it('replays a committed revocation intent', async () => {
    const { prisma, svc } = setup();
    const replay = { id: 'ev1' };
    prisma.transcript_issuer_key_events.findFirst.mockResolvedValue(replay);
    await expect(svc.revoke(T, 'u1', 'iss1', 2, revDto)).resolves.toBe(replay);
    expect(store.assertSameRevocation).toHaveBeenCalledWith(replay, 'iss1', 2);
  });

  it('revokes an active version with a trimmed reason and audits it', async () => {
    const { tx, audit, svc } = setup();
    m(store.findKeyVersion).mockResolvedValue({ id: 'k2', key_version: 2 });
    m(store.loadKeyEvents).mockResolvedValue([]);
    m(state.deriveKeyState).mockReturnValue('active');
    tx.transcript_issuer_key_events.create.mockResolvedValue({ id: 'ev2' });
    await expect(svc.revoke(T, 'u1', 'iss1', 2, revDto)).resolves.toEqual({
      id: 'ev2',
    });
    expect(
      tx.transcript_issuer_key_events.create.mock.calls[0][0].data,
    ).toEqual({
      tenant_id: T,
      issuer_id: 'iss1',
      key_version: 2,
      event_kind: 'revoked',
      reason: 'compromised',
      intent_id: 'r1',
      actor_id: 'u1',
    });
    expect(audit.logAwait.mock.calls[0][0].changes).toEqual({
      issuer_id: 'iss1',
      key_version: 2,
      state: 'revoked',
    });
  });

  it('refuses an already revoked version and maps a unique race to a conflict', async () => {
    const { tx, svc } = setup();
    m(store.findKeyVersion).mockResolvedValue({ id: 'k2', key_version: 2 });
    m(store.loadKeyEvents).mockResolvedValue([]);
    m(state.deriveKeyState).mockReturnValue('revoked');
    await expect(svc.revoke(T, 'u1', 'iss1', 2, revDto)).rejects.toThrow(
      'already revoked',
    );
    expect(tx.transcript_issuer_key_events.create).not.toHaveBeenCalled();
    m(state.deriveKeyState).mockReturnValue('active');
    tx.transcript_issuer_key_events.create.mockRejectedValue({ code: 'P2002' });
    await expect(svc.revoke(T, 'u1', 'iss1', 2, revDto)).rejects.toThrow(
      'Key revocation intent conflicts',
    );
    const boom = new Error('boom');
    tx.transcript_issuer_key_events.create.mockRejectedValue(boom);
    await expect(svc.revoke(T, 'u1', 'iss1', 2, revDto)).rejects.toBe(boom);
  });
});

describe('listKeys and activeSigningKey', () => {
  it('lists versions with their derived state and no custody reference', async () => {
    const { prisma, svc } = setup();
    prisma.transcript_issuer_keys.findMany.mockResolvedValue([
      {
        issuer_id: 'iss1',
        key_version: 2,
        algorithm: 'ed25519',
        public_key_pem: 'P',
        custody_ref: 'secret',
      },
    ]);
    m(store.loadKeyEvents).mockResolvedValue([]);
    m(state.deriveKeyState).mockReturnValue('active');
    const out = await svc.listKeys(T, 'iss1');
    expect(out).toEqual([
      {
        issuer_id: 'iss1',
        key_version: 2,
        algorithm: 'ed25519',
        public_key_pem: 'P',
        state: 'active',
      },
    ]);
    expect(
      prisma.transcript_issuer_keys.findMany.mock.calls[0][0],
    ).toMatchObject({ where: { tenant_id: T, issuer_id: 'iss1' }, take: 100 });
  });

  it('signs only with the latest active version', async () => {
    const { prisma, svc } = setup();
    const latest = { key_version: 2 };
    prisma.transcript_issuer_keys.findFirst.mockResolvedValue(latest);
    m(store.loadKeyEvents).mockResolvedValue([]);
    m(state.deriveKeyState).mockReturnValue('active');
    await expect(svc.activeSigningKey(T, 'iss1')).resolves.toBe(latest);
  });

  it('refuses with a code when no key exists, or the latest is revoked or superseded', async () => {
    const { prisma, svc } = setup();
    prisma.transcript_issuer_keys.findFirst.mockResolvedValue(null);
    await expect(svc.activeSigningKey(T, 'iss1')).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.UNKNOWN' },
    });
    prisma.transcript_issuer_keys.findFirst.mockResolvedValue({
      key_version: 2,
    });
    m(store.loadKeyEvents).mockResolvedValue([]);
    m(state.deriveKeyState).mockReturnValue('revoked');
    await expect(svc.activeSigningKey(T, 'iss1')).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.REVOKED' },
    });
    m(state.deriveKeyState).mockReturnValue('superseded');
    await expect(svc.activeSigningKey(T, 'iss1')).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.KEY.UNKNOWN' },
    });
    await expect(svc.activeSigningKey(T, 'iss1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
