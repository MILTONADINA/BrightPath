/**
 * ADR-007 Amendment 4 OD-RUNTIME-2 (INV-AUTHZ-090, INV-AUTHZ-110): the
 * dedicated, non-delegable release-owner grant. Issued only by an existing
 * live release owner under a fresh PLATFORM_RELEASE_CONTROL step-up, to a
 * live platform operator other than the issuer; audited; idempotent by intent.
 * A release-owner row is never operator authority and an operator row is
 * never release-owner authority.
 */
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  RELEASE_OWNER_ROLE,
  issueReleaseOwnerGrant,
  releaseOwnerActBinding,
} from './release-owner-grant.helper';
import {
  livePlatformRoleGrantRead,
  liveReleaseOwnerGrantRead,
} from './role-grant.resolver';
import {
  ADMIN_2,
  NOW,
  OPERATOR,
  STAFF,
  TENANT_A,
  grantStoreFake,
  grantPrisma,
  seedGrant,
  seedOperator,
  type GrantStoreFake,
} from './role-grants.spec-helper';

const SECOND = '3a000000-0000-4000-8000-00000000003a';
class RawResult extends Promise<{ id: string }[]> {
  get [Symbol.toStringTag](): 'PrismaPromise' {
    return 'PrismaPromise';
  }
}
const root = (db: GrantStoreFake) => grantPrisma(db);
const stepped = () => Promise.resolve(true);

function seedOwner(db: GrantStoreFake, principal = OPERATOR) {
  return seedGrant(db, {
    tenant_id: null,
    organization_id: null,
    scope_kind: 'PLATFORM',
    role: RELEASE_OWNER_ROLE,
    principal_id: principal,
    granted_by: '00000000-0000-0000-0000-000000000000',
    delegable: false,
    mfa_condition: 'REQUIRED',
  });
}

function world() {
  const db = grantStoreFake();
  seedOperator(db); // OPERATOR: live platform operator
  seedOwner(db); // OPERATOR: live release owner (bootstrap)
  seedOperator(db, { principal_id: SECOND }); // SECOND: operator only
  return db;
}

const issue = (
  db: GrantStoreFake,
  over: Partial<Parameters<typeof issueReleaseOwnerGrant>[1]> = {},
  stepUp = stepped,
) =>
  issueReleaseOwnerGrant(
    root(db),
    {
      issuerId: OPERATOR,
      principalId: SECOND,
      reason: 'second release owner',
      intentId: randomUUID(),
      now: NOW,
      ...over,
    },
    stepUp,
  );

