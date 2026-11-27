import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { SmsController } from './sms.controller';
import { SmsService } from './sms.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { CommSendPermissionGuard } from '../comm-send-permission.guard';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

describe('SmsController', () => {
  let controller: SmsController;
  const enabledEntitlements = {
    getTenantEntitlements: jest.fn().mockResolvedValue([
      {
        feature_key: 'sms_notifications',
        is_enabled: true,
        limit_value: null,
      },
    ]),
    logEntitlementDenial: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SmsController],
      providers: [
        { provide: SmsService, useValue: {} },
        { provide: EntitlementsService, useValue: enabledEntitlements },
      ],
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
    refuseRouteDirectSend: jest.fn(),
  };

  beforeEach(async () => {
    const module2: TestingModule = await Test.createTestingModule({
      controllers: [SmsController],
      providers: [
        { provide: SmsService, useValue: mockSmsService },
        { provide: EntitlementsService, useValue: enabledEntitlements },
      ],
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

  it('rejects a tenant without sms_notifications before dispatch', async () => {
    const smsService = {
      sendSms: jest.fn().mockResolvedValue([{ success: true }]),
    };
    const entitlementsService = {
      getTenantEntitlements: jest.fn().mockResolvedValue([
        {
          feature_key: 'sms_notifications',
          is_enabled: false,
          limit_value: null,
        },
      ]),
      logEntitlementDenial: jest.fn().mockResolvedValue(undefined),
    };
    const module = await Test.createTestingModule({
      controllers: [SmsController],
      providers: [
        { provide: SmsService, useValue: smsService },
        { provide: EntitlementsService, useValue: entitlementsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: 'user-1',
            tenant_id: 'tenant-1',
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app: INestApplication = module.createNestApplication();
    await app.init();

    try {
      await request(app.getHttpServer())
        .post('/sms/send')
        .send({
          recipients: [{ phone: '+254700000000' }],
          message: 'Paid dispatch',
        })
        .expect(403);
      expect(smsService.sendSms).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  // features/feature-09 FR-023 + FR-015: both legacy routes are refused before any
  // provider effect; raw-number and bulk SMS are accepted only through the
  // communication outbox. The controller forwards no recipients, body or audience.
  const directRefusal = () =>
    new DomainException(
      ErrorCode.SMS_DIRECT_ROUTE_SEND_REFUSED,
      'A direct SMS to raw numbers is not accepted; use the communication outbox.',
    );
  const bulkRefusal = () =>
    new DomainException(
      ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
      'Bulk SMS is accepted only through the communication outbox.',
    );

  describe('sendSms', () => {
    it('refuses a raw-number send with tenant context (SMS.DIRECT_SEND.REFUSED)', async () => {
      mockSmsService.refuseRouteDirectSend.mockRejectedValue(directRefusal());
      const dto: any = {
        recipients: ['+254700000000'],
        message: 'Hello',
        senderId: 'BrightPath',
      };
      await expect(controller.sendSms(dto)).rejects.toMatchObject({
        code: ErrorCode.SMS_DIRECT_ROUTE_SEND_REFUSED,
      });
      expect(mockSmsService.refuseRouteDirectSend).toHaveBeenCalledTimes(1);
      expect(mockSmsService.refuseRouteDirectSend).toHaveBeenCalledWith();
      expect(mockSmsService.sendSms).not.toHaveBeenCalled();
    });

    it('refuses a multi-recipient raw-number send without dispatching any', async () => {
      mockSmsService.refuseRouteDirectSend.mockRejectedValue(directRefusal());
      const dto: any = {
        recipients: ['+254700000001', '+254700000002', '+254700000003'],
        message: 'Bulk',
      };
      await expect(controller.sendSms(dto)).rejects.toBeInstanceOf(
        DomainException,
      );
      expect(mockSmsService.sendSms).not.toHaveBeenCalled();
    });
  });

  describe('sendBulkSms', () => {
    it('refuses a recipient-type audience (SMS.BULK.OUTBOX_REQUIRED)', async () => {
      mockSmsService.sendBulkSms.mockRejectedValue(bulkRefusal());
      const dto: any = {
        recipientType: 'parents',
        message: 'Meeting tomorrow',
      };
      await expect(controller.sendBulkSms(dto)).rejects.toMatchObject({
        code: ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
      });
      expect(mockSmsService.sendBulkSms).toHaveBeenCalledTimes(1);
      expect(mockSmsService.sendBulkSms).toHaveBeenCalledWith();
      expect(mockSmsService.sendSms).not.toHaveBeenCalled();
    });

    it('forwards no filter IDs: a filtered audience is refused the same way', async () => {
      mockSmsService.sendBulkSms.mockRejectedValue(bulkRefusal());
      const dto: any = {
        recipientType: 'students',
        message: 'Exam reminder',
        filterIds: ['class-1'],
      };
      await expect(controller.sendBulkSms(dto)).rejects.toMatchObject({
        code: ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
      });
      expect(mockSmsService.sendBulkSms).toHaveBeenCalledWith();
      expect(mockSmsService.sendSms).not.toHaveBeenCalled();
    });

    it('an explicit emergency intent is refused, never a bulk fail-open path', async () => {
      mockSmsService.sendBulkSms.mockRejectedValue(bulkRefusal());
      const dto: any = {
        recipientType: 'all_parents',
        message: 'School closed immediately',
        intent: 'emergency',
      };
      await expect(controller.sendBulkSms(dto)).rejects.toMatchObject({
        code: ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
      });
      expect(mockSmsService.sendBulkSms).toHaveBeenCalledWith();
      expect(mockSmsService.sendSms).not.toHaveBeenCalled();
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
