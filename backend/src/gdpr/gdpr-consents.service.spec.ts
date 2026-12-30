import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { GdprConsentsService } from './gdpr-consents.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GdprConsentsService — version compare-and-set', () => {
  let service: GdprConsentsService;
  let prisma: any;

  const tenantId = 'tenant-uuid-456';
  const consentId = 'consent-uuid-1';
  const subjectId = '20000000-0000-4000-8000-000000000001';
  const actor = {
    actorUserId: subjectId,
    organizationScope: { tenantWide: true, organizationIds: [] },
  };
  const settingCategory = `user_consent_${subjectId}_marketing`;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GdprConsentsService,
        {
          provide: PrismaService,
          useValue: {
            user_roles: {
              findFirst: jest.fn().mockResolvedValue({ id: 'role' }),
            },
            tenant_settings: {
              findFirst: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get(GdprConsentsService);
    prisma = module.get(PrismaService);
  });

  it('updateConsent CASes on the read version and does not clobber a stale write', async () => {
    prisma.tenant_settings.findFirst.mockResolvedValueOnce({
      id: consentId,
      tenant_id: tenantId,
      setting_category: settingCategory,
      settings: { granted: true, version: 3 },
    });
    // Simulate a concurrent writer having already bumped version past 3:
    // the CAS updateMany matches no rows.
    prisma.tenant_settings.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.updateConsent(consentId, false, tenantId, actor),
    ).rejects.toBeInstanceOf(ConflictException);

    // The stale write must scope its WHERE by the version it read (3).
    expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: consentId,
          tenant_id: tenantId,
          settings: { path: ['version'], equals: 3 },
        }),
      }),
    );
    // No bare where:{id} update path is taken.
    expect(prisma.tenant_settings.update).not.toHaveBeenCalled();
  });

  it('updateConsent commits and bumps version when the CAS matches', async () => {
    prisma.tenant_settings.findFirst
      .mockResolvedValueOnce({
        id: consentId,
        tenant_id: tenantId,
        setting_category: settingCategory,
        settings: { granted: true, version: 3 },
      })
      .mockResolvedValueOnce({
        id: consentId,
        tenant_id: tenantId,
        settings: { granted: false, version: 4 },
      });
    prisma.tenant_settings.updateMany.mockResolvedValueOnce({ count: 1 });

    const result = await service.updateConsent(
      consentId,
      false,
      tenantId,
      actor,
    );

    expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          settings: expect.objectContaining({ granted: false, version: 4 }),
        }),
      }),
    );
    expect(result.version).toBe(4);
  });

  it('upsertConsent CASes on the existing version for the update path', async () => {
    prisma.tenant_settings.findFirst
      .mockResolvedValueOnce({
        id: consentId,
        tenant_id: tenantId,
        settings: { consent_type: 'marketing', granted: false, version: 2 },
      })
      .mockResolvedValueOnce({
        id: consentId,
        tenant_id: tenantId,
        settings: { consent_type: 'marketing', granted: true, version: 3 },
      });
    prisma.tenant_settings.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.upsertConsent(subjectId, 'marketing', true, tenantId, actor),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: consentId,
          tenant_id: tenantId,
          settings: { path: ['version'], equals: 2 },
        }),
      }),
    );
    expect(prisma.tenant_settings.update).not.toHaveBeenCalled();
  });
});
