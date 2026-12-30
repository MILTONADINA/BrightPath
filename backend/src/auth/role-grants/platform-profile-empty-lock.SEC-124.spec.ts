import { issuePlatformGrant } from './platform-grant-issue.helper';
import { bootstrapFirstPlatformOperator } from './platform-operator-bootstrap.helper';
import {
  issueReleaseOwnerGrant,
  releaseOwnerGrantData,
} from './release-owner-grant.helper';
import {
  grantPrisma,
  grantStoreFake,
  NOW,
  OPERATOR,
  seedOperator,
  STAFF,
  TENANT_A,
} from './role-grants.spec-helper';

describe('SEC-124 empty profile lock attack', () => {
  it.each(['issuance', 'bootstrap', 'release-owner'])(
    '%s: empty lock refuses a later live tenant-less profile without writes',
    async (mode) => {
      const db = grantStoreFake();
      const target = db.profiles.rows.find((row) => row.id === STAFF);
      if (!target) throw new Error('target fixture missing');
      Object.assign(target, {
        tenant_id: null,
        status: 'active',
        archived_at: null,
      });
      if (mode !== 'bootstrap') seedOperator(db);
      if (mode === 'release-owner') {
        seedOperator(db, { principal_id: STAFF });
        db.access_grants.rows.push({
          id: TENANT_A,
          ...releaseOwnerGrantData({
            principalId: OPERATOR,
            grantedBy: STAFF,
            intentId: TENANT_A,
            digest: 'seed',
            now: new Date(NOW.getTime() - 1000),
          }),
        });
      }
      const prisma = grantPrisma(db);
      // The lock sees no row; a later READ COMMITTED read would see this
      // live profile. Both raw APIs are stubbed to reproduce the old path too.
      jest
        .spyOn(prisma, '$executeRaw')
        .mockImplementation(jest.fn().mockResolvedValue(0));
      const lock = jest
        .spyOn(prisma, '$queryRaw')
        .mockImplementation(jest.fn().mockResolvedValue([]));
      const before = db.access_grants.rows.length;
      if (mode === 'issuance') {
        await expect(
          issuePlatformGrant(
            prisma,
            { principalId: OPERATOR, impersonated: false, aal2: true },
            { principal_id: STAFF, intent_id: STAFF, reason: 'recovery' },
            NOW,
          ),
        ).rejects.toMatchObject({ code: 'ACCESS.GRANT.NOT_FOUND' });
      } else if (mode === 'bootstrap') {
        await expect(
          bootstrapFirstPlatformOperator(prisma, {
            principalId: STAFF,
            reason: 'first operator',
            now: NOW,
          }),
        ).resolves.toEqual({ ok: false, reason: 'PRINCIPAL_NOT_FOUND' });
      } else {
        await expect(
          issueReleaseOwnerGrant(
            prisma,
            {
              issuerId: OPERATOR,
              principalId: STAFF,
              intentId: STAFF,
              reason: 'recovery',
              now: NOW,
            },
            () => Promise.resolve(true),
          ),
        ).resolves.toEqual({ ok: false, reason: 'PRINCIPAL_NOT_OPERATOR' });
      }
      expect(lock).toHaveBeenCalledTimes(1);
      // The issuer's own tenant is read for its authority (INV-AUTHZ-355); the
      // target's eligibility is never read after an empty lock.
      expect(db.profiles.findUnique).not.toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: STAFF }),
        }),
      );
      expect(db.access_grants.rows).toHaveLength(before);
      expect(db.public_users.rows).toHaveLength(0);
      expect(db.control_plane_audit_facts.rows).toHaveLength(0);
      expect(db.access_grants.create).not.toHaveBeenCalled();
      expect(db.public_users.createMany).not.toHaveBeenCalled();
      expect(db.control_plane_audit_facts.create).not.toHaveBeenCalled();
    },
  );
});
