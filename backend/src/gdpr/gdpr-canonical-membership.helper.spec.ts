import { createHash } from 'node:crypto';
import {
  canonicalErasureSurvivor,
  endErasedTenantGrants,
} from './gdpr-canonical-membership.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-12-09T12:00:00.000Z');

type Grant = {
  id: string;
  organization_id: string | null;
  role: string | null;
  version: number;
};

function transaction(pages: Grant[][], changed = 1) {
  const queryRaw = jest.fn();
  for (const page of pages) queryRaw.mockResolvedValueOnce(page);
  queryRaw.mockResolvedValue([]);
  const tx = {
    $queryRaw: queryRaw,
    access_grant_revocations: { create: jest.fn().mockResolvedValue({}) },
    access_grants: {
      updateMany: jest.fn().mockResolvedValue({ count: changed }),
      // The subject is named for no family here.
      findMany: jest.fn().mockResolvedValue([]),
    },
    access_grant_events: { create: jest.fn().mockResolvedValue({}) },
  };
  return tx;
}

const digestOf = (grantId: string) =>
  createHash('sha256')
    .update(`gdpr_erasure|${TENANT}|${USER}|${grantId}`)
    .digest('hex');

const end = (tx: unknown, actor?: string) =>
  endErasedTenantGrants(tx as never, USER, TENANT, NOW, actor);

describe('endErasedTenantGrants (canonical membership ends, history stays)', () => {
  it('writes nothing when the subject holds no active grant in the tenant', async () => {
    const tx = transaction([]);

    await expect(end(tx, ACTOR)).resolves.toBeUndefined();

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.access_grant_revocations.create).not.toHaveBeenCalled();
    expect(tx.access_grants.updateMany).not.toHaveBeenCalled();
    expect(tx.access_grant_events.create).not.toHaveBeenCalled();
  });

  it('refuses to end a grant without an authorized actor, before any write', async () => {
    const tx = transaction([
      [{ id: 'g1', organization_id: 'school-a', role: 'teacher', version: 4 }],
    ]);

    await expect(end(tx)).rejects.toThrow(
      'Canonical erasure requires an authorized actor',
    );

    expect(tx.access_grant_revocations.create).not.toHaveBeenCalled();
    expect(tx.access_grants.updateMany).not.toHaveBeenCalled();
    expect(tx.access_grant_events.create).not.toHaveBeenCalled();
  });

  it('ends a school grant by an append-only revocation bound to its school, leaving the grant row and version untouched', async () => {
    const tx = transaction([
      [{ id: 'g1', organization_id: 'school-a', role: 'teacher', version: 4 }],
    ]);

    await end(tx, ACTOR);

    expect(tx.access_grants.updateMany).not.toHaveBeenCalled();
    const revocation = tx.access_grant_revocations.create.mock.calls[0][0].data;
    expect(revocation).toMatchObject({
      tenant_id: TENANT,
      organization_id: 'school-a',
      grant_id: 'g1',
      revoked_by: ACTOR,
      revoked_at: NOW,
      request_digest: digestOf('g1'),
      reason: 'gdpr_erasure',
    });
    const event = tx.access_grant_events.create.mock.calls[0][0].data;
    expect(event).toMatchObject({
      tenant_id: TENANT,
      organization_id: 'school-a',
      grant_id: 'g1',
      kind: 'REVOKED',
      from_version: 4,
      to_version: 4,
      effective_at: NOW,
      actor_id: ACTOR,
      request_digest: digestOf('g1'),
      reason: 'gdpr_erasure',
    });
    // One intent ties the revocation to its event.
    expect(event.intent_id).toBe(revocation.intent_id);
  });

  it('refuses a school grant that carries no school scope, before any write', async () => {
    const tx = transaction([
      [{ id: 'g1', organization_id: null, role: 'teacher', version: 1 }],
    ]);

    await expect(end(tx, ACTOR)).rejects.toThrow(
      'School grant scope is required',
    );

    expect(tx.access_grant_revocations.create).not.toHaveBeenCalled();
    expect(tx.access_grant_events.create).not.toHaveBeenCalled();
  });

  it('ends a role-less grant by a version-fenced status change scoped to tenant and subject', async () => {
    const tx = transaction([
      [{ id: 'g2', organization_id: null, role: null, version: 7 }],
    ]);

    await end(tx, ACTOR);

    expect(tx.access_grant_revocations.create).not.toHaveBeenCalled();
    expect(tx.access_grants.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'g2',
        tenant_id: TENANT,
        principal_id: USER,
        version: 7,
        status: 'ACTIVE',
      },
      data: {
        status: 'REVOKED',
        effective_to: NOW,
        version: { increment: 1 },
        updated_at: NOW,
      },
    });
    expect(tx.access_grant_events.create.mock.calls[0][0].data).toMatchObject({
      grant_id: 'g2',
      organization_id: null,
      from_version: 7,
      to_version: 8,
      actor_id: ACTOR,
    });
  });

  it('refuses, and records no event, when the grant changed under the erasure', async () => {
    const tx = transaction(
      [[{ id: 'g2', organization_id: null, role: null, version: 7 }]],
      0,
    );

    await expect(end(tx, ACTOR)).rejects.toThrow(
      'Canonical erasure grant changed',
    );

    expect(tx.access_grant_events.create).not.toHaveBeenCalled();
  });

  it('pages until no active grant remains, ending each grant exactly once', async () => {
    const tx = transaction([
      [
        { id: 'g1', organization_id: 'school-a', role: 'teacher', version: 1 },
        { id: 'g2', organization_id: null, role: null, version: 2 },
      ],
      [{ id: 'g3', organization_id: 'school-b', role: 'bursar', version: 3 }],
    ]);

    await end(tx, ACTOR);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(3);
    expect(
      tx.access_grant_events.create.mock.calls.map(
        ([arg]) => arg.data.grant_id,
      ),
    ).toEqual(['g1', 'g2', 'g3']);
    expect(tx.access_grant_revocations.create).toHaveBeenCalledTimes(2);
    expect(tx.access_grants.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('canonicalErasureSurvivor', () => {
  it('returns the first surviving grant scope', async () => {
    const survivor = { tenant_id: 'tenant-b', organization_id: 'school-z' };
    const tx = { $queryRaw: jest.fn().mockResolvedValue([survivor]) };

    await expect(canonicalErasureSurvivor(tx as never, USER)).resolves.toBe(
      survivor,
    );
  });

  it('returns null when no grant survives anywhere', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };

    await expect(
      canonicalErasureSurvivor(tx as never, USER),
    ).resolves.toBeNull();
  });
});
