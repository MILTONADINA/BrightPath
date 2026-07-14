import { Test, TestingModule } from '@nestjs/testing';
import { TeacherInboxController } from './teacher-inbox.controller';
import { TeacherInboxService } from './teacher-inbox.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherInboxController', () => {
  let controller: TeacherInboxController;

  const mockService = {
    messages: jest.fn(),
    sentNotifications: jest.fn(),
  };

  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherInboxController],
      providers: [{ provide: TeacherInboxService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TeacherInboxController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('messages forwards sub + limit', () => {
    mockService.messages.mockReturnValue('inbox');
    expect(controller.messages({ limit: 15 }, req)).toBe('inbox');
    expect(mockService.messages).toHaveBeenCalledWith('user-1', 15);
  });

  it('messages forwards undefined limit when omitted', () => {
    controller.messages({}, req);
    expect(mockService.messages).toHaveBeenCalledWith('user-1', undefined);
  });

  it('sentNotifications derives sender from the JWT, ignoring any query', () => {
    mockService.sentNotifications.mockReturnValue('sent');
    expect(controller.sentNotifications(req)).toBe('sent');
    expect(mockService.sentNotifications).toHaveBeenCalledWith('user-1');
  });
});
