import { randomUUID } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import { MFA_PROOF_MODE_KEY } from '../mfa-proof.decorator';
import {
  adoptCarriedSnapshot,
  carrySnapshot,
} from '../request-authorization-snapshot.helper';
import { ROLE_GRANTORS } from './first-school-role.catalogue';
import {
  issuePlatformGrant,
  type PlatformGrantActor,
} from './platform-grant-issue.helper';
import {
  revokePlatformGrant,
  type PlatformGrantRoot,
} from './platform-grant-revoke.helper';
import { bootstrapFirstPlatformOperator } from './platform-operator-bootstrap.helper';
import { liveOperatorGrants, RoleGrantResolver } from './role-grant.resolver';
import { RoleGrantsController } from './role-grants.controller';
import { platformGrantActorOf, roleGrantActorOf } from './role-grants.service';
import {
  ADMIN,
  ADMIN_2,
  grantStoreFake,
  type GrantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  STAFF,
} from './role-grants.spec-helper';

/**
 * Independent review of the role-grant rewiring (OWNER-GRANT-001):
 * F3 the platform revoker's authority and `now` are read under the lock;
 * F5 (CTO decision 2026-11-18) operator-to-operator grants, disabled operator
 * profiles are not live, platform routes need no tenant.
 */
const OPERATOR_2 = '3a000000-0000-4000-8000-00000000003a';
const root = (db: GrantStoreFake) => db as unknown as PlatformGrantRoot;

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException)
      return (e.getResponse() as { code: string }).code;
    const r = (e as { getResponse?: () => { code?: string } }).getResponse?.();
    return r?.code ?? (e as Error).constructor.name;
  }
  return 'NO_ERROR';
}

