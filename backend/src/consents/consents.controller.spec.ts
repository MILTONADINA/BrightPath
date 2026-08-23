import {
  ForbiddenException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';

describe('ConsentsController', () => {
  let controller: ConsentsController;
  const tx = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    user_roles: { findMany: jest.fn() },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const req = {
    user: { sub: 'user-controller-tag', tenant_id: 'tenant-controller-tag' },
  } as any;

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) => callback(tx),
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConsentsController],
      providers: [
        ConsentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ConsentsController);
  });

  it('is defined', () => expect(controller).toBeDefined());

  it('checks consent using the authenticated tenant', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'active-tag' }]);
    await expect(controller.checkConsent(req, 'analytics')).resolves.toEqual({
      opted_in: true,
    });
    expect(JSON.stringify(prisma.$queryRaw.mock.calls[0])).toContain(
      'tenant-controller-tag',
    );
  });

  it('preserves a successful no-row consent check as false', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await expect(controller.checkConsent(req, 'analytics')).resolves.toEqual({
      opted_in: false,
    });
  });

  it('propagates self-check lookup outages', async () => {
    prisma.$queryRaw.mockRejectedValueOnce(new Error('DB down'));
    await expect(controller.checkConsent(req, 'analytics')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('grants and revokes within authenticated tenant context', async () => {
    tx.$executeRaw.mockResolvedValue(1);
    tx.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      controller.grantConsent(req, { type: 'marketing' }),
    ).resolves.toEqual({ success: true });

    tx.$executeRaw.mockReset().mockResolvedValue(1);
    await expect(
      controller.revokeConsent(req, { type: 'marketing' }),
    ).resolves.toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it.each(['grantConsent', 'revokeConsent'] as const)(
    '%s rejects a JWT without trusted tenant context',
    async (method) => {
      await expect(
        controller[method]({ user: { sub: 'user-controller-tag' } } as any, {
          type: 'marketing',
        }),
      ).rejects.toThrow(ForbiddenException);
    },
  );

  it.each(['grantConsent', 'revokeConsent'] as const)(
    '%s propagates transition write errors',
    async (method) => {
      prisma.$transaction.mockRejectedValueOnce(new Error('write down'));
      await expect(
        controller[method](req, { type: 'marketing' }),
      ).rejects.toThrow(InternalServerErrorException);
    },
  );

  it('returns a non-empty batch result scoped to the authenticated tenant', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ user_id: 'user-1-tag' }]);
    const result = await controller.batchCheckConsents(req, {
      userIds: ['user-1-tag', 'user-2-tag'],
      type: 'analytics',
    });
    expect(result).toHaveLength(2);
    expect(result).toEqual([
      { user_id: 'user-1-tag', opted_in: true },
      { user_id: 'user-2-tag', opted_in: false },
    ]);
    expect(JSON.stringify(prisma.$queryRaw.mock.calls[0])).toContain(
      'tenant-controller-tag',
    );
  });

  it('propagates batch lookup outages and rejects missing tenant context', async () => {
    prisma.$queryRaw.mockRejectedValueOnce({ code: 'DB_DOWN' });
    await expect(
      controller.batchCheckConsents(req, {
        userIds: ['user-1-tag'],
        type: 'analytics',
      }),
    ).rejects.toThrow(ServiceUnavailableException);
    await expect(
      controller.batchCheckConsents({ user: { sub: 'admin-tag' } } as any, {
        userIds: ['user-1-tag'],
        type: 'analytics',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  describe('RBAC metadata', () => {
    const reflector = new Reflector();
    const proto = ConsentsController.prototype;
    const skipRolesFor = (handler: keyof typeof proto) =>
      reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, [
        proto[handler] as any,
        ConsentsController,
      ]);

    it.each(['checkConsent', 'grantConsent', 'revokeConsent'] as const)(
      'keeps authenticated self-service handler %s role-independent',
      (handler) => expect(skipRolesFor(handler)).toBe(true),
    );

    it('keeps batch-check behind its admin/principal role gate', () => {
      expect(skipRolesFor('batchCheckConsents')).toBeUndefined();
      expect(
        reflector.getAllAndOverride(ROLES_KEY, [
          proto.batchCheckConsents,
          ConsentsController,
        ]),
      ).toEqual([UserRole.ADMIN, UserRole.PRINCIPAL]);
    });
  });
});
