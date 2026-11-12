import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { IntegrationsManagementController } from './integrations-management.controller';
import { IntegrationsManagementService } from './integrations-management.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { budgetCounterStore } from '../common/abuse-budget/abuse-budget.spec-helper';
import { ProductionSignalService } from '../audit/production-signal.service';
import { ProviderCallbackController } from './provider-callback.controller';
import {
  callbackHarness,
  callbackOutcome,
  PAYMENT_OP,
  RESEND_OP,
  signPayment,
  signResend,
} from './provider-callback.spec-helper';

describe('IntegrationsManagementController', () => {
  let controller: IntegrationsManagementController;
  let prisma: any;

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsManagementController],
      providers: [
        IntegrationsManagementService,
        {
          provide: PrismaService,
          useValue: {
            integration_settings: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
              create: jest.fn(),
            },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(IntegrationsManagementController);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('lists tenant integrations scoped by tenant', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([{ id: 'i1' }]);
      const result = await controller.list(req);
      expect(prisma.integration_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
      expect(result).toEqual([{ id: 'i1' }]);
    });

    it('refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findMany.mockResolvedValue([]);
      await expect(async () =>
        controller.list(authenticatedRequestFixture({})),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getByProvider', () => {
    it('returns the provider row for the tenant', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        provider: 'microsoft_teams',
      });
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(prisma.integration_settings.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', provider: 'microsoft_teams' },
        }),
      );
      expect(result).toEqual({ id: 'i1', provider: 'microsoft_teams' });
    });

    it('returns null when not connected', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      const result = await controller.getByProvider('microsoft_teams', req);
      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('updates a tenant-owned integration', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
      });
      prisma.integration_settings.update.mockResolvedValue({
        id: 'i1',
        is_active: false,
      });
      const result = await controller.update('i1', { is_active: false }, req);
      expect(prisma.integration_settings.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'i1' },
          data: expect.objectContaining({ is_active: false }),
        }),
      );
      expect(result).toEqual({ id: 'i1', is_active: false });
    });

    it('throws 404 when integration not in caller tenant', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(
        controller.update('i1', { is_active: true }, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.integration_settings.update).not.toHaveBeenCalled();
    });

    it('omits is_active from update data when undefined', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({
        id: 'i1',
        tenant_id: 't1',
      });
      prisma.integration_settings.update.mockResolvedValue({ id: 'i1' });
      await controller.update('i1', {}, req);
      const callArg = prisma.integration_settings.update.mock.calls[0][0];
      expect(callArg.data).not.toHaveProperty('is_active');
    });
  });

  describe('syncGoogleClassroom', () => {
    it('updates an existing classroom integration row', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({ id: 'i1' });
      prisma.integration_settings.update.mockResolvedValue({});
      const result = await controller.syncGoogleClassroom(
        { courses: [{}, {}] },
        req,
      );
      expect(prisma.integration_settings.update).toHaveBeenCalled();
      expect(prisma.integration_settings.create).not.toHaveBeenCalled();
      expect(result.synced).toBe(2);
    });

    it('creates the classroom integration row on first sync', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      prisma.integration_settings.create.mockResolvedValue({});
      const result = await controller.syncGoogleClassroom({ courses: [] }, req);
      expect(prisma.integration_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 't1',
            provider: 'google_classroom',
            integration_type: 'lms',
            is_active: true,
          }),
        }),
      );
      expect(result.synced).toBe(0);
    });

    it('defaults the synced count to 0 when courses is absent (?. ?? branch)', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue({ id: 'i1' });
      prisma.integration_settings.update.mockResolvedValue({});
      const result = await controller.syncGoogleClassroom({} as any, req);
      expect(result.synced).toBe(0);
    });
  });

  // =========================================================================
  // Branch coverage — req.user absent on every handler (refused with 403)
  // =========================================================================
  describe('tenant refusal when req.user is undefined', () => {
    it('getByProvider refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(async () =>
        controller.getByProvider(
          'microsoft_teams',
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });

    it('update refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      await expect(async () =>
        controller.update(
          'i1',
          { is_active: true },
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });

    it('syncGoogleClassroom refuses with 403 when the tenant is absent', async () => {
      prisma.integration_settings.findFirst.mockResolvedValue(null);
      prisma.integration_settings.create.mockResolvedValue({});
      await expect(async () =>
        controller.syncGoogleClassroom(
          { courses: [{}] },
          authenticatedRequestFixture({}),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.integration_settings.findFirst).not.toHaveBeenCalled();
    });
  });
});

describe('BPB-API-PROVIDER-OBSERVABILITY journey', () => {
  it('BP-BLUEPRINT-0411-PROVIDER-CALLBACK-AC-001 a crash before the durable receipt gives no success acknowledgement and a retry after it observes the same event', async () => {
    for (const op of [PAYMENT_OP, RESEND_OP]) {
      const { db, key, service } = callbackHarness(op);
      const budgets = new AbuseBudgetService(
        budgetCounterStore().prisma as never,
        new ProductionSignalService(),
      );
      const intake = new ProviderCallbackController(service, budgets);
      const body =
        op === PAYMENT_OP
          ? '{"status":"settled","reference":"R-21"}'
          : '{"type":"email.bounced","created_at":"2026-11-12"}';
      const nowSec = () => Math.floor(Date.now() / 1000);
      const deliver = (ts: number) =>
        op === PAYMENT_OP
          ? signPayment(key.secret, body, { ts })
          : signResend(key.secret, body, { ts });
      const send = (signed: ReturnType<typeof deliver>) => {
        const statuses: number[] = [];
        const res = {
          status: (code: number) => {
            statuses.push(code);
            return res;
          },
        };
        const call = intake.receive(
          { providerOperation: op },
          {
            ip: '198.51.100.60',
            body: signed.rawBody,
            headers: signed.headers,
          } as never,
          res as never,
        );
        return { call, statuses };
      };

      // Crash before the durable receipt commits: no success acknowledgement.
      db.failNextTransaction = true;
      const crashed = send(deliver(nowSec()));
      expect(await callbackOutcome(crashed.call)).toBe(
        ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE,
      );
      expect(crashed.statuses).not.toContain(200);
      expect(db.receipts).toHaveLength(0);

      // The provider retries: the receipt commits, then the ack is sent.
      const firstTry = send(deliver(nowSec()));
      const first = await firstTry.call;
      expect(firstTry.statuses).toEqual([200]);
      expect(db.receipts).toHaveLength(1);

      // A retry after the durable receipt observes the same event and outcome.
      const again = send(deliver(nowSec() + 1));
      expect(await again.call).toEqual(first);
      expect(db.receipts).toHaveLength(1);
      expect(db.receipts[0].duplicate_count).toBe(1);
    }
  });
});
