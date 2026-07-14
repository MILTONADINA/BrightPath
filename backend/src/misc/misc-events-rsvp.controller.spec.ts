import { Test, TestingModule } from '@nestjs/testing';
import { MiscEventsRsvpController } from './misc-events-rsvp.controller';
import { MiscEventsRsvpService } from './misc-events-rsvp.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('MiscEventsRsvpController', () => {
  let controller: MiscEventsRsvpController;
  const service = { rsvp: jest.fn() };
  const req = { user: { sub: 'u1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscEventsRsvpController],
      providers: [{ provide: MiscEventsRsvpService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscEventsRsvpController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates rsvp with the caller sub, event id and dto', () => {
    service.rsvp.mockReturnValue({ id: 'a1', rsvp_status: 'going' });
    const dto = { status: 'going' } as const;
    expect(controller.rsvp('e1', dto, req)).toEqual({
      id: 'a1',
      rsvp_status: 'going',
    });
    expect(service.rsvp).toHaveBeenCalledWith('u1', 'e1', dto);
  });
});
