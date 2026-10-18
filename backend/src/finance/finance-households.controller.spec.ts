import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceHouseholdsController } from './finance-households.controller';
import { FinanceHouseholdsService } from './finance-households.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};
const req = {
  user: { sub: 'u-1' },
  organizationScope,
} as unknown as RoleScopedRequest;

describe('FinanceHouseholdsController', () => {
  let controller: FinanceHouseholdsController;
  let svc: jest.Mocked<FinanceHouseholdsService>;

  beforeEach(async () => {
    svc = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<FinanceHouseholdsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceHouseholdsController],
      providers: [{ provide: FinanceHouseholdsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceHouseholdsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates list/create/update with the caller sub', async () => {
    await controller.list(req, {});
    expect(svc.list).toHaveBeenCalledWith('u-1', {}, organizationScope);
    await controller.create(req, { name: 'X' });
    expect(svc.create).toHaveBeenCalledWith(
      'u-1',
      { name: 'X' },
      organizationScope,
    );
    await controller.update(req, 'h-1', { name: 'Y' });
    expect(svc.update).toHaveBeenCalledWith(
      'u-1',
      'h-1',
      { name: 'Y' },
      organizationScope,
    );
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.list(requestFixture({ user: {} }), {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.list).not.toHaveBeenCalled();
  });
});
