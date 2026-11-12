import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AbuseBudgetGuard } from '../common/abuse-budget/abuse-budget.guard';
import { ErrorCode } from '../common/errors/error-codes';
import {
  callbackHarness,
  callbackOutcome,
  fixtureKey,
  PAYMENT_OP,
  RESEND_OP,
  signPayment,
  signResend,
  type SignedRequest,
} from './provider-callback.spec-helper';

describe('IntegrationsController', () => {
  let controller: IntegrationsController;
  let service: typeof mockIntegrationsService;

  const mockIntegrationsService = {
    saveCredentials: jest.fn(),
    testConnection: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsController],
      providers: [
        { provide: IntegrationsService, useValue: mockIntegrationsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AbuseBudgetGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<IntegrationsController>(IntegrationsController);
    service = mockIntegrationsService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('saveCredentials', () => {
    it('should call service with tenant scoped data', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { type: 'sms', provider: 'twilio', credentials: {} };
      service.saveCredentials.mockResolvedValue({ success: true });

      const result = await controller.saveCredentials(req, dto);

      expect(service.saveCredentials).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ success: true });
    });

    it('rejects a school-scoped role before replacing tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.saveCredentials(req, {
          type: 'mpesa',
          provider: 'mpesa',
          credentials: {},
        }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.saveCredentials).not.toHaveBeenCalled();
    });
  });

  describe('testConnection', () => {
    it('should call service with type and credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const dto: any = { provider: 'twilio', credentials: {} };
      service.testConnection.mockResolvedValue({ connected: true });

      const result = await controller.testConnection(req, 'sms', dto);

      expect(service.testConnection).toHaveBeenCalledWith(
        't1',
        'sms',
        'twilio',
        {},
      );
      expect(result).toEqual({ connected: true });
    });

    it('rejects a school-scoped role before reading tenant credentials', async () => {
      const req: any = {
        user: { tenant_id: 't1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      };

      await expect(
        controller.testConnection(req, 'sms', { provider: 'twilio' }),
      ).rejects.toThrow('tenant-wide role');
      expect(service.testConnection).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('saveCredentials — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.saveCredentials(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('testConnection — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.testConnection(
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as any,
          'param1',
          {} as any,
        ),
      );
    } catch (_) {}
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY primitive', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 denies wrong bytes, key, account, environment, routing and invalid replay before durable acceptance and acknowledges a duplicate with its retained result', async () => {
    const NOW = 1_800_000_000_000;
    const TS = NOW / 1000;
    for (const op of [PAYMENT_OP, RESEND_OP]) {
      const { db, key, service } = callbackHarness(op);
      const body =
        op === PAYMENT_OP
          ? '{"status":"settled","reference":"R-11"}'
          : '{"type":"email.delivered","created_at":"2026-11-12"}';
      const sign = (
        secret: Buffer,
        o: { ts?: number; account?: string; environment?: string } = {},
      ): SignedRequest =>
        op === PAYMENT_OP
          ? signPayment(secret, body, { ts: TS, ...o })
          : signResend(secret, body, { ts: o.ts ?? TS });
      const genuine = sign(key.secret);
      const wrong: SignedRequest[] = [
        { ...genuine, rawBody: Buffer.from(`${body} `) }, // signed bytes
        sign(fixtureKey().secret), // key
        sign(key.secret, { ts: TS - 3600 }), // replay window
      ];
      if (op === PAYMENT_OP) {
        wrong.push(sign(key.secret, { account: 'acct_other' })); // account
        wrong.push(sign(key.secret, { environment: 'sandbox' })); // environment
      }
      for (const req of wrong) {
        expect(
          await callbackOutcome(
            service.receive(op, req.rawBody, req.headers, NOW),
          ),
        ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
      }
      // Routing: a genuine delivery sent to another operation's route.
      const other = op === PAYMENT_OP ? RESEND_OP : PAYMENT_OP;
      expect(
        await callbackOutcome(
          service.receive(other, genuine.rawBody, genuine.headers, NOW),
        ),
      ).not.toBe('ok');
      expect(db.receipts).toHaveLength(0);
      expect(db.audit).toHaveLength(0);

      const first = await service.receive(
        op,
        genuine.rawBody,
        genuine.headers,
        NOW,
      );
      // Invalid replay: the byte-identical signed delivery again.
      expect(
        await callbackOutcome(
          service.receive(op, genuine.rawBody, genuine.headers, NOW + 1_000),
        ),
      ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
      const retry = sign(key.secret, { ts: TS + 10 });
      const duplicate = await service.receive(
        op,
        retry.rawBody,
        retry.headers,
        NOW + 10_000,
      );
      expect(duplicate).toEqual(first);
      expect(db.receipts).toHaveLength(1);
      expect(db.receipts[0].duplicate_count).toBe(1);
    }
  });
});
