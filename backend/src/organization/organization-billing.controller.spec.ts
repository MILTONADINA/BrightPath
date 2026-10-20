import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { OrganizationBillingController } from './organization-billing.controller';
import { OrganizationPlanWriteService } from './organization-plan-write.service';
import { OrganizationTransferWriteService } from './organization-transfer-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationPlanCheckoutService } from './organization-plan-checkout.service';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';
import { SKIP_SUBSCRIPTION_KEY } from '../common/decorators/skip-subscription.decorator';

describe('OrganizationBillingController', () => {
  let controller: OrganizationBillingController;
  const planWrite = { changePlan: jest.fn(), cancelPlan: jest.fn() };
  const planCheckout = { requestUpgrade: jest.fn() };
  const transferWrite = {
    cancelTransferRequest: jest.fn(),
    decideTransferRequest: jest.fn(),
  };
  const user = (tenant_id?: string, sub: string | undefined = 'rev-1') => ({
    sub,
    tenant_id,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationBillingController],
      providers: [
        { provide: OrganizationPlanWriteService, useValue: planWrite },
        { provide: OrganizationPlanCheckoutService, useValue: planCheckout },
        { provide: OrganizationTransferWriteService, useValue: transferWrite },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OrganizationTenantRootGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(OrganizationBillingController);
  });

  it('upgrades the plan with billing cycle', async () => {
    await controller.upgradePlan(user('t1'), {
      planId: 'p1',
      billingCycle: 'yearly',
    });
    expect(planCheckout.requestUpgrade).toHaveBeenCalledWith(
      't1',
      'p1',
      'yearly',
    );
  });

  it('keeps the verified checkout entry point reachable during recovery', () => {
    expect(
      Reflect.getMetadata(
        SKIP_SUBSCRIPTION_KEY,
        OrganizationBillingController.prototype.upgradePlan,
      ),
    ).toBe(true);
  });

  it('downgrades the plan', async () => {
    await controller.downgradePlan(user('t1'), { planId: 'p2' });
    expect(planWrite.changePlan).toHaveBeenCalledWith('t1', 'p2', undefined);
  });

  it('cancels the plan with reviewer id and reason', async () => {
    await controller.cancelPlan(user('t1'), { reason: 'too pricey' });
    expect(planWrite.cancelPlan).toHaveBeenCalledWith(
      't1',
      'rev-1',
      'too pricey',
    );
  });

  it('cancels a transfer request scoped to tenant', async () => {
    await controller.cancelTransfer(user('t1'), 'req-1');
    expect(transferWrite.cancelTransferRequest).toHaveBeenCalledWith(
      'req-1',
      't1',
      'rev-1',
    );
  });

  it('decides a transfer request', async () => {
    await controller.decideTransfer(user('t1'), 'req-2', { approved: true });
    expect(transferWrite.decideTransferRequest).toHaveBeenCalledWith(
      'req-2',
      't1',
      'rev-1',
      true,
    );
  });

  it('rejects every route when tenant context is missing', () => {
    const u = user(undefined);
    expect(() => controller.upgradePlan(u, { planId: 'p' })).toThrow(
      ForbiddenException,
    );
    expect(() => controller.downgradePlan(u, { planId: 'p' })).toThrow(
      ForbiddenException,
    );
    expect(() => controller.cancelPlan(u, {})).toThrow(ForbiddenException);
    expect(() => controller.cancelTransfer(u, 'r')).toThrow(ForbiddenException);
    expect(() =>
      controller.decideTransfer(u, 'r', { approved: false }),
    ).toThrow(ForbiddenException);
    // none of the write services should have been reached on the reject path
    expect(planCheckout.requestUpgrade).not.toHaveBeenCalled();
    expect(planWrite.changePlan).not.toHaveBeenCalled();
    expect(planWrite.cancelPlan).not.toHaveBeenCalled();
    expect(transferWrite.cancelTransferRequest).not.toHaveBeenCalled();
    expect(transferWrite.decideTransferRequest).not.toHaveBeenCalled();
  });

  it('rejects every route when tenant context is an empty string (falsy branch)', () => {
    const u = user('');
    expect(() => controller.upgradePlan(u, { planId: 'p' })).toThrow(
      ForbiddenException,
    );
    expect(() => controller.downgradePlan(u, { planId: 'p' })).toThrow(
      ForbiddenException,
    );
    expect(() => controller.cancelPlan(u, {})).toThrow(ForbiddenException);
    expect(() => controller.cancelTransfer(u, 'r')).toThrow(ForbiddenException);
    expect(() => controller.decideTransfer(u, 'r', { approved: true })).toThrow(
      ForbiddenException,
    );
  });

  it('passes the JWT tenant (never the body) into every write service on the happy path', async () => {
    const u = user('jwt-tenant');
    await controller.upgradePlan(u, { planId: 'pu', billingCycle: 'monthly' });
    await controller.downgradePlan(u, { planId: 'pd' });
    await controller.cancelPlan(u, { reason: 'r' });
    await controller.cancelTransfer(u, 'tr-1');
    await controller.decideTransfer(u, 'tr-2', { approved: false });

    expect(planCheckout.requestUpgrade).toHaveBeenCalledWith(
      'jwt-tenant',
      'pu',
      'monthly',
    );
    expect(planWrite.changePlan).toHaveBeenCalledWith(
      'jwt-tenant',
      'pd',
      undefined,
    );
    expect(planWrite.cancelPlan).toHaveBeenCalledWith(
      'jwt-tenant',
      'rev-1',
      'r',
    );
    expect(transferWrite.cancelTransferRequest).toHaveBeenCalledWith(
      'tr-1',
      'jwt-tenant',
      'rev-1',
    );
    expect(transferWrite.decideTransferRequest).toHaveBeenCalledWith(
      'tr-2',
      'jwt-tenant',
      'rev-1',
      false,
    );
  });

  it('rejects the actor-recording routes with 401 when sub is missing', () => {
    const u = user('t1', '');
    expect(() => controller.cancelPlan(u, {})).toThrow(UnauthorizedException);
    expect(() => controller.cancelTransfer(u, 'r')).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.decideTransfer(u, 'r', { approved: true })).toThrow(
      UnauthorizedException,
    );
    expect(planWrite.cancelPlan).not.toHaveBeenCalled();
    expect(transferWrite.cancelTransferRequest).not.toHaveBeenCalled();
    expect(transferWrite.decideTransferRequest).not.toHaveBeenCalled();
  });
});
