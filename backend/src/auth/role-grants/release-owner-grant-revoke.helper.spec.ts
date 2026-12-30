/**
 * ADR-007 Amendment 4 ruling R2 (INV-AUTHZ-090, INV-AUTHZ-110): a DIFFERENT
 * live release owner revokes one release-owner grant, under a step-up bound to
 * exactly that revocation. The revocation is an appended fact; the grant row
 * is never rewritten. The PostgreSQL proof of the same rules, including the
 * database guard, is release-owner-revocation.postgres.integration.spec.ts.
 */
import { randomUUID } from 'node:crypto';
import {
  RELEASE_OWNER_ROLE,
  issueReleaseOwnerGrant,
  releaseOwnerActBinding,
  revokeReleaseOwnerGrant,
} from './release-owner-grant.helper';
import * as resolver from './role-grant.resolver';
import {
  NOW,
  OPERATOR,
  grantStoreFake,
  grantPrisma,
  seedGrant,
  seedOperator,
  type GrantStoreFake,
} from './role-grants.spec-helper';

const SECOND = '3a000000-0000-4000-8000-00000000003a';
const THIRD = '3b000000-0000-4000-8000-00000000003b';
const REASON = 'left the release rota';
const stepped = () => Promise.resolve(true);
const INCOMPLETE = { rows: [], complete: false };

