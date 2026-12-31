import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  isParentOrStudentOnly,
  resolveRestrictedRoles,
  assertOwnStudentScope,
  assertOwnStudentScopeResolving,
  assertModuleInTenant,
  decisionStatus,
  decisionUpdatePatch,
} from './secondary-university-idor-guard';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLE_HIERARCHY } from '../../auth/app-roles';

describe('secondary-university-idor-guard', () => {
  const tenantId = 'tenant-1';
  const userId = 'user-1';

  const mockPrisma = {
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    guardians: { findFirst: jest.fn() },
    kcpe_prep_modules: { findFirst: jest.fn() },
  } as unknown as PrismaService;

  beforeEach(() => jest.clearAllMocks());

  describe('isParentOrStudentOnly', () => {
    it('is false for empty roles (staff/internal short-circuit)', () => {
      expect(isParentOrStudentOnly([])).toBe(false);
    });

    it('is true when every role is parent/student tier', () => {
      expect(isParentOrStudentOnly(['student'])).toBe(true);
      expect(isParentOrStudentOnly(['parent'])).toBe(true);
    });

    it('is false when any staff role is present', () => {
      expect(isParentOrStudentOnly(['student', 'admin'])).toBe(false);
    });

    it('is false for a rank-only role (level >= 80, not in LEARNER_ROLES)', () => {
      ROLE_HIERARCHY['rank_probe_role'] = 90;
      try {
        expect(isParentOrStudentOnly(['rank_probe_role'])).toBe(false);
      } finally {
        delete ROLE_HIERARCHY['rank_probe_role'];
      }
    });
  });

  describe('resolveRestrictedRoles', () => {
    it('returns the override without hitting the DB when provided', async () => {
      const roles = await resolveRestrictedRoles(mockPrisma, userId, tenantId, [
        'teacher',
      ]);
      expect(roles).toEqual(['teacher']);
      expect(
        (mockPrisma as unknown as { user_roles: { findMany: jest.Mock } })
          .user_roles.findMany,
      ).not.toHaveBeenCalled();
    });

    it('resolves tenant-scoped roles from user_roles otherwise', async () => {
      (
        mockPrisma as unknown as { user_roles: { findMany: jest.Mock } }
      ).user_roles.findMany.mockResolvedValue([
        { role: 'student', organization_id: null },
        { role: 'parent', organization_id: 'school-1' },
      ]);

      const roles = await resolveRestrictedRoles(mockPrisma, userId, tenantId);

      expect(roles).toEqual(['student', 'parent']);
      // INV-TENANCY-002: role and organization_id come from the SAME row, so
      // the projection selects both and dedupes on the pair.
      expect(
        (mockPrisma as unknown as { user_roles: { findMany: jest.Mock } })
          .user_roles.findMany,
      ).toHaveBeenCalledWith({
        where: { user_id: userId, tenant_id: tenantId },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
    });

    it('INV-TRUTH-004: includes a staff role beyond 100 school bindings', async () => {
      (
        mockPrisma as unknown as { user_roles: { findMany: jest.Mock } }
      ).user_roles.findMany.mockImplementation((args) =>
        Promise.resolve(
          args.distinct
            ? [{ role: 'student' }, { role: 'admin' }]
            : Array.from({ length: 100 }, () => ({ role: 'student' })),
        ),
      );

      const roles = await resolveRestrictedRoles(mockPrisma, userId, tenantId);

      expect(isParentOrStudentOnly(roles)).toBe(false);
      expect(roles).toContain('admin');
    });
  });

  describe('assertOwnStudentScope', () => {
    it('no-ops for staff (non-restricted roles)', async () => {
      await expect(
        assertOwnStudentScope(mockPrisma, userId, 'stu-1', ['admin'], tenantId),
      ).resolves.toBeUndefined();
      expect(
        (mockPrisma as unknown as { students: { findFirst: jest.Mock } })
          .students.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('no-ops when there is no studentId to scope', async () => {
      await expect(
        assertOwnStudentScope(mockPrisma, userId, null, ['student'], tenantId),
      ).resolves.toBeUndefined();
    });

    it('allows a STUDENT touching their own student record', async () => {
      (
        mockPrisma as unknown as { students: { findFirst: jest.Mock } }
      ).students.findFirst.mockResolvedValue({ id: 'self' });

      await expect(
        assertOwnStudentScope(
          mockPrisma,
          userId,
          'self',
          ['student'],
          tenantId,
        ),
      ).resolves.toBeUndefined();
    });

    it('forbids a STUDENT touching a non-owned student record', async () => {
      (
        mockPrisma as unknown as { students: { findFirst: jest.Mock } }
      ).students.findFirst.mockResolvedValue(null);
      (
        mockPrisma as unknown as { guardians: { findFirst: jest.Mock } }
      ).guardians.findFirst.mockResolvedValue(null);

      await expect(
        assertOwnStudentScope(
          mockPrisma,
          userId,
          'other',
          ['student'],
          tenantId,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('assertOwnStudentScopeResolving', () => {
    it('no-ops for a staff override without querying ownership', async () => {
      await expect(
        assertOwnStudentScopeResolving(mockPrisma, userId, 'stu-1', tenantId, [
          'teacher',
        ]),
      ).resolves.toBeUndefined();
      expect(
        (mockPrisma as unknown as { user_roles: { findMany: jest.Mock } })
          .user_roles.findMany,
      ).not.toHaveBeenCalled();
      expect(
        (mockPrisma as unknown as { students: { findFirst: jest.Mock } })
          .students.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('resolves roles from user_roles and forbids a non-owned student', async () => {
      (
        mockPrisma as unknown as { user_roles: { findMany: jest.Mock } }
      ).user_roles.findMany.mockResolvedValue([{ role: 'student' }]);
      (
        mockPrisma as unknown as { students: { findFirst: jest.Mock } }
      ).students.findFirst.mockResolvedValue(null);
      (
        mockPrisma as unknown as { guardians: { findFirst: jest.Mock } }
      ).guardians.findFirst.mockResolvedValue(null);

      await expect(
        assertOwnStudentScopeResolving(mockPrisma, userId, 'other', tenantId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('assertModuleInTenant', () => {
    it('resolves for an in-tenant module (tenant-scoped lookup)', async () => {
      (
        mockPrisma as unknown as { kcpe_prep_modules: { findFirst: jest.Mock } }
      ).kcpe_prep_modules.findFirst.mockResolvedValue({ id: 'mod-1' });

      await expect(
        assertModuleInTenant(mockPrisma, tenantId, 'mod-1'),
      ).resolves.toBeUndefined();
      expect(
        (
          mockPrisma as unknown as {
            kcpe_prep_modules: { findFirst: jest.Mock };
          }
        ).kcpe_prep_modules.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'mod-1', tenant_id: tenantId },
        select: { id: true },
      });
    });

    it('throws NotFound for a foreign/missing module', async () => {
      (
        mockPrisma as unknown as { kcpe_prep_modules: { findFirst: jest.Mock } }
      ).kcpe_prep_modules.findFirst.mockResolvedValue(null);

      await expect(
        assertModuleInTenant(mockPrisma, tenantId, 'foreign'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('decisionStatus (mass-assignment)', () => {
    it('forces a student/parent-only caller to pending regardless of request', () => {
      expect(decisionStatus(['student'], 'accepted')).toBe('pending');
      expect(decisionStatus(['parent'], 'rejected')).toBe('pending');
    });

    it('honors a staff-supplied status and defaults to pending', () => {
      expect(decisionStatus(['admin'], 'accepted')).toBe('accepted');
      expect(decisionStatus(['admin'], undefined)).toBe('pending');
      // FR-009.a: no role is not staff, so the status is not honoured.
      expect(decisionStatus([], 'submitted')).toBe('pending');
    });
  });

  describe('decisionUpdatePatch (mass-assignment)', () => {
    it('omits status for a student/parent-only caller (notes only)', () => {
      expect(
        decisionUpdatePatch(['student'], { status: 'accepted', notes: 'n' }),
      ).toEqual({ notes: 'n' });
    });

    it('includes status for a staff caller', () => {
      expect(
        decisionUpdatePatch(['admin'], { status: 'accepted', notes: 'n' }),
      ).toEqual({ status: 'accepted', notes: 'n' });
    });
  });
});
