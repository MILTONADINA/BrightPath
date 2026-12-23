import type { INestApplication, Provider, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { FileScanResultController } from '../files/lifecycle/file-scan-result.controller';
import { FileScanResultService } from '../files/lifecycle/file-scan-result.service';
import { MobileMoneySettlementController } from '../finance/mobile-money-settlement.controller';
import { MobileMoneySettlementService } from '../finance/mobile-money-settlement.service';
import { StripeSettlementController } from '../finance/stripe-settlement.controller';
import { StripeSettlementService } from '../finance/stripe-settlement.service';
import * as catalogue from '../finance-collection/contracts/finance-collection-operation.catalogue';
import { ProviderAdapterRegistry } from '../finance-collection/provider/provider-adapter.registry';
import {
  PROVIDER_ADMISSION_REGISTER,
  ProviderAdmissionService,
} from '../finance-collection/provider/provider-admission.service';
import { PaymentProviderCallbackController } from '../finance-collection/provider/provider-callback.controller';
import { ProviderCallbackService } from '../finance-collection/provider/provider-callback.service';
import { SandboxProviderAdapter } from '../finance-collection/provider/provider-sandbox.adapter';
import {
  admission,
  OPERATION,
  SIGNING_KEY,
  signedCallback,
  successEvent,
} from '../finance-collection/provider/provider.spec-harness';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { recordingBoundary } from './public-surface-recording.G25.spec-helper';

/**
 * Preflight G2.5: the refusing configuration of the two machine guard paths
 * that part 4c only exercised in their passing configuration
 * (docs/evidence/preflight-g2-5-part4c-20261130.md, "Not done"). Real
 * controllers, guards and services over the recording Prisma port: a refusal
 * means no tenant row was read or written.
 */

jest.mock(
  '../finance-collection/contracts/finance-collection-operation.catalogue',
  () => {
    const actual = jest.requireActual<typeof catalogue>(
      '../finance-collection/contracts/finance-collection-operation.catalogue',
    );
    return {
      ...actual,
      findFinanceOperationContract: jest.fn(
        actual.findFinanceOperationContract,
      ),
    };
  },
);

async function boot(
  controllers: Type<unknown>[],
  providers: Provider[],
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers,
    providers,
  }).compile();
  const app = module.createNestApplication({ rawBody: true });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

const SERVICE_ROLE_ROUTES = [
  '/api/v1/internal/files/0a0a0a0a-0000-4000-8000-00000000f001/scan-result',
  '/api/v1/internal/mobile-money/settle',
  '/api/v1/internal/stripe/reserve-subscription',
  '/api/v1/internal/stripe/reconcile-subscription',
  '/api/v1/internal/stripe/apply-financial-effect',
] as const;

describe('G2.5 machine guard paths in their refusing configuration', () => {
  it('G2.5 BP-PAYMENT-SETTLE-001 with no service-role key configured, every service-role machine route refuses every bearer, "Bearer undefined" included, before any read or write', async () => {
    const saved = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const db = await recordingBoundary();
    const app = await boot(
      [
        FileScanResultController,
        MobileMoneySettlementController,
        StripeSettlementController,
      ],
      [
        FileScanResultService,
        MobileMoneySettlementService,
        StripeSettlementService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: SubscriptionCacheService, useValue: {} },
      ],
    );
    try {
      const bearers: Array<Record<string, string>> = [
        {},
        { authorization: 'Bearer undefined' },
        { authorization: 'Bearer null' },
        { authorization: 'Bearer g25-former-machine-value' },
      ];
      for (const route of SERVICE_ROLE_ROUTES) {
        for (const headers of bearers) {
          const reply = await request(app.getHttpServer())
            .post(route)
            .set(headers)
            .send({});
          expect({ route, headers, status: reply.status }).toEqual({
            route,
            headers,
            status: 401,
          });
        }
      }
      expect(db.calls).toEqual([]);
    } finally {
      if (saved !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = saved;
      await app.close();
      await db.close();
    }
  }, 60000);

  it('G2.5 BP-PAYMENT-CALLBACK-001 a correctly signed callback is refused before any read or write when its operation contract is not declared', async () => {
    jest
      .mocked(catalogue.findFinanceOperationContract)
      .mockReturnValueOnce(undefined);
    const db = await recordingBoundary();
    const adapter = new SandboxProviderAdapter('sandbox', SIGNING_KEY, () =>
      Promise.reject(new Error('no initiation in the callback proof')),
    );
    const app = await boot(
      [PaymentProviderCallbackController],
      [
        ProviderCallbackService,
        ProviderAdmissionService,
        {
          provide: ProviderAdapterRegistry,
          useValue: new ProviderAdapterRegistry([adapter]),
        },
        { provide: PROVIDER_ADMISSION_REGISTER, useValue: [admission()] },
        { provide: 'FINANCE_COLLECTION_ROW_ACTIVATABLE', useValue: () => true },
        { provide: PrismaService, useValue: db.prisma },
      ],
    );
    try {
      const signed = signedCallback(successEvent('g25-guard-path-0001'));
      const reply = await request(app.getHttpServer())
        .post(`/api/v1/payments/providers/${OPERATION}/callbacks`)
        .set({ ...signed.headers, 'Content-Type': 'application/json' })
        .send(signed.raw.toString('utf8'));
      expect(reply.status).toBe(404);
      expect(catalogue.findFinanceOperationContract).toHaveBeenCalledWith(
        'POST',
        expect.stringContaining('callbacks'),
      );
      expect(db.calls).toEqual([]);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);
});