function seedOwner(db: GrantStoreFake, principal: string) {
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

/** OPERATOR and SECOND are live operators and live release owners; THIRD is an operator only. */
function world() {
  const db = grantStoreFake();
  seedOperator(db);
  seedOperator(db, { principal_id: SECOND });
  seedOperator(db, { principal_id: THIRD });
  const operatorOwner = seedOwner(db, OPERATOR);
  const secondOwner = seedOwner(db, SECOND);
  const prisma = grantPrisma(db);
  const endElevations = jest
    .spyOn(prisma.session_elevations, 'updateMany')
    .mockResolvedValue({ count: 1 });
  return {
    db,
    prisma,
    endElevations,
    operatorGrantId: String(operatorOwner.id),
    secondGrantId: String(secondOwner.id),
  };
}

type World = ReturnType<typeof world>;

const revoke = (
  w: World,
  over: Partial<Parameters<typeof revokeReleaseOwnerGrant>[1]> = {},
  stepUp: Parameters<typeof revokeReleaseOwnerGrant>[2] = stepped,
) =>
  revokeReleaseOwnerGrant(
    w.prisma,
    {
      revokerId: OPERATOR,
      grantId: w.secondGrantId,
      reason: REASON,
      intentId: randomUUID(),
      now: NOW,
      ...over,
    },
    stepUp,
  );

const liveOwnerRows = async (w: World, principalId: string) =>
  (
    await resolver.liveReleaseOwnerGrantRead(w.prisma, {
      principalId,
      now: NOW,
    })
  ).rows;

afterEach(() => jest.restoreAllMocks());

describe('release-owner grant revocation (ADR-007 Amendment 4 ruling R2)', () => {
  it('another live release owner revokes it: an appended fact, the grant row untouched, elevations ended, audited', async () => {
    const w = world();
    const intentId = randomUUID();
    const before = {
      ...w.db.access_grants.rows.find((r) => r.id === w.secondGrantId),
    };

    const outcome = await revoke(w, { intentId });

    expect(outcome).toMatchObject({ ok: true, replayed: false });
    expect(w.db.platform_grant_revocations.rows).toEqual([
      expect.objectContaining({
        grant_id: w.secondGrantId,
        revoked_by: OPERATOR,
        revoked_at: NOW,
        intent_id: intentId,
        reason: REASON,
      }),
    ]);
    expect(
      w.db.access_grants.rows.find((r) => r.id === w.secondGrantId),
    ).toEqual(before);
    expect(await liveOwnerRows(w, SECOND)).toHaveLength(0);
    expect(await liveOwnerRows(w, OPERATOR)).toHaveLength(1);
    expect(w.endElevations).toHaveBeenCalledWith({
      where: {
        tenant_id: null,
        user_id: SECOND,
        purpose: 'PLATFORM_RELEASE_CONTROL',
        revoked_at: null,
      },
      data: { revoked_at: NOW },
    });
    expect(w.db.control_plane_audit_facts.rows).toEqual([
      expect.objectContaining({
        action: 'access.release_owner_grant.revoked',
        resource_id: w.secondGrantId,
        actor_id: OPERATOR,
        outcome_code: 'REVOKED',
      }),
    ]);
    // The reason is audited as a digest, never in clear.
    expect(JSON.stringify(w.db.control_plane_audit_facts.rows)).not.toContain(
      REASON,
    );
  });

  it('ruling R1: the step-up spend is asked once, for exactly this revocation, inside its transaction', async () => {
    const w = world();
    const intentId = randomUUID();
    const spend = jest.fn().mockResolvedValue(true);

    await revoke(w, { intentId }, spend);

    expect(spend).toHaveBeenCalledTimes(1);
    expect(spend).toHaveBeenCalledWith(
      w.prisma,
      releaseOwnerActBinding('revoke', {
        actorId: OPERATOR,
        subject: w.secondGrantId,
        reason: REASON,
        intentId,
      }),
    );
  });

  it('without a step-up bound to this revocation nothing is written', async () => {
    const w = world();

    expect(await revoke(w, {}, () => Promise.resolve(false))).toEqual({
      ok: false,
      reason: 'STEP_UP_REQUIRED',
    });

    expect(w.db.platform_grant_revocations.rows).toHaveLength(0);
    expect(w.db.control_plane_audit_facts.rows).toHaveLength(0);
    expect(w.endElevations).not.toHaveBeenCalled();
    expect(await liveOwnerRows(w, SECOND)).toHaveLength(1);
  });

  it.each([
    ['a revoker id that is not a UUID', { revokerId: 'operator' }],
    ['a grant id that is not a UUID', { grantId: 'grant-1' }],
    ['an intent id that is not a UUID', { intentId: 'intent-1' }],
    ['an empty reason', { reason: '' }],
    ['a blank reason', { reason: '   ' }],
    ['a reason over 500 characters', { reason: 'x'.repeat(501) }],
  ])('refuses %s before any read or spend', async (_label, over) => {
    const w = world();
    const spend = jest.fn().mockResolvedValue(true);

    expect(await revoke(w, over, spend)).toEqual({
      ok: false,
      reason: 'INVALID_INPUT',
    });

    expect(spend).not.toHaveBeenCalled();
    expect(w.db.$transaction).not.toHaveBeenCalled();
  });

  it('a release owner cannot revoke their own grant, and no step-up is spent on the attempt', async () => {
    const w = world();
    const spend = jest.fn().mockResolvedValue(true);

    expect(await revoke(w, { grantId: w.operatorGrantId }, spend)).toEqual({
      ok: false,
      reason: 'SELF_REVOCATION_REFUSED',
    });

    expect(spend).not.toHaveBeenCalled();
    expect(w.db.platform_grant_revocations.rows).toHaveLength(0);
  });

  it.each([
    ['an unknown grant id', () => randomUUID()],
    [
      'an operator grant (not a release-owner grant)',
      (w: World) =>
        String(
          w.db.access_grants.rows.find(
            (r) => r.principal_id === SECOND && r.role !== RELEASE_OWNER_ROLE,
          )?.id,
        ),
    ],
  ])('%s is not found, and no step-up is spent', async (_label, pick) => {
    const w = world();
    const spend = jest.fn().mockResolvedValue(true);

    expect(await revoke(w, { grantId: pick(w) }, spend)).toEqual({
      ok: false,
      reason: 'GRANT_NOT_FOUND',
    });

    expect(spend).not.toHaveBeenCalled();
    expect(w.db.platform_grant_revocations.rows).toHaveLength(0);
  });

  it('an operator who is not a release owner cannot revoke (no derivation from the operator role)', async () => {
    const w = world();

    expect(await revoke(w, { revokerId: THIRD })).toEqual({
      ok: false,
      reason: 'REVOKER_NOT_RELEASE_OWNER',
    });

    expect(w.db.platform_grant_revocations.rows).toHaveLength(0);
    expect(await liveOwnerRows(w, SECOND)).toHaveLength(1);
  });

  it('a release owner whose operator grant is no longer live cannot revoke', async () => {
    const w = world();
    const operatorGrant = w.db.access_grants.rows.find(
      (r) => r.principal_id === OPERATOR && r.role !== RELEASE_OWNER_ROLE,
    );
    if (operatorGrant) operatorGrant.status = 'REVOKED';

    expect(await revoke(w)).toEqual({
      ok: false,
      reason: 'REVOKER_NOT_RELEASE_OWNER',
    });

    expect(w.db.platform_grant_revocations.rows).toHaveLength(0);
  });

  it.each([
    ['release-owner', 'liveReleaseOwnerGrantRead'],
    ['operator', 'platformOperatorAuthorityRead'],
  ] as const)(
    'an incomplete %s read of the revoker fails closed',
    async (_label, read) => {
      const w = world();
      jest.spyOn(resolver, read).mockResolvedValue(INCOMPLETE);

      expect(await revoke(w)).toEqual({
        ok: false,
        reason: 'GRANT_READ_INCOMPLETE',
      });

      expect(w.db.platform_grant_revocations.rows).toHaveLength(0);
    },
  );

  it('a grant that is already revoked is refused, with no second fact', async () => {
    const w = world();
    await revoke(w);
    // A third owner so the revoker stays a live owner other than the target.
    seedOwner(w.db, THIRD);

    expect(await revoke(w, { revokerId: THIRD })).toEqual({
      ok: false,
      reason: 'ALREADY_REVOKED',
    });

    expect(w.db.platform_grant_revocations.rows).toHaveLength(1);
  });

  it('idempotent by intent: the same revocation replays, other content conflicts, and neither spends again', async () => {
    const w = world();
    const intentId = randomUUID();
    const first = await revoke(w, { intentId });
    const spend = jest.fn().mockResolvedValue(true);

    expect(await revoke(w, { intentId }, spend)).toEqual({
      ok: true,
      revocationId: first.ok ? first.revocationId : '',
      replayed: true,
    });
    expect(await revoke(w, { intentId, reason: 'other' }, spend)).toEqual({
      ok: false,
      reason: 'INTENT_CONFLICT',
    });
    expect(
      await revoke(w, { intentId, grantId: w.operatorGrantId }, spend),
    ).toEqual({ ok: false, reason: 'INTENT_CONFLICT' });

    expect(spend).not.toHaveBeenCalled();
    expect(w.db.platform_grant_revocations.rows).toHaveLength(1);
  });
});

describe('release-owner grant issuance fails closed on malformed input and incomplete reads', () => {
  const issue = (
    w: World,
    over: Partial<Parameters<typeof issueReleaseOwnerGrant>[1]> = {},
  ) =>
    issueReleaseOwnerGrant(
      w.prisma,
      {
        issuerId: OPERATOR,
        principalId: THIRD,
        reason: 'third release owner',
        intentId: randomUUID(),
        now: NOW,
        ...over,
      },
      stepped,
    );

  it.each([
    ['an issuer id that is not a UUID', { issuerId: 'operator' }],
    ['a principal id that is not a UUID', { principalId: 'someone' }],
    ['an intent id that is not a UUID', { intentId: 'intent-1' }],
    ['a blank reason', { reason: '  ' }],
  ])('refuses %s before any read', async (_label, over) => {
    const w = world();

    expect(await issue(w, over)).toEqual({
      ok: false,
      reason: 'INVALID_INPUT',
    });

    expect(w.db.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['the issuer release-owner read', 'liveReleaseOwnerGrantRead', 1],
    ['the recipient operator read', 'platformOperatorAuthorityRead', 2],
    ['the recipient existing-owner read', 'liveReleaseOwnerGrantRead', 2],
  ] as const)(
    'issues nothing when %s is incomplete',
    async (_label, read, nth) => {
      const w = world();
      const actual = resolver[read];
      let calls = 0;
      jest.spyOn(resolver, read).mockImplementation((client, input) => {
        calls += 1;
        return calls === nth
          ? Promise.resolve(INCOMPLETE)
          : actual(client, input);
      });
      const owners = w.db.access_grants.rows.filter(
        (r) => r.role === RELEASE_OWNER_ROLE,
      ).length;

      expect(await issue(w)).toEqual({
        ok: false,
        reason: 'GRANT_READ_INCOMPLETE',
      });

      expect(
        w.db.access_grants.rows.filter((r) => r.role === RELEASE_OWNER_ROLE),
      ).toHaveLength(owners);
    },
  );
});
