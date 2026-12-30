import { randomUUID } from 'node:crypto';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  revokePlatformGrant,
  type PlatformGrantRoot,
} from './platform-grant-revoke.helper';
import {
  principalHoldsMfaRequiredRole,
  RoleGrantResolver,
} from './role-grant.resolver';
import {
  ADMIN,
  ADMIN_2,
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  STAFF,
} from './role-grants.spec-helper';

const OPERATOR_2 = '3a000000-0000-4000-8000-00000000003a';
const by = (principalId: string) => ({ principalId, impersonated: false });
const body = (over: Record<string, unknown> = {}) =>
  ({ intent_id: randomUUID(), reason: 'left BrightPath', ...over }) as never;

function twoOperators() {
  const db = grantStoreFake();
  const op1 = seedOperator(db);
  const op2 = seedOperator(db, { principal_id: OPERATOR_2, granted_by: ADMIN });
  return { db, op1, op2, root: db as unknown as PlatformGrantRoot };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainException)
      return (e.getResponse() as { code: string }).code;
    throw e;
  }
  return 'NO_ERROR';
}

describe('BP-GRANT-PLATFORM-REVOKE-001 audited revoke of a PLATFORM grant', () => {
  it('an operator revokes another operator: one append-only fact plus a control-plane audit fact', async () => {
    const { db, op2, root } = twoOperators();
    const view = await revokePlatformGrant(
      root,
      by(OPERATOR),
      op2.id as string,
      body(),
      NOW,
    );
    expect(view.state).toBe('REVOKED');
    expect(view.tenant_id).toBeNull();
    expect(db.platform_grant_revocations.rows).toHaveLength(1);
    expect(db.platform_grant_revocations.rows[0]).toMatchObject({
      grant_id: op2.id,
      revoked_by: OPERATOR,
    });
    expect(db.control_plane_audit_facts.rows).toHaveLength(1);
    expect(db.control_plane_audit_facts.rows[0]).toMatchObject({
      action: 'access.platform_grant.revoked',
      resource_id: op2.id,
      outcome_code: 'REVOKED',
      actor_id: OPERATOR,
    });
    expect(db.access_grants.rows.find((r) => r.id === op2.id)?.status).toBe(
      'ACTIVE',
    );
  });

  it('BP-GRANT-PLATFORM-REVOKE-002: the resolver platform and MFA queries honour the revocation', async () => {
    const { db, op2, root } = twoOperators();
    const resolver = new RoleGrantResolver(db as never);
    expect(
      await resolver.holdsOnPlatform(OPERATOR_2, 'BP-TENANT-RESTRICT-001', NOW),
    ).toBe(true);
    expect(
      await principalHoldsMfaRequiredRole(db as never, null, OPERATOR_2, NOW),
    ).toBe(true);
    await revokePlatformGrant(
      root,
      by(OPERATOR),
      op2.id as string,
      body(),
      NOW,
    );
    expect(
      await resolver.holdsOnPlatform(OPERATOR_2, 'BP-TENANT-RESTRICT-001', NOW),
    ).toBe(false);
    expect(
      await principalHoldsMfaRequiredRole(db as never, null, OPERATOR_2, NOW),
    ).toBe(false);
    expect(
      await resolver.holdsOnPlatform(OPERATOR, 'BP-TENANT-RESTRICT-001', NOW),
    ).toBe(true);
  });

  it('BP-GRANT-PLATFORM-REVOKE-003: the last live operator cannot revoke themself; nothing is written', async () => {
    const db = grantStoreFake();
    const only = seedOperator(db);
    const code = await codeOf(
      revokePlatformGrant(
        db as unknown as PlatformGrantRoot,
        by(OPERATOR),
        only.id as string,
        body(),
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR);
    expect(db.platform_grant_revocations.rows).toHaveLength(0);
    expect(db.control_plane_audit_facts.rows).toHaveLength(0);
  });

  it('BP-GRANT-PLATFORM-REVOKE-004: a self-revoke is allowed while another live operator exists', async () => {
    const { db, op1, root } = twoOperators();
    await revokePlatformGrant(
      root,
      by(OPERATOR),
      op1.id as string,
      body(),
      NOW,
    );
    expect(db.platform_grant_revocations.rows).toHaveLength(1);
    expect(db.control_plane_audit_facts.rows[0].details).toEqual({
      self_revoke: true,
    });
  });

  it('BP-GRANT-PLATFORM-REVOKE-005: a non-operator (even a school administrator) is refused', async () => {
    const { db, op2, root } = twoOperators();
    for (const who of [ADMIN, ADMIN_2, STAFF]) {
      expect(
        await codeOf(
          revokePlatformGrant(root, by(who), op2.id as string, body(), NOW),
        ),
      ).toBe(ErrorCode.ACCESS_GRANT_NOT_FOUND);
    }
    expect(db.platform_grant_revocations.rows).toHaveLength(0);
  });

  it('BP-GRANT-PLATFORM-REVOKE-006: a revoked operator can no longer revoke; a second revoke conflicts; a retry replays', async () => {
    const { db, op1, op2, root } = twoOperators();
    const intent = body();
    await revokePlatformGrant(
      root,
      by(OPERATOR),
      op2.id as string,
      intent,
      NOW,
    );
    const again = await revokePlatformGrant(
      root,
      by(OPERATOR),
      op2.id as string,
      intent,
      NOW,
    );
    expect(again.replayed).toBe(true);
    expect(
      await codeOf(
        revokePlatformGrant(root, by(OPERATOR), op2.id as string, body(), NOW),
      ),
    ).toBe(ErrorCode.ACCESS_GRANT_VERSION_CONFLICT);
    expect(
      await codeOf(
        revokePlatformGrant(
          root,
          by(OPERATOR_2),
          op1.id as string,
          body(),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ACCESS_GRANT_NOT_FOUND);
    expect(db.platform_grant_revocations.rows).toHaveLength(1);
  });

  it('impersonation is refused before any read', async () => {
    const { op2, root } = twoOperators();
    expect(
      await codeOf(
        revokePlatformGrant(
          root,
          { principalId: OPERATOR, impersonated: true },
          op2.id as string,
          body(),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ACCESS_GRANT_SELF_ESCALATION);
  });
});
