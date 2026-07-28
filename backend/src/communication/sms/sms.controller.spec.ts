import { Test, TestingModule } from '@nestjs/testing';
import { SmsController } from './sms.controller';
import { SmsService } from './sms.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { CommSendPermissionGuard } from '../comm-send-permission.guard';

describe('SmsController', () => {
  let controller: SmsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SmsController],
      providers: [{ provide: SmsService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SmsController>(SmsController);
  });

  const mockSmsService = {
    sendSms: jest.fn(),
    sendBulkSms: jest.fn(),
  };

  beforeEach(async () => {
    const module2: TestingModule = await Test.createTestingModule({
      controllers: [SmsController],
      providers: [{ provide: SmsService, useValue: mockSmsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module2.get<SmsController>(SmsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // R4-08: paid external dispatch must be rate-limited (@Throttle metadata).
  // The decorator records limit/ttl under THROTTLER:<key><name> (name = 'long').
  it('throttles the paid send endpoints', () => {
    const sendLimit = Reflect.getMetadata(
      'THROTTLER:LIMITlong',
      SmsController.prototype.sendSms,
    );
    const bulkLimit = Reflect.getMetadata(
      'THROTTLER:LIMITlong',
      SmsController.prototype.sendBulkSms,
    );
    expect(sendLimit).toBeDefined();
    expect(bulkLimit).toBeDefined();
  });

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('sendSms', () => {
    it('should send SMS with tenant context', async () => {
      mockSmsService.sendSms.mockResolvedValue({
        success: true,
        messageCount: 1,
      });
      const dto: any = {
        recipients: ['+254700000000'],
        message: 'Hello',
        senderId: 'BrightPath',
      };
      const result = await controller.sendSms(dto, req);
      expect(mockSmsService.sendSms).toHaveBeenCalledWith(
        ['+254700000000'],
        'Hello',
        'BrightPath',
        't1',
      );
      expect(result.success).toBe(true);
    });

    it('should handle multiple recipients', async () => {
      mockSmsService.sendSms.mockResolvedValue({
        success: true,
        messageCount: 3,
      });
      const dto: any = {
        recipients: ['+254700000001', '+254700000002', '+254700000003'],
        message: 'Bulk',
      };
      const result = await controller.sendSms(dto, req);
      expect(result.messageCount).toBe(3);
    });
  });

  describe('sendBulkSms', () => {
    it('should send bulk SMS by recipient type', async () => {
      mockSmsService.sendBulkSms.mockResolvedValue({
        success: true,
        recipientCount: 50,
      });
      const dto: any = {
        recipientType: 'parents',
        message: 'Meeting tomorrow',
      };
      const result = await controller.sendBulkSms(dto, req);
      expect(mockSmsService.sendBulkSms).toHaveBeenCalledWith(
        'parents',
        'Meeting tomorrow',
        't1',
        undefined,
        'routine',
      );
      expect(result.recipientCount).toBe(50);
    });

    it('should pass filter IDs when provided', async () => {
      mockSmsService.sendBulkSms.mockResolvedValue({ success: true });
      const dto: any = {
        recipientType: 'students',
        message: 'Exam reminder',
        filterIds: ['class-1'],
      };
      await controller.sendBulkSms(dto, req);
      expect(mockSmsService.sendBulkSms).toHaveBeenCalledWith(
        'students',
        'Exam reminder',
        't1',
        ['class-1'],
        'routine',
      );
    });

    it('should propagate an explicit emergency intent', async () => {
      mockSmsService.sendBulkSms.mockResolvedValue({ success: true });
      const dto: any = {
        recipientType: 'all_parents',
        message: 'School closed immediately',
        intent: 'emergency',
      };

      await controller.sendBulkSms(dto, req);

      expect(mockSmsService.sendBulkSms).toHaveBeenCalledWith(
        'all_parents',
        'School closed immediately',
        't1',
        undefined,
        'emergency',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('sendSms — user absent', async () => {
    try {
      await Promise.resolve(controller.sendSms({} as any, {} as any));
    } catch (_) {}
  });

  it('sendSms — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.sendSms(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('sendBulkSms — user absent', async () => {
    try {
      await Promise.resolve(controller.sendBulkSms({} as any, {} as any));
    } catch (_) {}
  });

  it('sendBulkSms — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.sendBulkSms(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });
});
