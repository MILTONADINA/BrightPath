import { Test, TestingModule } from '@nestjs/testing';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { NotificationService } from './notification.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('NotificationPreferencesController', () => {
  let controller: NotificationPreferencesController;
  let service: typeof mockService;

  const mockService = {
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
  };

  const user = { sub: 'u1', tenant_id: 't1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [NotificationPreferencesController],
      providers: [{ provide: NotificationService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<NotificationPreferencesController>(
      NotificationPreferencesController,
    );
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getMyPreferences', () => {
    it('should return the current user preferences', async () => {
      service.getPreferences.mockResolvedValue({ email: true });
      expect(await controller.getMyPreferences(user)).toEqual({ email: true });
      expect(service.getPreferences).toHaveBeenCalledWith('u1', 't1');
    });

    it('should pass undefined tenant through', async () => {
      service.getPreferences.mockResolvedValue({});
      await controller.getMyPreferences({ sub: 'u2' } as any);
      expect(service.getPreferences).toHaveBeenCalledWith('u2', undefined);
    });
  });

  describe('updateMyPreferences', () => {
    it('should update preferences and return the result', async () => {
      service.updatePreferences.mockResolvedValue({ updated: true });
      const dto = { email: false } as any;
      expect(await controller.updateMyPreferences(user, dto)).toEqual({
        updated: true,
      });
      expect(service.updatePreferences).toHaveBeenCalledWith('u1', dto, 't1');
    });
  });
});
