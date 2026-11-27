import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  assertCanGrantRole,
  assertInviterCanGrant,
} from './invitation-role-ceiling';
import { PrismaService } from '../prisma/prisma.service';

describe('invitation-role-ceiling (R18-11)', () => {
  describe('assertCanGrantRole', () => {
    it('throws BadRequest for an unknown target role', () => {
      expect(() => assertCanGrantRole(['admin'], 'not_a_role')).toThrow(
        BadRequestException,
      );
    });

    it('throws Forbidden when the inviter has no recognised role', () => {
      expect(() => assertCanGrantRole([], 'teacher')).toThrow(
        ForbiddenException,
      );
      expect(() => assertCanGrantRole(['bogus_role'], 'teacher')).toThrow(
        ForbiddenException,
      );
    });

    it('blocks an admin from granting a governance-tier role (owner)', () => {
      expect(() => assertCanGrantRole(['admin'], 'owner')).toThrow(
        ForbiddenException,
      );
    });

    it('blocks an admin from granting platform_admin', () => {
      expect(() => assertCanGrantRole(['admin'], 'platform_admin')).toThrow(
        ForbiddenException,
      );
    });

    it('blocks a principal from granting org_admin (governance)', () => {
      expect(() => assertCanGrantRole(['principal'], 'org_admin')).toThrow(
        ForbiddenException,
      );
    });

    it('allows platform_admin to grant a governance role (owner)', () => {
      expect(() =>
        assertCanGrantRole(['platform_admin'], 'owner'),
      ).not.toThrow();
    });

    it('allows owner to grant org_admin (governance)', () => {
      expect(() => assertCanGrantRole(['owner'], 'org_admin')).not.toThrow();
    });

    it('does not let an owner alias grant a platform role', () => {
      expect(() =>
        assertCanGrantRole(['school_owner'], 'platform_admin'),
      ).toThrow(ForbiddenException);
    });

    it('allows a platform admin to grant a platform role', () => {
      expect(() =>
        assertCanGrantRole(['platform_admin'], 'platform_admin'),
      ).not.toThrow();
    });

    it('allows an admin to grant a lower-authority role (teacher)', () => {
      expect(() => assertCanGrantRole(['admin'], 'teacher')).not.toThrow();
    });

    it('allows an admin to grant an equal-authority role (bursar)', () => {
      // admin and bursar are both level 35.
      expect(() => assertCanGrantRole(['admin'], 'bursar')).not.toThrow();
    });

    it('blocks a teacher from granting a more-privileged role (admin)', () => {
      expect(() => assertCanGrantRole(['teacher'], 'admin')).toThrow(
        ForbiddenException,
      );
    });

    it('uses the inviter most-privileged role when multiple are held', () => {
      // principal (15) + teacher (42): the min (15) governs — can grant admin.
      expect(() =>
        assertCanGrantRole(['teacher', 'principal'], 'admin'),
      ).not.toThrow();
      // but still cannot grant a governance role without being PA/owner.
      expect(() =>
        assertCanGrantRole(['teacher', 'principal'], 'owner'),
      ).toThrow(ForbiddenException);
    });
  });

  describe('assertInviterCanGrant', () => {
    const AUTHORIZING = ['admin', 'platform_admin', 'owner'];
    const makePrisma = (
      roles: { role: string; organization_id: string | null }[],
    ) =>
      ({
        user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
      }) as unknown as PrismaService;

    it('resolves roles scoped to the user and tenant', async () => {
      const prisma = makePrisma([{ role: 'admin', organization_id: null }]);
      await assertInviterCanGrant(
        prisma,
        't1',
        'u1',
        'teacher',
        null,
        AUTHORIZING,
      );
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'u1', tenant_id: 't1' },
          distinct: ['role', 'organization_id'],
        }),
      );
      const query = (prisma.user_roles.findMany as jest.Mock).mock.calls[0][0];
      expect(query.take).toBeUndefined();
    });

    it('rejects when the resolved roles cannot grant the target', async () => {
      const prisma = makePrisma([{ role: 'admin', organization_id: null }]);
      await expect(
        assertInviterCanGrant(prisma, 't1', 'u1', 'owner', null, AUTHORIZING),
      ).rejects.toThrow(ForbiddenException);
    });

    it('resolves to no role and rejects (fail closed)', async () => {
      const prisma = makePrisma([]);
      await expect(
        assertInviterCanGrant(prisma, 't1', 'u1', 'teacher', null, AUTHORIZING),
      ).rejects.toThrow(ForbiddenException);
    });

    it('fails closed (no DB query) when the inviter id is missing', async () => {
      const prisma = makePrisma([
        { role: 'platform_admin', organization_id: null },
      ]);
      await expect(
        assertInviterCanGrant(prisma, 't1', '', 'teacher', null, AUTHORIZING),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });

    it('fails closed when the tenant id is missing', async () => {
      const prisma = makePrisma([
        { role: 'platform_admin', organization_id: null },
      ]);
      await expect(
        assertInviterCanGrant(prisma, '', 'u1', 'teacher', null, AUTHORIZING),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });
});
