import { Test, TestingModule } from '@nestjs/testing';
import { MiscEventsController } from './misc-events.controller';
import { MiscEventsService } from './misc-events.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscEventsController', () => {
  let controller: MiscEventsController;
  const service = {
    updateAttendee: jest.fn(),
    createReminder: jest.fn(),
    deleteReminder: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscEventsController],
      providers: [{ provide: MiscEventsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscEventsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('updateAttendee delegates with the attendee id and dto', () => {
    service.updateAttendee.mockReturnValue({ id: 'a1' });
    const dto: any = { status: 'attended' };
    expect(controller.updateAttendee('a1', dto, user)).toEqual({ id: 'a1' });
    expect(service.updateAttendee).toHaveBeenCalledWith('u1', 'a1', dto);
  });

  it('createReminder delegates with the event id and dto', () => {
    service.createReminder.mockReturnValue({ id: 'rem1' });
    const dto: any = { remind_at: '2026-01-01' };
    expect(controller.createReminder('e1', dto, user)).toEqual({ id: 'rem1' });
    expect(service.createReminder).toHaveBeenCalledWith('u1', 'e1', dto);
  });

  it('deleteReminder delegates with the reminder id', () => {
    service.deleteReminder.mockReturnValue({ success: true });
    expect(controller.deleteReminder('rem1', user)).toEqual({ success: true });
    expect(service.deleteReminder).toHaveBeenCalledWith('u1', 'rem1');
  });
});