/** Run `beforeLock` when the transaction starts, i.e. while "waiting on the lock". */
function interleave(
  db: GrantStoreFake,
  beforeLock: () => Promise<void> | void,
) {
  const original = db.$transaction.getMockImplementation()!;
  db.$transaction.mockImplementationOnce(
    async (fn: (tx: unknown) => unknown) => {
      await beforeLock();
      return original(fn);
    },
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const revokeBody = () => ({ intent_id: randomUUID(), reason: 'left' }) as never;

describe('GRANT-REV-F3 platform revoke re-checks the revoker under the lock', () => {
  it('GRANT-REV-F3-1 a revoker revoked while waiting on the lock is refused; nothing is written', async () => {
    const db = grantStoreFake();
    const op1 = seedOperator(db);
    const op2 = seedOperator(db, {
      principal_id: OPERATOR_2,
      granted_by: ADMIN,
    });
    seedOperator(db, { principal_id: ADMIN_2, granted_by: ADMIN });
    // OPERATOR_2 revokes OPERATOR first; OPERATOR's own revoke of OPERATOR_2
    // was already past the early check and is waiting on the lock.
    interleave(db, () => {
      db.platform_grant_revocations.rows.push({
        grant_id: op1.id,
        intent_id: randomUUID(),
      });
    });
    expect(
      await codeOf(
        revokePlatformGrant(
          root(db),
          { principalId: OPERATOR, impersonated: false },
          op2.id as string,
          revokeBody(),
        ),
      ),
    ).toBe('ACCESS.GRANT.NOT_FOUND');
    expect(db.platform_grant_revocations.rows.map((r) => r.grant_id)).toEqual([
      op1.id,
    ]);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('GRANT-REV-F3-2 `now` is read after the lock: a revoker grant that expired while waiting is refused', async () => {
    const db = grantStoreFake();
    seedOperator(db, { effective_to: new Date(Date.now() + 40) });
    const op2 = seedOperator(db, {
      principal_id: OPERATOR_2,
      granted_by: ADMIN,
    });
    seedOperator(db, { principal_id: ADMIN_2, granted_by: ADMIN });
    interleave(db, () => sleep(80));
    expect(
      await codeOf(
        revokePlatformGrant(
          root(db),
          { principalId: OPERATOR, impersonated: false },
          op2.id as string,
          revokeBody(),
        ),
      ),
    ).toBe('ACCESS.GRANT.NOT_FOUND');
    expect(db.platform_grant_revocations.rows).toHaveLength(0);
  });

  it('GRANT-REV-F3-3 bootstrap reads `now` after the lock: an operator that became effective while waiting blocks it', async () => {
    const db = grantStoreFake();
    seedOperator(db, {
      principal_id: ADMIN_2,
      granted_by: ADMIN,
      effective_from: new Date(Date.now() + 40),
    });
    interleave(db, () => sleep(80));
    const out = await bootstrapFirstPlatformOperator(root(db), {
      principalId: STAFF,
      reason: 'r',
    });
    expect(out).toEqual({ ok: false, reason: 'LIVE_OPERATOR_EXISTS' });
    expect(db.access_grants.rows).toHaveLength(1);
  });
});

function actorOf(
  principalId: string,
  over: Partial<PlatformGrantActor> = {},
): PlatformGrantActor {
  return { principalId, impersonated: false, aal2: true, ...over };
}
const issueBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: randomUUID(),
    principal_id: STAFF,
    reason: 'recovery operator',
    ...over,
  }) as never;

/** INV-AUTHZ-174: a platform grantee is a tenant-less account. */
function tenantLess(db: ReturnType<typeof grantStoreFake>, id: string): void {
  db.profiles.rows.find((p) => p.id === id)!.tenant_id = null;
}

describe('GRANT-REV-F5 a live operator grants platform_operator to another active profile', () => {
  it('GRANT-REV-F5-1 one PLATFORM grant and one control-plane audit fact; the grantee holds the role', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    tenantLess(db, STAFF);
    const view = await issuePlatformGrant(
      root(db),
      actorOf(OPERATOR),
      issueBody(),
    );
    expect(view).toMatchObject({
      principal_id: STAFF,
      role: 'platform_operator',
      tenant_id: null,
      granted_by: OPERATOR,
      state: 'ACTIVE',
      replayed: false,
    });
    const row = db.access_grants.rows.find((r) => r.principal_id === STAFF)!;
    expect(row).toMatchObject({
      scope_kind: 'PLATFORM',
      tenant_id: null,
      organization_id: null,
      mfa_condition: 'REQUIRED',
    });
    expect(db.control_plane_audit_facts.rows).toEqual([
      expect.objectContaining({
        action: 'access.platform_grant.issued',
        resource_id: row.id,
        outcome_code: 'ISSUED',
        actor_id: OPERATOR,
      }),
    ]);
    expect(
      await new RoleGrantResolver(db as never).holdsOnPlatform(
        STAFF,
        'BP-GRANT-ISSUE-001',
      ),
    ).toBe(true);
    expect(ROLE_GRANTORS.platform_operator).toEqual(['platform_operator']);
  });

  it.each([
    ['self', OPERATOR, {}, 'ACCESS.GRANT.SELF_ESCALATION'],
    [
      'impersonating',
      OPERATOR,
      { impersonated: true },
      'ACCESS.GRANT.SELF_ESCALATION',
    ],
    ['without an AAL2 session', OPERATOR, { aal2: false }, 'AUTH.MFA.REQUIRED'],
    ['by a non-operator', ADMIN, {}, 'ACCESS.GRANT.CEILING_EXCEEDED'],
  ])(
    'GRANT-REV-F5-2 refused %s; nothing is written',
    async (label, by, over, code) => {
      const db = grantStoreFake();
      seedOperator(db);
      const body =
        label === 'self' ? issueBody({ principal_id: OPERATOR }) : issueBody();
      expect(
        await codeOf(issuePlatformGrant(root(db), actorOf(by, over), body)),
      ).toBe(code);
      expect(db.access_grants.rows).toHaveLength(1);
      expect(db.control_plane_audit_facts.rows).toHaveLength(0);
    },
  );

  it.each([
    [
      'an unknown principal',
      '4f000000-0000-4000-8000-00000000004f',
      null,
      'ACCESS.GRANT.NOT_FOUND',
    ],
    [
      'a disabled profile',
      STAFF,
      { status: 'disabled' },
      'ACCESS.GRANT.NOT_FOUND',
    ],
    [
      'an archived profile',
      STAFF,
      { archived_at: NOW },
      'ACCESS.GRANT.NOT_FOUND',
    ],
    [
      'an existing live operator',
      OPERATOR_2,
      'operator',
      'ACCESS.GRANT.DUPLICATE',
    ],
    [
      'INV-AUTHZ-174 an active tenant-bound school account',
      STAFF,
      null,
      'ACCESS.GRANT.NOT_FOUND',
    ],
  ])('GRANT-REV-F5-3 refused for %s', async (_l, target, over, code) => {
    const db = grantStoreFake();
    seedOperator(db);
    if (over === 'operator')
      seedOperator(db, { principal_id: OPERATOR_2, granted_by: ADMIN });
    else if (over)
      Object.assign(
        db.profiles.rows.find((p) => p.id === target)!,
        over,
      );
    expect(
      await codeOf(
        issuePlatformGrant(
          root(db),
          actorOf(OPERATOR),
          issueBody({ principal_id: target }),
        ),
      ),
    ).toBe(code);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('GRANT-REV-F5-4 a retried intent replays; the same intent with a different body conflicts', async () => {
    const db = grantStoreFake();
    seedOperator(db);
    tenantLess(db, STAFF);
    const body = issueBody();
    await issuePlatformGrant(root(db), actorOf(OPERATOR), body);
    const again = await issuePlatformGrant(root(db), actorOf(OPERATOR), body);
    expect(again.replayed).toBe(true);
    expect(
      await codeOf(
        issuePlatformGrant(root(db), actorOf(OPERATOR), {
          ...(body as object),
          reason: 'other',
        } as never),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST');
    expect(
      db.access_grants.rows.filter((r) => r.principal_id === STAFF),
    ).toHaveLength(1);
  });

  it('GRANT-REV-F5-5 an operator whose profile is disabled is not live (resolver, bootstrap, last-operator rule)', async () => {
    const db = grantStoreFake();
    const op1 = seedOperator(db);
    seedOperator(db, { principal_id: OPERATOR_2, granted_by: ADMIN });
    db.profiles.rows.find((p) => p.id === OPERATOR_2)!.status = 'suspended';
    const resolver = new RoleGrantResolver(db as never);
    expect(
      await resolver.holdsOnPlatform(OPERATOR_2, 'BP-GRANT-ISSUE-001'),
    ).toBe(false);
    expect(
      (await liveOperatorGrants(db as never, new Date())).map(
        (g) => g.principal_id,
      ),
    ).toEqual([OPERATOR]);
    // The disabled operator is not "another live operator": a self-revoke is the last one.
    expect(
      await codeOf(
        revokePlatformGrant(
          root(db),
          { principalId: OPERATOR, impersonated: false },
          op1.id as string,
          revokeBody(),
        ),
      ),
    ).toBe('ACCESS.GRANT.LAST_ADMINISTRATOR');
    // INV-AUTHZ-090: profile disable does not reopen the spent bootstrap.
    db.profiles.rows.find((p) => p.id === OPERATOR)!.status = 'disabled';
    const out = await bootstrapFirstPlatformOperator(root(db), {
      principalId: STAFF,
      reason: 'r',
    });
    expect(out).toEqual({ ok: false, reason: 'BOOTSTRAP_ALREADY_USED' });
    expect(db.access_grants.rows).toHaveLength(2);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('INV-AUTHZ-174 bootstrap refuses an active tenant-bound school account: nothing written', async () => {
    const db = grantStoreFake();
    const grantsBefore = db.access_grants.rows.length;
    expect(
      await bootstrapFirstPlatformOperator(root(db), {
        principalId: STAFF,
        reason: 'r',
      }),
    ).toEqual({ ok: false, reason: 'INVALID_PRINCIPAL' });
    expect(db.access_grants.rows).toHaveLength(grantsBefore);
    expect(db.public_users.rows).toHaveLength(0);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('GRANT-REV-F5-6 bootstrap refuses an inactive target profile', async () => {
    const db = grantStoreFake();
    db.profiles.rows.find((p) => p.id === STAFF)!.status = 'disabled';
    expect(
      await bootstrapFirstPlatformOperator(root(db), {
        principalId: STAFF,
        reason: 'r',
      }),
    ).toEqual({
      ok: false,
      reason: 'PRINCIPAL_INACTIVE',
    });
    expect(db.access_grants.rows).toHaveLength(0);
  });

  it('GRANT-REV-F5-7 platform routes need no tenant and read aal2 from the request snapshot; school routes still need a tenant', () => {
    const user = { sub: OPERATOR, tenant_id: null };
    const req = { user } as never;
    expect(platformGrantActorOf(req)).toEqual({
      principalId: OPERATOR,
      impersonated: false,
      aal2: false,
    });
    expect(() => roleGrantActorOf(req)).toThrow();
    carrySnapshot(user, {
      kind: 'request',
      subjectId: OPERATOR,
      mfa: { sessionProven: true, factor: null },
    } as never);
    adoptCarriedSnapshot(req);
    expect(platformGrantActorOf(req).aal2).toBe(true);
    const imp = { user: { sub: OPERATOR, actorSub: ADMIN } } as never;
    expect(platformGrantActorOf(imp).impersonated).toBe(true);
  });

  it('GRANT-REV-F5-7b a tenantless operator reaches both platform routes through the controller', async () => {
    const service = {
      issuePlatform: jest.fn(async () => ({})),
      revokePlatform: jest.fn(async () => ({})),
    };
    const controller = new RoleGrantsController(service as never);
    const req = { user: { sub: OPERATOR, tenant_id: null } } as never;
    await controller.issuePlatform(req, issueBody());
    await controller.revokePlatform(req, randomUUID(), revokeBody());
    expect(service.issuePlatform.mock.calls[0][0]).toMatchObject({
      principalId: OPERATOR,
    });
    expect(service.revokePlatform.mock.calls[0][0]).toMatchObject({
      principalId: OPERATOR,
    });
  });

  it('GRANT-REV-F5-8 both platform routes require a current MFA proof (MfaPolicyGuard)', () => {
    const proto = RoleGrantsController.prototype as unknown as Record<
      string,
      object
    >;
    for (const handler of ['issuePlatform', 'revokePlatform']) {
      expect(Reflect.getMetadata(MFA_PROOF_MODE_KEY, proto[handler])).toBe(
        'required',
      );
    }
  });
});
