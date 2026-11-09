import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinancePaymentGatewaysController } from './finance-payment-gateways.controller';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';

const tenantWideScope = { tenantWide: true, organizationIds: [] };
const req = {
  user: { sub: 'u-1' },
  organizationScope: tenantWideScope,
} as unknown as RoleScopedRequest;

describe('FinancePaymentGatewaysController', () => {
  let controller: FinancePaymentGatewaysController;
  let svc: jest.Mocked<FinancePaymentGatewaysService>;

  beforeEach(async () => {
    svc = {
      listGateways: jest.fn().mockResolvedValue([]),
      gatewayPage: jest.fn().mockResolvedValue({ data: [] }),
      listTransactions: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinancePaymentGatewaysService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinancePaymentGatewaysController],
      providers: [{ provide: FinancePaymentGatewaysService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinancePaymentGatewaysController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listGateways delegates the validated page query with the caller sub', async () => {
    await controller.listGateways(req, { limit: 20 } as any);
    expect(svc.gatewayPage).toHaveBeenCalledWith('u-1', { limit: 20 });
  });

  it('listTransactions passes parsed filters', async () => {
    await controller.listTransactions(req, {
      status: 'completed',
      invoice_id: '9f39315d-9db8-4d79-9f15-5f3387fd9667',
      limit: 50,
    });
    expect(svc.listTransactions).toHaveBeenCalledWith(
      'u-1',
      {
        status: 'completed',
        invoiceId: '9f39315d-9db8-4d79-9f15-5f3387fd9667',
        limit: 50,
        after: undefined,
      },
      tenantWideScope,
    );
  });

  it('listTransactions preserves absent optional filters', async () => {
    await controller.listTransactions(req);
    expect(svc.listTransactions).toHaveBeenCalledWith(
      'u-1',
      {
        status: undefined,
        invoiceId: undefined,
        limit: undefined,
        after: undefined,
      },
      tenantWideScope,
    );
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.listGateways(
        requestFixture({
          user: {},
          organizationScope: tenantWideScope,
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.listGateways).not.toHaveBeenCalled();
  });

  it('rejects school-scoped access to tenant-global gateway configuration', () => {
    expect(() =>
      controller.listGateways({
        user: { sub: 'u-1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      } as unknown as RoleScopedRequest),
    ).toThrow('tenant-wide finance role');
    expect(svc.listGateways).not.toHaveBeenCalled();
  });
});
