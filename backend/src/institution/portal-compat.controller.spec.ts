import { Test, TestingModule } from '@nestjs/testing';
import { PortalCompatController } from './portal-compat.controller';
import { PortalCompatService } from './services/portal-compat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PortalCompatController', () => {
  let controller: PortalCompatController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      saveDailyReport: jest.fn(),
      sendDailyReport: jest.fn(),
      recordMilestoneProgress: jest.fn(),
      recordReadingAssessment: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PortalCompatController],
      providers: [{ provide: PortalCompatService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(PortalCompatController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('saveDailyReport forwards sub, studentId and dto', () => {
    service.saveDailyReport.mockReturnValue({ id: 'dr-1' });
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;
    const dto = { mood: 'happy' } as never;
    controller.saveDailyReport('s-1', dto, req);
    expect(service.saveDailyReport).toHaveBeenCalledWith('u-1', 's-1', dto);
  });

  it('sendDailyReport forwards sub, studentId and the dto date', () => {
    service.sendDailyReport.mockReturnValue({ sent: true });
    const req = { user: { sub: 'u-2', tenant_id: 't-2' } } as never;
    const dto = { date: '2026-06-10' } as never;
    controller.sendDailyReport('s-2', dto, req);
    expect(service.sendDailyReport).toHaveBeenCalledWith(
      'u-2',
      's-2',
      '2026-06-10',
    );
  });

  it('recordMilestone forwards sub, studentId and dto', () => {
    service.recordMilestoneProgress.mockReturnValue({ id: 'm-3' });
    const req = { user: { sub: 'u-3', tenant_id: 't-3' } } as never;
    const dto = { milestoneId: 'mil-3', status: 'achieved' } as never;
    controller.recordMilestone('s-3', dto, req);
    expect(service.recordMilestoneProgress).toHaveBeenCalledWith(
      'u-3',
      's-3',
      dto,
    );
  });

  it('recordReading forwards sub, studentId and dto', () => {
    service.recordReadingAssessment.mockReturnValue({ id: 'r-4' });
    const req = { user: { sub: 'u-4', tenant_id: 't-4' } } as never;
    const dto = { level: 'B', wpm: 80 } as never;
    controller.recordReading('s-4', dto, req);
    expect(service.recordReadingAssessment).toHaveBeenCalledWith(
      'u-4',
      's-4',
      dto,
    );
  });
});
