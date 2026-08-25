import { Test, TestingModule } from '@nestjs/testing';
import { GradesScaleController } from './grades-scale.controller';
import { GradesGradingService } from './grades-grading.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';

describe('GradesScaleController', () => {
  let controller: GradesScaleController;
  const grading = { saveScaleSettings: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesScaleController],
      providers: [{ provide: GradesGradingService, useValue: grading }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesScaleController);
  });

  afterEach(() => jest.clearAllMocks());

  it('saves scale settings using the caller tenant from the JWT', () => {
    grading.saveScaleSettings.mockReturnValue({ success: true });
    const dto = {
      settings: [{ grade: 'A', min_score: 80, max_score: 100, points: 4 }],
    };
    const req = {
      user: { sub: 'u-1', tenant_id: 't-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    controller.saveScaleSettings(dto, req);
    expect(grading.saveScaleSettings).toHaveBeenCalledWith(dto.settings, 't-1');
  });

  it('denies a school-scoped administrator from changing the tenant-wide scale', () => {
    const req = {
      user: { sub: 'u-1', tenant_id: 't-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    } as never;

    expect(() => controller.saveScaleSettings({ settings: [] }, req)).toThrow(
      ForbiddenException,
    );
    expect(grading.saveScaleSettings).not.toHaveBeenCalled();
  });
});
