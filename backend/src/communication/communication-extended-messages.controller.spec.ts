import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationExtendedMessagesController } from './communication-extended-messages.controller';
import { CommunicationExtendedMessagesService } from './communication-extended-messages.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CommunicationExtendedMessagesController', () => {
  let controller: CommunicationExtendedMessagesController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      broadcast: jest.fn(),
      parentToSchool: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationExtendedMessagesController],
      providers: [
        { provide: CommunicationExtendedMessagesService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationExtendedMessagesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('broadcast forwards tenant, sender and dto', () => {
    service.broadcast.mockReturnValue({ dispatched: 5 });
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } } as never;
    const dto = { audience: 'all', body: 'hi' } as never;
    expect(controller.broadcast(dto, req)).toEqual({ dispatched: 5 });
    expect(service.broadcast).toHaveBeenCalledWith('t-1', 'u-1', dto);
  });

  it('broadcast falls back to empty sender id when sub absent', () => {
    service.broadcast.mockReturnValue({});
    const req = { user: { tenant_id: 't-2' } } as never;
    const dto = { audience: 'staff', body: 'x' } as never;
    controller.broadcast(dto, req);
    expect(service.broadcast).toHaveBeenCalledWith('t-2', '', dto);
  });

  it('parentToSchool forwards tenant, parent and dto', () => {
    service.parentToSchool.mockReturnValue({ delivered: true });
    const req = { user: { tenant_id: 't-3', sub: 'p-3' } } as never;
    const dto = { childId: 'c-3', body: 'about my child' } as never;
    controller.parentToSchool(dto, req);
    expect(service.parentToSchool).toHaveBeenCalledWith('t-3', 'p-3', dto);
  });

  it('throws Forbidden when no tenant context on broadcast', () => {
    const req = { user: { sub: 'u-x' } } as never;
    expect(() => controller.broadcast({} as never, req)).toThrow(
      ForbiddenException,
    );
    expect(service.broadcast).not.toHaveBeenCalled();
  });
});
