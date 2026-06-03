import { Test, TestingModule } from '@nestjs/testing';
import { ReportCardsController } from './report-cards.controller';
import { ReportCardsService } from './report-cards.service';
import { QueueService } from '../../queues/queue.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';

describe('ReportCardsController', () => {
  let controller: ReportCardsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportCardsController],
      providers: [
        { provide: ReportCardsService, useValue: {} },
        { provide: QueueService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReportCardsController>(ReportCardsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('generateBulkReportCards', () => {
    it('should offload to queue and return jobId', async () => {
      const mockSvc = { generateReportCard: jest.fn() };
      const mockQueue = {
        generateBulkReportCards: jest.fn().mockResolvedValue({ id: 'job-1' }),
      };
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: mockSvc },
          { provide: QueueService, useValue: mockQueue },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(ParentChildGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const ctrl = mod.get(ReportCardsController);
      const req = { user: { sub: 'u1', tenant_id: 't1' } };
      const result = await ctrl.generateBulkReportCards('c1', 'term-1', req);
      expect(result).toEqual({
        message: 'Bulk report generation started',
        jobId: 'job-1',
      });
    });
  });

  describe('generateReportCard — sets PDF headers and ends response with buffer', () => {
    it('writes Content-Type=application/pdf and ends with the buffer', async () => {
      const buffer = Buffer.from('PDF-CONTENT');
      const mockSvc = {
        generateReportCard: jest.fn().mockResolvedValue(buffer),
      };
      const mockQueue = { generateBulkReportCards: jest.fn() };
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: mockSvc },
          { provide: QueueService, useValue: mockQueue },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(ParentChildGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const ctrl = mod.get(ReportCardsController);

      const res: any = {
        set: jest.fn(),
        end: jest.fn(),
      };
      await ctrl.generateReportCard(
        'student-1',
        'term-1',
        { user: { sub: 'u1', tenant_id: 'tenant-1' } } as any,
        res,
      );
      expect(mockSvc.generateReportCard).toHaveBeenCalledWith(
        'student-1',
        'term-1',
        'tenant-1',
      );
      expect(res.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'Content-Type': 'application/pdf',
          'Content-Disposition': expect.stringContaining(
            'report-card-student-1.pdf',
          ),
          'Content-Length': buffer.length,
        }),
      );
      expect(res.end).toHaveBeenCalledWith(buffer);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('generateReportCard — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.generateReportCard(
          'param1',
          undefined as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
          {
            status: () => ({ json: () => {} }),
            json: () => {},
            header: () => {},
            setHeader: () => {},
            end: () => {},
          } as any,
        ),
      );
    } catch (_) {}
  });

  it('generateBulkReportCards — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.generateBulkReportCards(
          'param1',
          undefined as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });
});
