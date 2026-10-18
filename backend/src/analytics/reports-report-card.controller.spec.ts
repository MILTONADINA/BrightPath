import { Test, TestingModule } from '@nestjs/testing';
import { ReportsReportCardController } from './reports-report-card.controller';
import { ReportsReportCardService } from './reports-report-card.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('ReportsReportCardController', () => {
  let controller: ReportsReportCardController;

  const mockService = {
    resolveUrl: jest.fn().mockResolvedValue({ url: '/api/v1/report-cards' }),
  };

  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoles: ['admin'],
  } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportsReportCardController],
      providers: [{ provide: ReportsReportCardService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReportsReportCardController>(
      ReportsReportCardController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with the caller sub and dto', async () => {
    const dto = { studentId: 'stu-1', termId: 'term-1' };
    mockService.resolveUrl.mockResolvedValueOnce({ url: '/u' });
    const res = await controller.generateReportCard(dto, req);
    expect(res).toEqual({ url: '/u' });
    expect(mockService.resolveUrl).toHaveBeenCalledWith(
      'user-1',
      dto,
      'tenant-1',
      ['admin'],
    );
  });
});
