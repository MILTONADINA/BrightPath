import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentRemindersController } from './assignment-reminders.controller';
import { AssignmentRemindersService } from './assignment-reminders.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UnauthorizedException } from '@nestjs/common';

describe('AssignmentRemindersController', () => {
  let controller: AssignmentRemindersController;
  const service = {
    listReminders: jest.fn(),
    createReminders: jest.fn(),
    updateReminder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentRemindersController],
      providers: [{ provide: AssignmentRemindersService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssignmentRemindersController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('lists reminders with the JWT subject', async () => {
    service.listReminders.mockResolvedValue([{ id: 'r1' }]);
    const result = await controller.listReminders('a1', req);
    expect(service.listReminders).toHaveBeenCalledWith('a1', 'u1', []);
    expect(result).toEqual([{ id: 'r1' }]);
  });

  it('creates reminders with the JWT subject and unwraps the body', async () => {
    service.createReminders.mockResolvedValue([{ id: 'r1' }]);
    const body: any = {
      reminders: [{ reminder_type: 'before_due', days_offset: 1 }],
    };
    await controller.createReminders('a1', body, req);
    expect(service.createReminders).toHaveBeenCalledWith(
      'a1',
      body.reminders,
      'u1',
      req.userRoles,
    );
  });

  it('updates a reminder with the JWT subject', async () => {
    service.updateReminder.mockResolvedValue({ id: 'r1', is_enabled: false });
    const body: any = { is_enabled: false };
    await controller.updateReminder('r1', body, req);
    expect(service.updateReminder).toHaveBeenCalledWith(
      'r1',
      body,
      'u1',
      req.userRoles,
    );
  });

  it('rejects with 401 and never calls the service when the JWT user is absent', async () => {
    await expect(async () =>
      controller.listReminders('a1', authenticatedRequestFixture({})),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.listReminders).not.toHaveBeenCalled();
  });
});
