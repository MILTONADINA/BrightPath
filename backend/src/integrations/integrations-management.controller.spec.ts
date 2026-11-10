import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { IntegrationsManagementController } from './integrations-management.controller';
import { IntegrationsManagementService } from './integrations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('IntegrationsManagementController', () => {
  let controller: IntegrationsManagementController;
  let prisma: any;

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsManagementController],
      providers: [
        IntegrationsManagementService,
        {
          provide: PrismaService,
          useValue: {
            integration_settings: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
              create: jest.fn(),
            },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(IntegrationsManagementController);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('lists tenant integrations scoped by tenant', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([{ id: 'i1' }]);
      const result = await controller.list(req);
      expect(prisma.integration_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
      expect(result).toEqual([{ id: 'i1' }]);
    });

    it('refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([]);
      await expect(async () =>
        controller.list(authenticatedRequestFixture({})),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getByProvider', () => {
    it('returns the provider row for the tenant', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        provider: 'microsoft_teams',
      });
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(prisma.integration_settings.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', provider: 'microsoft_teams' },
        }),
      );
      // FR-019/FR-021: a row with no current decision projects CANDIDATE.
      expect(result).toEqual({
        id: 'i1',
        provider: 'microsoft_teams',
        custody_status: 'CANDIDATE',
      });
    });

    it('returns null when not connected', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('updates a tenant-owned integration', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
      });
      prisma.integration_settings.update.mockResolvedValue({
        id: 'i1',
        is_active: false,
      });
      const result = await controller.update('i1', { is_active: false }, req);
      expect(prisma.integration_settings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'i1' },
          data: expect.objectContaining({ is_active: false }),
        }),
      );
      expect(result).toEqual({ id: 'i1', is_active: false });
    });

    it('throws 404 when integration not in caller tenant', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(
        controller.update('i1', { is_active: true }, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
    });

    it('omits is_active from update data when undefined', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
      });
      prisma.integration_settings.update.mockResolvedValue({ id: 'i1' });
      await controller.update('i1', {}, req);
      const callArg = prisma.integration_settings.update.mock.calls[0][0];
      expect(callArg.data).not.toHaveProperty('is_active');
    });
  });

  describe('US-73.2 syncGoogleClassroom trusts no browser payload', () => {
    it('refuses before any write, whatever the body carries', async () => {
      await expect(
        controller.syncGoogleClassroom({ courses: [{}, {}] } as any, req),
      ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
      expect(prisma.integration_settings.create).not.toHaveBeenCalled();
    });
  });

  describe('FR-019 enabling needs a current provider decision', () => {
    it('refuses to enable a candidate integration; disabling stays allowed', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
        provider: 'mpesa',
      });
      await expect(
        controller.update('i1', { is_active: true }, req),
      ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // Branch coverage — req.user absent on every handler (refused with 403)
  // =========================================================================
  describe('tenant refusal when req.user is undefined', () => {
    it('getByProvider refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(async () =>
        controller.getByProvider(
          'microsoft_teams',
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });

    it('update refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(async () =>
        controller.update(
          'i1',
          { is_active: true },
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });

    it('syncGoogleClassroom refuses with 403 when the tenant is absent', async () => {
      await expect(async () =>
        controller.syncGoogleClassroom({}, authenticatedRequestFixture({})),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });
  });
});
