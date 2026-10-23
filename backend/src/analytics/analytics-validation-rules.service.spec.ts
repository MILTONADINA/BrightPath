import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsValidationRulesService } from './analytics-validation-rules.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnalyticsValidationRulesService', () => {
  let service: AnalyticsValidationRulesService;
  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    system_settings: { upsert: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsValidationRulesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(AnalyticsValidationRulesService);
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    mockPrisma.system_settings.upsert.mockResolvedValue({ id: 'ss-1' });
  });

  it('upserts validation_rules to system_settings scoped to the caller tenant', async () => {
    const rules = { password_rules: { min_length: 8 } };

    const result = await service.update('user-1', rules as any);

    expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { tenant_id: true },
    });
    expect(mockPrisma.system_settings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id_category_key: {
            tenant_id: 'tenant-1',
            category: 'validation',
            key: 'validation_rules',
          },
        },
        create: expect.objectContaining({
          tenant_id: 'tenant-1',
          category: 'validation',
          key: 'validation_rules',
          value: rules,
          updated_by: 'user-1',
        }),
        update: expect.objectContaining({ value: rules, updated_by: 'user-1' }),
      }),
    );
    // Echoes the persisted rules back to the caller.
    expect(result).toBe(rules);
  });

  it('fails closed with 403 and never upserts when the profile has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(null);

    await expect(service.update('ghost', {} as any)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(mockPrisma.system_settings.upsert).not.toHaveBeenCalled();
  });
});
