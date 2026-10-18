import { Test, TestingModule } from '@nestjs/testing';
import { MiscCalendarAttendeesController } from './misc-calendar-attendees.controller';
import { MiscEventsService } from './misc-events.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscCalendarAttendeesController', () => {
  let controller: MiscCalendarAttendeesController;
  const service = { listAttendees: jest.fn(), addAttendees: jest.fn() };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscCalendarAttendeesController],
      providers: [{ provide: MiscEventsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscCalendarAttendeesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listAttendees delegates with the event id', () => {
    service.listAttendees.mockReturnValue([]);
    const query = { page: 2, limit: 50 };
    expect(controller.listAttendees('e1', user, query)).toEqual([]);
    expect(service.listAttendees).toHaveBeenCalledWith('u1', 'e1', query);
  });

  it('addAttendees delegates with the event id and dto', () => {
    service.addAttendees.mockReturnValue({ added: 2 });
    const dto: any = { userIds: ['a', 'b'] };
    expect(controller.addAttendees('e1', dto, user)).toEqual({ added: 2 });
    expect(service.addAttendees).toHaveBeenCalledWith('u1', 'e1', dto);
  });
});
