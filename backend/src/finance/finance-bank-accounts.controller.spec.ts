import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceBankAccountsController } from './finance-bank-accounts.controller';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceBankAccountsController', () => {
  let controller: FinanceBankAccountsController;
  let svc: jest.Mocked<FinanceBankAccountsService>;

  beforeEach(async () => {
    svc = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
      getOne: jest.fn().mockResolvedValue({}),
      sync: jest.fn().mockResolvedValue({ success: true }),
      transactions: jest.fn().mockResolvedValue([]),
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
    await controller.sync(req, 'b-1');
    expect(svc.sync).toHaveBeenCalledWith('u-1', 'b-1');
    await controller.transactions(req, 'b-1');
    expect(svc.transactions).toHaveBeenCalledWith('u-1', 'b-1');
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.list({ user: {} } as unknown as Request);
    expect(svc.list).toHaveBeenCalledWith('');
  });
});
