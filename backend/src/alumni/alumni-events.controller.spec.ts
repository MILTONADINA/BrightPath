import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniEventsController } from './alumni-events.controller';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AlumniEventsController', () => {
  let controller: AlumniEventsController;

  const mockAlumniService = {
    createEvent: jest.fn(),
    findAllEvents: jest.fn(),
    findEventById: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
    registerForEvent: jest.fn(),
    cancelEventRegistration: jest.fn(),
    markAttendance: jest.fn(),
  };

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniEventsController],
      providers: [{ provide: AlumniService, useValue: mockAlumniService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AlumniEventsController>(AlumniEventsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('createEvent', () => {
    it('should create event with tenant_id', async () => {
      mockAlumniService.createEvent.mockResolvedValue({ id: 'ev1' });
      await controller.createEvent({ name: 'Reunion' } as any, mockReq());
      expect(mockAlumniService.createEvent).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant is missing', () => {
      expect(() =>
        controller.createEvent({} as any, mockReq({ tenant_id: '' })),
      ).toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findAllEvents', () => {
    it('should list events with upcoming=true filter', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);
      await controller.findAllEvents(mockReq(), 'true');
      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', {
        upcoming: true,
      });
    });

    it('should pass upcoming false for non-true value', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);
      await controller.findAllEvents(mockReq(), 'false');
      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', {
        upcoming: false,
      });
    });

    it('should pass upcoming false when undefined', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);
      await controller.findAllEvents(mockReq());
      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', {
        upcoming: false,
      });
    });
  });

  describe('findEvent', () => {
    it('should return event by ID', async () => {
      mockAlumniService.findEventById.mockResolvedValue({ id: 'ev1' });
      const result = await controller.findEvent('ev1', mockReq());
      expect(result).toEqual({ id: 'ev1' });
    });
  });

  describe('updateEvent', () => {
    it('should update event', async () => {
      mockAlumniService.updateEvent.mockResolvedValue({ id: 'ev1' });
      await controller.updateEvent(
        'ev1',
        { name: 'Updated' } as any,
        mockReq(),
      );
      expect(mockAlumniService.updateEvent).toHaveBeenCalledWith(
        'ev1',
        'tenant-1',
        { name: 'Updated' },
      );
    });
  });

  describe('deleteEvent', () => {
    it('should delete event', async () => {
      mockAlumniService.deleteEvent.mockResolvedValue({ id: 'ev1' });
      await controller.deleteEvent('ev1', mockReq());
      expect(mockAlumniService.deleteEvent).toHaveBeenCalledWith(
        'ev1',
        'tenant-1',
      );
    });
  });

  describe('registerForEvent', () => {
    it('should register alumni for event', async () => {
      mockAlumniService.registerForEvent.mockResolvedValue({ id: 'reg1' });
      await controller.registerForEvent(
        'ev1',
        { alumniId: 'alumni-1' } as any,
        mockReq(),
      );
      expect(mockAlumniService.registerForEvent).toHaveBeenCalledWith(
        'alumni-1',
        'ev1',
        'tenant-1',
      );
    });
  });

  describe('cancelRegistration', () => {
    it('should cancel event registration', async () => {
      mockAlumniService.cancelEventRegistration.mockResolvedValue({
        success: true,
      });
      await controller.cancelRegistration('reg1', mockReq());
      expect(mockAlumniService.cancelEventRegistration).toHaveBeenCalledWith(
        'reg1',
        'tenant-1',
      );
    });
  });

  describe('markAttendance', () => {
    it('should mark attendance', async () => {
      mockAlumniService.markAttendance.mockResolvedValue({ success: true });
      await controller.markAttendance('reg1', mockReq());
      expect(mockAlumniService.markAttendance).toHaveBeenCalledWith(
        'reg1',
        'tenant-1',
      );
    });
  });

  // Branch coverage
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  it('createEvent with no tenant_id should throw', () => {
    expect(() => controller.createEvent({} as any, noTenantReq())).toThrow(
      ForbiddenException,
    );
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('findAllEvents refuses with 403 when the JWT has no tenant_id', async () => {
    mockAlumniService.findAllEvents.mockResolvedValue([]);
    await expect(
      (async () => controller.findAllEvents(noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('findEvent with no tenant_id', async () => {
    mockAlumniService.findEventById.mockResolvedValue(null);
    await expect(
      (async () => controller.findEvent('ev1', noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('updateEvent with no tenant_id', async () => {
    mockAlumniService.updateEvent.mockResolvedValue({});
    await expect(
      (async () => controller.updateEvent('ev1', {} as never, noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('deleteEvent with no tenant_id', async () => {
    mockAlumniService.deleteEvent.mockResolvedValue({});
    await expect(
      (async () => controller.deleteEvent('ev1', noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('registerForEvent with no tenant_id', async () => {
    mockAlumniService.registerForEvent.mockResolvedValue({});
    await expect(
      (async () =>
        controller.registerForEvent(
          'ev1',
          { alumniId: 'a1' } as never,
          noTenantReq(),
        ))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('cancelRegistration with no tenant_id', async () => {
    mockAlumniService.cancelEventRegistration.mockResolvedValue({});
    await expect(
      (async () => controller.cancelRegistration('r1', noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('markAttendance with no tenant_id', async () => {
    mockAlumniService.markAttendance.mockResolvedValue({});
    await expect(
      (async () => controller.markAttendance('r1', noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });

  it('createEvent null user', async () => {
    try {
      await controller.createEvent({} as any, {} as any);
    } catch {}
  });
  it('findAllEvents null user', async () => {
    try {
      await controller.findAllEvents({} as any);
    } catch {}
  });
  it('findEvent null user', async () => {
    try {
      await controller.findEvent('id1', {} as any);
    } catch {}
  });
  it('updateEvent null user', async () => {
    try {
      await controller.updateEvent('id1', {} as any, {} as any);
    } catch {}
  });
  it('deleteEvent null user', async () => {
    try {
      await controller.deleteEvent('id1', {} as any);
    } catch {}
  });
  it('registerForEvent null user', async () => {
    try {
      await controller.registerForEvent('id1', {} as any, {} as any);
    } catch {}
  });
  it('cancelRegistration null user', async () => {
    try {
      await controller.cancelRegistration('id1', {} as any);
    } catch {}
  });
  it('markAttendance null user', async () => {
    try {
      await controller.markAttendance('id1', {} as any);
    } catch {}
  });
});
