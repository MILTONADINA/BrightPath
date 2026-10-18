import { requestFixture } from '../../test/request-fixture';
import { ListBankTransfersQueryDto } from './dto/bank-transfer.dto';
import { VerifyBankTransferDto } from './dto/bank-transfer.dto';
import { CreatePaymentEventDto } from './dto/bank-transfer.dto';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { BillingBankTransfersController } from './billing-bank-transfers.controller';
import { BillingBankTransfersService } from './billing-bank-transfers.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('BillingBankTransfersController', () => {
  let controller: BillingBankTransfersController;
  const svc = {
    list: jest.fn(),
    review: jest.fn(),
    logPaymentEvent: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingBankTransfersController],
      providers: [{ provide: BillingBankTransfersService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingBankTransfersController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('list delegates with the caller sub and status filter', () => {
    svc.list.mockReturnValue([{ id: 'r1' }]);
    const query = { status: 'pending', limit: 25 };
    expect(controller.list(req, query)).toEqual([{ id: 'r1' }]);
    expect(svc.list).toHaveBeenCalledWith('u1', query, 't1', undefined);
  });

  it('list passes undefined status when omitted', () => {
    svc.list.mockReturnValue([]);
    const query = {} as any;
    controller.list(req, query);
    expect(svc.list).toHaveBeenCalledWith('u1', query, 't1', undefined);
  });

  it('list rejects with 403 and never calls the service when the tenant is missing', () => {
    expect(() =>
      controller.list(
        requestFixture({ user: { sub: 'u1' } }),
        new ListBankTransfersQueryDto(),
      ),
    ).toThrow(ForbiddenException);
    expect(svc.list).not.toHaveBeenCalled();
  });

  it('review delegates a valid verify action', () => {
    svc.review.mockReturnValue({ id: 'r1', status: 'verified' });
    const dto: any = { note: 'ok' };
    expect(controller.review(req, 'r1', 'verify', dto)).toEqual({
      id: 'r1',
      status: 'verified',
    });
    expect(svc.review).toHaveBeenCalledWith(
      'u1',
      'r1',
      'verify',
      dto,
      't1',
      undefined,
    );
  });

  it('review delegates a valid reject action', () => {
    svc.review.mockReturnValue({ id: 'r1', status: 'rejected' });
    controller.review(req, 'r1', 'reject', {} as any);
    expect(svc.review).toHaveBeenCalledWith(
      'u1',
      'r1',
      'reject',
      {},
      't1',
      undefined,
    );
  });

  it('review rejects with 403 and never calls the service when the tenant is missing', () => {
    expect(() =>
      controller.review(
        requestFixture({ user: { sub: 'u1' } }),
        'r1',
        'verify',
        new VerifyBankTransferDto(),
      ),
    ).toThrow(ForbiddenException);
    expect(svc.review).not.toHaveBeenCalled();
  });

  it('review rejects an invalid action', () => {
    expect(() => controller.review(req, 'r1', 'maybe', {} as any)).toThrow(
      BadRequestException,
    );
    expect(svc.review).not.toHaveBeenCalled();
  });

  it('logPaymentEvent delegates with the caller sub', () => {
    svc.logPaymentEvent.mockReturnValue({ id: 'e1' });
    const dto: any = { event_type: 'charge' };
    expect(controller.logPaymentEvent(req, dto)).toEqual({ id: 'e1' });
    expect(svc.logPaymentEvent).toHaveBeenCalledWith('u1', dto, 't1');
  });

  it('falls back to an empty subject when the JWT user is absent', async () => {
    svc.logPaymentEvent.mockReturnValue({});
    await expect(async () =>
      controller.logPaymentEvent(
        requestFixture({}),
        new CreatePaymentEventDto(),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.logPaymentEvent).not.toHaveBeenCalled();
  });
});
