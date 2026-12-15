import type { Prisma } from '@prisma/client';
import { ensurePlatformPrincipalMirror } from './platform-principal-mirror.helper';
import { issuePlatformGrant } from './platform-grant-issue.helper';
import { bootstrapFirstPlatformOperator } from './platform-operator-bootstrap.helper';
import {
  grantPrisma,
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  STAFF,
  TENANT_A,
} from './role-grants.spec-helper';

class RawResult extends Promise<{ id: string }[]> {
  get [Symbol.toStringTag](): 'PrismaPromise' {
    return 'PrismaPromise';
  }
}

function fixture(issuance: boolean) {
  const db = grantStoreFake();
  if (issuance) seedOperator(db);
  const target = db.profiles.rows.find((row) => row.id === STAFF);
  if (!target) throw new Error('target fixture missing');
  Object.assign(target, {
    tenant_id: null,
    status: 'active',
    archived_at: null,
  });
  const prisma = grantPrisma(db);
  const run = () =>
    issuance
      ? issuePlatformGrant(
          prisma,
          { principalId: OPERATOR, impersonated: false, aal2: true },
          { principal_id: STAFF, intent_id: STAFF, reason: 'recovery' },
          NOW,
        )
      : bootstrapFirstPlatformOperator(prisma, {
          principalId: STAFF,
          reason: 'first operator',
          now: NOW,
        });
  return { db, target, prisma, run };
}

describe('SEC-124 platform grant issuance race', () => {
  it('missing tenant-less mirror profile is a refusal, never success', async () => {
    const { db, target, prisma } = fixture(false);
    target.tenant_id = TENANT_A;
    await expect(ensurePlatformPrincipalMirror(prisma, STAFF)).resolves.toBe(
      'MIRROR_PROFILE_MISSING',
    );
    expect(db.public_users.rows).toHaveLength(0);
  });

  it.each([true, false])(
    'missing mirror re-read refuses without grant, mirror or audit (issuance=%s)',
    async (issuance) => {
      const { db, target, run } = fixture(issuance);
      const original = db.profiles.findUnique.getMockImplementation();
      if (!original) throw new Error('profile reader missing');
      db.profiles.findUnique.mockImplementation((args) => {
        // Interleave the first tenant binding after the earlier eligibility read.
        if (args.where && 'tenant_id' in args.where)
          target.tenant_id = TENANT_A;
        return original(args);
      });
      const before = db.access_grants.rows.length;
      if (issuance)
        await expect(run()).rejects.toMatchObject({
          code: 'ACCESS.GRANT.NOT_FOUND',
        });
      else
        await expect(run()).resolves.toEqual({
          ok: false,
          reason: 'INVALID_PRINCIPAL',
        });
      expect(db.access_grants.rows).toHaveLength(before);
      expect(db.public_users.rows).toHaveLength(0);
      expect(db.control_plane_audit_facts.rows).toHaveLength(0);
    },
  );

  it.each([true, false])(
    'locks target before eligibility and refuses a binding that won the lock (issuance=%s)',
    async (issuance) => {
      const { db, target, prisma, run } = fixture(issuance);
      let locked = false;
      jest.spyOn(prisma, '$queryRaw').mockImplementation(
        jest.fn().mockImplementation((query: Prisma.Sql) => {
          if ('sql' in query && query.sql.includes('FOR UPDATE')) {
            expect(query.sql).toContain('public.profiles');
            expect(query.values).toEqual([STAFF]);
            locked = true;
            // The competing binder committed before our row lock was obtained.
            target.tenant_id = TENANT_A;
          }
          return new RawResult((resolve) => resolve([{ id: STAFF }]));
        }),
      );
      const original = db.profiles.findUnique.getMockImplementation();
      if (!original) throw new Error('profile reader missing');
      db.profiles.findUnique.mockImplementation((args) => {
        if (args.where?.id === STAFF) expect(locked).toBe(true);
        return original(args);
      });
      const before = db.access_grants.rows.length;
      if (issuance)
        await expect(run()).rejects.toMatchObject({
          code: 'ACCESS.GRANT.NOT_FOUND',
        });
      else
        await expect(run()).resolves.toEqual({
          ok: false,
          reason: 'INVALID_PRINCIPAL',
        });
      expect(locked).toBe(true);
      expect(db.access_grants.rows).toHaveLength(before);
      expect(db.public_users.rows).toHaveLength(0);
      expect(db.control_plane_audit_facts.rows).toHaveLength(0);
    },
  );
});
