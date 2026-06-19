import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationDeliveryExtendedController } from './communication-delivery-extended.controller';
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CommunicationDeliveryExtendedController', () => {
  let controller: CommunicationDeliveryExtendedController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      getBroadcast: jest.fn(),
      listRecipients: jest.fn(),
      retry: jest.fn(),
      updateStatuses: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationDeliveryExtendedController],
      providers: [
        { provide: CommunicationDeliveryExtendedService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationDeliveryExtendedController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('getBroadcast forwards JWT tenant and id', () => {
    service.getBroadcast.mockReturnValue({ id: 'b-1' });
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } } as never;
    expect(controller.getBroadcast('b-1', req)).toEqual({ id: 'b-1' });
    expect(service.getBroadcast).toHaveBeenCalledWith('t-1', 'b-1');
  });

  it('listRecipients forwards an optional channel filter', () => {
    service.listRecipients.mockReturnValue([]);
    const req = { user: { tenant_id: 't-2', sub: 'u-2' } } as never;
    controller.listRecipients('m-2', 'sms', req);
    expect(service.listRecipients).toHaveBeenCalledWith('t-2', 'm-2', 'sms');
  });

  it('listRecipients passes undefined channel when omitted', () => {
    service.listRecipients.mockReturnValue([]);
    const req = { user: { tenant_id: 't-3', sub: 'u-3' } } as never;
    controller.listRecipients('m-3', undefined, req);
    expect(service.listRecipients).toHaveBeenCalledWith(
      't-3',
      'm-3',
      undefined,
    );
  });

  it('retry forwards tenant and notification id', () => {
    service.retry.mockReturnValue({ ok: true });
    const req = { user: { tenant_id: 't-4', sub: 'u-4' } } as never;
    controller.retry('n-4', req);
    expect(service.retry).toHaveBeenCalledWith('t-4', 'n-4');
  });

  it('updateStatuses forwards the dto ids and status payload', () => {
    service.updateStatuses.mockReturnValue({ updated: 2 });
    const req = { user: { tenant_id: 't-5', sub: 'u-5' } } as never;
    const dto = { ids: ['a', 'b'], statusData: { status: 'sent' } } as never;
    controller.updateStatuses(dto, req);
    expect(service.updateStatuses).toHaveBeenCalledWith('t-5', ['a', 'b'], {
      status: 'sent',
    });
  });

  it('throws Forbidden when the JWT carries no tenant', () => {
    const req = { user: { sub: 'u-x' } } as never;
    expect(() => controller.getBroadcast('b-x', req)).toThrow(
      ForbiddenException,
    );
    expect(service.getBroadcast).not.toHaveBeenCalled();
  });
});