describe('release-owner grant (ADR-007 Amendment 4 OD-RUNTIME-2)', () => {
  it('SEC-124 sibling: locks the target before checking tenant-less eligibility', async () => {
    const db = world();
    const target = db.profiles.rows.find((row) => row.id === SECOND);
    if (!target) throw new Error('target missing');
    const prisma = root(db);
    let locked = false;
    jest.spyOn(prisma, '$queryRaw').mockImplementation(
      jest.fn().mockImplementation((query: Prisma.Sql) => {
        if ('sql' in query && query.sql.includes('FOR UPDATE')) {
          expect(query.values).toEqual([SECOND]);
          locked = true;
          target.tenant_id = TENANT_A;
        }
        return new RawResult((resolve) => resolve([{ id: SECOND }]));
      }),
    );
    const before = db.access_grants.rows.length;
    await expect(
      issueReleaseOwnerGrant(
        prisma,
        {
          issuerId: OPERATOR,
          principalId: SECOND,
          reason: 'recovery',
          intentId: randomUUID(),
          now: NOW,
        },
        stepped,
      ),
    ).resolves.toEqual({ ok: false, reason: 'PRINCIPAL_NOT_OPERATOR' });
    expect(locked).toBe(true);
    expect(db.access_grants.rows).toHaveLength(before);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('a live release owner with a fresh step-up issues it to another live operator, audited', async () => {
    const db = world();
    const outcome = await issue(db);
    expect(outcome).toMatchObject({ ok: true, replayed: false });
    const row = db.access_grants.rows.at(-1);
    expect(row).toMatchObject({
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: RELEASE_OWNER_ROLE,
      principal_id: SECOND,
      granted_by: OPERATOR,
      delegable: false,
      mfa_condition: 'REQUIRED',
      parent_grant_id: null,
      operations: [
        'control-plane:release-authority.admit-artifact',
        'control-plane:release-authority.admit-profile',
        'control-plane:release-authority.transition',
        'control-plane:release-authority.recover',
        'control-plane:release-authority.lookup',
      ],
    });
    expect(db.control_plane_audit_facts.rows).toEqual([
      expect.objectContaining({
        action: 'access.release_owner_grant.issued',
        actor_id: OPERATOR,
        outcome_code: 'ISSUED',
      }),
    ]);
    const owner = await liveReleaseOwnerGrantRead(root(db), {
      principalId: SECOND,
      now: NOW,
    });
    expect(owner.rows).toHaveLength(1);
  });

  it('self-issue is refused before any read', async () => {
    const db = world();
    expect(await issue(db, { principalId: OPERATOR })).toEqual({
      ok: false,
      reason: 'SELF_ISSUE_REFUSED',
    });
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('no PLATFORM_RELEASE_CONTROL step-up bound to this issuance: refused, nothing written (ruling R1)', async () => {
    const db = world();
    expect(await issue(db, {}, () => Promise.resolve(false))).toEqual({
      ok: false,
      reason: 'STEP_UP_REQUIRED',
    });
    // A failing spend fails the issuance transaction: nothing is written.
    await expect(
      issue(db, {}, () => Promise.reject(new Error('x'))),
    ).rejects.toThrow('x');
    expect(db.access_grants.rows).toHaveLength(3);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('ruling R1: the spend is asked for exactly this issuance, inside its transaction', async () => {
    const db = world();
    const intentId = randomUUID();
    const spend = jest.fn().mockResolvedValue(true);
    await issue(db, { intentId }, spend);
    expect(spend).toHaveBeenCalledTimes(1);
    expect(spend.mock.calls[0][1]).toEqual(
      releaseOwnerActBinding('issue', {
        actorId: OPERATOR,
        subject: SECOND,
        reason: 'second release owner',
        intentId,
      }),
    );
    const other = releaseOwnerActBinding('issue', {
      actorId: OPERATOR,
      subject: SECOND,
      reason: 'second release owner',
      intentId: randomUUID(),
    });
    expect(other.idempotencyKey).not.toBe(
      spend.mock.calls[0][1].idempotencyKey,
    );
    expect(
      releaseOwnerActBinding('revoke', {
        actorId: OPERATOR,
        subject: SECOND,
        reason: 'second release owner',
        intentId,
      }).idempotencyKey,
    ).not.toBe(spend.mock.calls[0][1].idempotencyKey);
  });

  it('an operator without the release-owner grant cannot issue (no derivation from the operator role)', async () => {
    const db = world();
    expect(
      await issue(db, { issuerId: SECOND, principalId: OPERATOR }),
    ).toEqual({ ok: false, reason: 'ISSUER_NOT_RELEASE_OWNER' });
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('the recipient must already be a live platform operator', async () => {
    const db = world();
    expect(await issue(db, { principalId: STAFF })).toEqual({
      ok: false,
      reason: 'PRINCIPAL_NOT_OPERATOR',
    });
  });

  it('a recipient whose operator profile is no longer live is refused', async () => {
    const db = world();
    const profile = db.profiles.rows.find((p) => p.id === SECOND);
    if (profile) profile.status = 'suspended';
    expect(await issue(db)).toEqual({
      ok: false,
      reason: 'PRINCIPAL_NOT_OPERATOR',
    });
  });

  it('a revoked or expired release owner cannot issue', async () => {
    const db = world();
    const owner = db.access_grants.rows.find(
      (r) => r.role === RELEASE_OWNER_ROLE,
    );
    if (owner) owner.status = 'REVOKED';
    expect(await issue(db)).toEqual({
      ok: false,
      reason: 'ISSUER_NOT_RELEASE_OWNER',
    });
  });

  it('idempotent by intent: same content replays, other content conflicts', async () => {
    const db = world();
    const intentId = randomUUID();
    const first = await issue(db, { intentId });
    const again = await issue(db, { intentId });
    expect(again).toEqual({
      ok: true,
      grantId: first.ok ? first.grantId : '',
      replayed: true,
    });
    expect(await issue(db, { intentId, reason: 'other' })).toEqual({
      ok: false,
      reason: 'INTENT_CONFLICT',
    });
    expect(
      db.access_grants.rows.filter((r) => r.role === RELEASE_OWNER_ROLE),
    ).toHaveLength(2);
  });

  it('a second live release-owner grant for the same principal is refused', async () => {
    const db = world();
    await issue(db);
    expect(await issue(db)).toEqual({
      ok: false,
      reason: 'ALREADY_RELEASE_OWNER',
    });
  });

  it('the two reads never cross: a release-owner row is not operator authority', async () => {
    const db = grantStoreFake();
    seedOwner(db, ADMIN_2);
    db.profiles.rows.push({ id: ADMIN_2, tenant_id: null, status: 'active' });
    expect(
      (
        await livePlatformRoleGrantRead(root(db), {
          principalId: ADMIN_2,
          now: NOW,
        })
      ).rows,
    ).toHaveLength(0);
    seedOperator(db, { principal_id: SECOND });
    expect(
      (
        await liveReleaseOwnerGrantRead(root(db), {
          principalId: SECOND,
          now: NOW,
        })
      ).rows,
    ).toHaveLength(0);
  });
});
