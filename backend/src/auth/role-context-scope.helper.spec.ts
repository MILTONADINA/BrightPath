import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createRoleContextInActorScope,
  listRoleContextsInActorScope,
} from './role-context-scope.helper';
import { ROLE_CONTEXT_RESPONSE_SELECT } from './role-context-response.mapper';

/**
 * INV-TENANCY-002 for /auth/roles/contexts — the endpoints that both LIST the
 * tenant's whole staff-to-role map and MINT role rows.
 */
const SCHOOL_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B = '22222222-2222-4222-8222-222222222222';

describe('role context scope (INV-TENANCY-002)', () => {
  const prisma = {
    profiles: { findFirst: jest.fn() },
    user_roles: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };
  const service = prisma as unknown as PrismaService;

  const actorHolds = (
    rows: { role: string; organization_id: string | null }[],
  ) =>
    prisma.user_roles.findMany.mockImplementation((args: any) =>
      args?.select?.organization_id ? rows : [],
    );

  // FR-006: a full ROLE_CONTEXT_RESPONSE_SELECT row (the projected shape).
  const roleRow = (id: string) => ({
    id,
    user_id: 'target-1',
    tenant_id: 'tenant-1',
    organization_id: null,
    role: 'teacher',
    department: null,
    title: null,
    created_at: null,
    updated_at: null,
  });

  beforeEach(() => {
    prisma.profiles.findFirst.mockReset().mockResolvedValue({ id: 'target-1' });
    prisma.user_roles.findMany.mockReset();
    prisma.user_roles.findFirst.mockReset();
    prisma.user_roles.create.mockReset().mockResolvedValue({ id: 'row-1' });
  });

  describe('GET /auth/roles/contexts', () => {
    it('narrows the listing to the schools the caller holds', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: SCHOOL_A },
      ]);

      await listRoleContextsInActorScope(service, 'tenant-1', 'actor-1');

      const listCall = prisma.user_roles.findMany.mock.calls[1][0];
      expect(listCall.where).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: { in: [SCHOOL_A] },
        }),
      );
    });

    it('does not let an unrelated school role donate inventory scope', async () => {
      prisma.user_roles.findMany
        .mockResolvedValueOnce([
          { role: 'admin', organization_id: SCHOOL_A },
          { role: 'driver', organization_id: SCHOOL_B },
        ])
        .mockResolvedValueOnce([]);

      await listRoleContextsInActorScope(service, 'tenant-1', 'actor-1');

      expect(prisma.user_roles.findMany.mock.calls[1][0].where).toEqual({
        tenant_id: 'tenant-1',
        organization_id: { in: [SCHOOL_A] },
      });
    });

    it('leaves a tenant-wide caller listing the whole tenant', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);

      await listRoleContextsInActorScope(service, 'tenant-1', 'actor-1');

      expect(prisma.user_roles.findMany.mock.calls[1][0].where).toEqual({
        tenant_id: 'tenant-1',
      });
    });

    it('returns an explicit cursor when more bounded rows exist', async () => {
      prisma.user_roles.findMany
        .mockResolvedValueOnce([{ role: 'admin', organization_id: null }])
        .mockResolvedValueOnce([
          roleRow('row-3'),
          roleRow('row-2'),
          roleRow('row-1'),
        ]);

      await expect(
        listRoleContextsInActorScope(service, 'tenant-1', 'actor-1', {
          take: 2,
        }),
      ).resolves.toEqual({
        items: [roleRow('row-3'), roleRow('row-2')],
        hasMore: true,
        nextCursor: 'row-2',
      });
      expect(prisma.user_roles.findMany.mock.calls[1][0].select).toBe(
        ROLE_CONTEXT_RESPONSE_SELECT,
      );
    });
  });

  describe('POST /auth/roles/contexts', () => {
    it('files the new row under the caller school, not tenant-wide', async () => {
      actorHolds([{ role: 'admin', organization_id: SCHOOL_A }]);

      await createRoleContextInActorScope(service, 'tenant-1', 'actor-1', {
        user_id: 'target-1',
        role: 'teacher',
        department: 'Science',
      });

      expect(prisma.user_roles.create).toHaveBeenCalledWith({
        data: {
          user_id: 'target-1',
          role: 'teacher',
          department: 'Science',
          title: null,
          tenant_id: 'tenant-1',
          organization_id: SCHOOL_A,
        },
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('refuses a tenant-wide admin grant from a school-scoped admin', async () => {
      actorHolds([
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'admin', organization_id: SCHOOL_B },
      ]);

      await expect(
        createRoleContextInActorScope(service, 'tenant-1', 'actor-1', {
          user_id: 'target-1',
          role: 'admin',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.user_roles.create).not.toHaveBeenCalled();
    });

    it('lets a multi-school admin select one authorizing school explicitly', async () => {
      actorHolds([
        { role: 'admin', organization_id: SCHOOL_A },
        { role: 'admin', organization_id: SCHOOL_B },
      ]);

      await createRoleContextInActorScope(service, 'tenant-1', 'actor-1', {
        user_id: 'target-1',
        role: 'teacher',
        organization_id: SCHOOL_A,
      });

      expect(prisma.user_roles.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ organization_id: SCHOOL_A }),
        select: ROLE_CONTEXT_RESPONSE_SELECT,
      });
    });

    it('rejects a destination outside the actor same-row scope', async () => {
      actorHolds([{ role: 'admin', organization_id: SCHOOL_A }]);

      await expect(
        createRoleContextInActorScope(service, 'tenant-1', 'actor-1', {
          user_id: 'target-1',
          role: 'teacher',
          organization_id: SCHOOL_B,
        }),
      ).rejects.toThrow('outside your school scope');
      expect(prisma.user_roles.create).not.toHaveBeenCalled();
    });
  });
});
