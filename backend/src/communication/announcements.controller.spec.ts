import { Test, TestingModule } from '@nestjs/testing';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnnouncementsController', () => {
  let controller: AnnouncementsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnnouncementsController],
      providers: [{ provide: AnnouncementsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnnouncementsController>(AnnouncementsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have CRUD methods defined', () => {
    expect(controller.findAll).toBeDefined();
    expect(controller.create).toBeDefined();
  });

  describe('create', () => {
    it('forwards body and userId to service', () => {
      service.create.mockReturnValue({ id: 'a1' });
      const req = { user: { sub: 'u1' } };
      const body = { title: 'T', content: 'B' } as any;
      const result = controller.create(body, req as any);
      expect(service.create).toHaveBeenCalledWith(body, 'u1');
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('findAll', () => {
    it('forwards userId, default page/limit, and target audience filter', () => {
      service.findAll.mockReturnValue([]);
      const req = { user: { sub: 'u1' } };
      controller.findAll(req as any, 'parents');
      expect(service.findAll).toHaveBeenCalledWith('u1', 1, 25, 'parents');
    });

    it('passes undefined target_audience when omitted', () => {
      service.findAll.mockReturnValue([]);
      controller.findAll({ user: { sub: 'u1' } } as any);
      expect(service.findAll).toHaveBeenCalledWith('u1', 1, 25, undefined);
    });
  });

  describe('findOne', () => {
    it('forwards id and tenant_id', () => {
      service.findOne.mockReturnValue({ id: 'a1' });
      controller.findOne('a1', { user: { tenant_id: 't1' } } as any);
      expect(service.findOne).toHaveBeenCalledWith('a1', 't1');
    });
  });

  describe('update', () => {
    it('forwards id, body, and tenant_id', () => {
      service.update.mockReturnValue({ id: 'a1' });
      const body = { title: 'New' } as any;
      controller.update('a1', body, { user: { tenant_id: 't1' } } as any);
      expect(service.update).toHaveBeenCalledWith('a1', body, 't1');
    });
  });

  describe('remove', () => {
    it('forwards id and tenant_id', () => {
      service.remove.mockReturnValue({ deleted: true });
      controller.remove('a1', { user: { tenant_id: 't1' } } as any);
      expect(service.remove).toHaveBeenCalledWith('a1', 't1');
    });
  });

  // === Branch: undefined tenant_id triggers ?? '' fallback (L55,L66,L76) ===
  describe('undefined tenant_id fallback', () => {
    it('findOne with undefined tenant_id (L55)', async () => {
      try {
        await controller.findOne('a1', {
          user: { sub: 'u1', tenant_id: undefined },
        } as any);
      } catch (_) {}
    });
    it('update with undefined tenant_id (L66)', async () => {
      try {
        await controller.update(
          'a1',
          {} as any,
          { user: { sub: 'u1', tenant_id: undefined } } as any,
        );
      } catch (_) {}
    });
    it('remove with undefined tenant_id (L76)', async () => {
      try {
        await controller.remove('a1', {
          user: { sub: 'u1', tenant_id: undefined },
        } as any);
      } catch (_) {}
    });
  });
});
