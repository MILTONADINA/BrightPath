import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  appendSupersededEvent,
  assertSameRevocation,
  findKeyVersion,
  isUniqueViolation,
} from './transcript-issuer-key-store.helper';
import { Prisma } from '@prisma/client';

describe('findKeyVersion', () => {
  it('finds the exact issuer key version within the tenant, or is not found', async () => {
    const client = {
      transcript_issuer_keys: {
        findFirst: jest.fn().mockResolvedValue({ id: 'k1' }),
      },
    };
    await expect(
      findKeyVersion(client as never, 't1', 'iss1', 3),
    ).resolves.toEqual({ id: 'k1' });
    expect(
      client.transcript_issuer_keys.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', issuer_id: 'iss1', key_version: 3 });
    client.transcript_issuer_keys.findFirst.mockResolvedValue(null);
    await expect(
      findKeyVersion(client as never, 't1', 'iss1', 3),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('assertSameRevocation', () => {
  const replay = { issuer_id: 'iss1', key_version: 2, event_kind: 'revoked' };
  it('returns a replay that names the same key version', () => {
    expect(assertSameRevocation(replay, 'iss1', 2)).toBe(replay);
  });
  it('refuses a replay for another issuer, version or event kind', () => {
    for (const diff of [
      { issuer_id: 'x' },
      { key_version: 9 },
      { event_kind: 'superseded' },
    ]) {
      expect(() =>
        assertSameRevocation({ ...replay, ...diff }, 'iss1', 2),
      ).toThrow(ConflictException);
    }
  });
});

describe('isUniqueViolation', () => {
  it('matches only P2002 known request errors', () => {
    expect(
      isUniqueViolation(
        new Prisma.PrismaClientKnownRequestError('x', {
          code: 'P2002',
          clientVersion: 'v',
        }),
      ),
    ).toBe(true);
    expect(
      isUniqueViolation(
        new Prisma.PrismaClientKnownRequestError('x', {
          code: 'P2003',
          clientVersion: 'v',
        }),
      ),
    ).toBe(false);
    expect(isUniqueViolation({ code: 'P2002' })).toBe(false);
  });
});

describe('appendSupersededEvent', () => {
  const tx = (events: unknown[]) => ({
    transcript_issuer_key_events: {
      findMany: jest.fn().mockResolvedValue(events),
      create: jest.fn().mockResolvedValue({}),
    },
  });
  it('appends a system superseded event with a fresh intent id', async () => {
    const t = tx([]);
    await appendSupersededEvent(t as never, 't1', 'u1', {
      issuerId: 'iss1',
      keyVersion: 1,
      supersededBy: 2,
    });
    const data = t.transcript_issuer_key_events.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      issuer_id: 'iss1',
      key_version: 1,
      event_kind: 'superseded',
      superseded_by_version: 2,
      reason: 'superseded by key version 2',
      actor_id: 'u1',
    });
    expect(data.intent_id).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('never supersedes a revoked version (revocation dominates)', async () => {
    const t = tx([
      {
        key_version: 1,
        event_kind: 'revoked',
        issuer_id: 'iss1',
        created_at: new Date(),
      },
    ]);
    await appendSupersededEvent(t as never, 't1', 'u1', {
      issuerId: 'iss1',
      keyVersion: 1,
      supersededBy: 2,
    });
    expect(t.transcript_issuer_key_events.create).not.toHaveBeenCalled();
  });
});
