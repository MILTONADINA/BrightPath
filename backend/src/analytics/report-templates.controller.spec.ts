import { Test, TestingModule } from '@nestjs/testing';
import { ReportTemplatesController } from './report-templates.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ReportTemplatesController', () => {
  let controller: ReportTemplatesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportTemplatesController],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReportTemplatesController>(
      ReportTemplatesController,
    );
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns an empty list (no backing table yet)', () => {
    expect(controller.getReportTemplates({ userId: 'user-1' })).toEqual([]);
  });
});
