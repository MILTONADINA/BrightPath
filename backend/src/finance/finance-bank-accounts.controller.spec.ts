import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { FinanceBankAccountsController } from './finance-bank-accounts.controller';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';

const req = {
  user: { sub: 'u-1' },
  organizationScope: { tenantWide: true, organizationIds: [] },
} as unknown as RoleScopedRequest;

describe('FinanceBankAccountsController', () => {
  let controller: FinanceBankAccountsController;
  let svc: jest.Mocked<FinanceBankAccountsService>;

  beforeEach(async () => {
    svc = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
      getOne: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<FinanceBankAccountsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceBankAccountsController],
      providers: [{ provide: FinanceBankAccountsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceBankAccountsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates every endpoint with the caller sub + id', async () => {
    await controller.list(req);
    expect(svc.list).toHaveBeenCalledWith('u-1');
    await controller.create(req, { account_name: 'A' } as any);
    expect(svc.create).toHaveBeenCalledWith('u-1', { account_name: 'A' });
    await controller.getOne(req, 'b-1');
    expect(svc.getOne).toHaveBeenCalledWith('u-1', 'b-1');
  });

  it('publishes only implemented account operations', () => {
    const prototype = FinanceBankAccountsController.prototype;
    const routePaths = Object.getOwnPropertyNames(prototype).flatMap((name) => {
      if (name === 'constructor') return [];
      const handler = prototype[name as keyof typeof prototype];
      if (typeof handler !== 'function') return [];
      const path = Reflect.getMetadata(PATH_METADATA, handler);
      return path === undefined ? [] : [path];
    });

    expect(routePaths).toEqual(['/', '/', ':id', ':id']);
    expect(routePaths).not.toContain(':id/sync');
    expect(routePaths).not.toContain(':id/transactions');
  });

  // REGRESSION (F0228): without a PATCH route the portal's "Update Bank Details"
  // re-POSTed and inserted a duplicate primary account.
  it('exposes a PATCH that routes to the tenant-scoped update', async () => {
    await controller.update(req, 'b-1', { account_number: '999' } as any);
    expect(svc.update).toHaveBeenCalledWith('u-1', 'b-1', {
      account_number: '999',
    });
    expect(svc.create).not.toHaveBeenCalled();
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.list(
        requestFixture({
          user: {},
          organizationScope: { tenantWide: true, organizationIds: [] },
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.list).not.toHaveBeenCalled();
  });

  it('rejects every tenant-global bank operation for a school-scoped role row', async () => {
    const schoolRequest = {
      user: { sub: 'u-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    } as unknown as RoleScopedRequest;

    for (const operation of [
      () => controller.list(schoolRequest),
      () => controller.create(schoolRequest, { account_name: 'A' } as any),
      () => controller.getOne(schoolRequest, 'bank-1'),
      () => controller.update(schoolRequest, 'bank-1', {}),
    ]) {
      expect(operation).toThrow(ForbiddenException);
    }
    expect(svc.list).not.toHaveBeenCalled();
    expect(svc.create).not.toHaveBeenCalled();
    expect(svc.update).not.toHaveBeenCalled();
  });
});
