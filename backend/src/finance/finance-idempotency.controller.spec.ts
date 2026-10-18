import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceIdempotencyController } from './finance-idempotency.controller';
import { FinanceIdempotencyService } from './finance-idempotency.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

describe('FinanceIdempotencyController', () => {
  let controller: FinanceIdempotencyController;
  let svc: jest.Mocked<FinanceIdempotencyService>;

  beforeEach(async () => {
    svc = {
      check: jest.fn().mockResolvedValue({ executed: false }),
      record: jest.fn().mockResolvedValue({ recorded: true }),
    } as unknown as jest.Mocked<FinanceIdempotencyService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceIdempotencyController],
      providers: [{ provide: FinanceIdempotencyService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceIdempotencyController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates check/record with the caller sub', async () => {
    await controller.check(req, { key: 'k1' });
    expect(svc.check).toHaveBeenCalledWith('u-1', { key: 'k1' });
    await controller.record(req, { key: 'k1', result: { a: 1 } });
    expect(svc.record).toHaveBeenCalledWith('u-1', {
      key: 'k1',
      result: { a: 1 },
    });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await expect(async () =>
      controller.check(requestFixture({ user: {} }), { key: 'k1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.check).not.toHaveBeenCalled();
  });
});
