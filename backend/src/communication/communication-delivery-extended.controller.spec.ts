import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationDeliveryExtendedController } from './communication-delivery-extended.controller';
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CommunicationDeliveryChannel } from './dto/communication-list-query.dto';

describe('CommunicationDeliveryExtendedController', () => {
  let controller: CommunicationDeliveryExtendedController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      getBroadcast: jest.fn(),
      listRecipients: jest.fn(),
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

  const req = (tenant: string, user: string) =>
    ({
      user: { tenant_id: tenant, sub: user },
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    }) as never;

  const actor = (user: string) => ({
    userId: user,
    organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('getBroadcast forwards JWT tenant and id', () => {
    service.getBroadcast.mockReturnValue({ id: 'b-1' });
    expect(controller.getBroadcast('b-1', req('t-1', 'u-1'))).toEqual({
      id: 'b-1',
    });
    expect(service.getBroadcast).toHaveBeenCalledWith(
      't-1',
      'b-1',
      actor('u-1'),
    );
  });

  it('listRecipients forwards an optional channel filter', () => {
    service.listRecipients.mockReturnValue([]);
    controller.listRecipients(
      'm-2',
      { channel: CommunicationDeliveryChannel.SMS },
      req('t-2', 'u-2'),
    );
    expect(service.listRecipients).toHaveBeenCalledWith(
      't-2',
      'm-2',
      actor('u-2'),
      'sms',
    );
  });

  it('listRecipients passes undefined channel when omitted', () => {
    service.listRecipients.mockReturnValue([]);
    controller.listRecipients('m-3', {}, req('t-3', 'u-3'));
    expect(service.listRecipients).toHaveBeenCalledWith(
      't-3',
      'm-3',
      actor('u-3'),
      undefined,
    );
  });

  it('throws Forbidden when the JWT carries no tenant', () => {
    const req = { user: { sub: 'u-x' } } as never;
    expect(() => controller.getBroadcast('b-x', req)).toThrow(
      ForbiddenException,
    );
    expect(service.getBroadcast).not.toHaveBeenCalled();
  });
});
