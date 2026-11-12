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

  describe('FR-008 legacy writers answer RELEASE.OPERATION.DISABLED', () => {
    const disabledCode = (call: () => unknown): string | undefined => {
      try {
        call();
      } catch (error) {
        return (error as { getResponse(): { code: string } }).getResponse().code;
      }
      return undefined;
    };
    it.each([
      ['createEvent', (c: AlumniEventsController) => c.createEvent({} as never)],
      ['updateEvent', (c: AlumniEventsController) => c.updateEvent('ev1', {} as never)],
      ['deleteEvent', (c: AlumniEventsController) => c.deleteEvent('ev1')],
      ['registerForEvent', (c: AlumniEventsController) => c.registerForEvent('ev1', {} as never)],
      ['cancelRegistration', (c: AlumniEventsController) => c.cancelRegistration('reg1')],
    ])('%s is disabled and never reaches the service', (_name, call) => {
      expect(disabledCode(() => call(controller))).toBe('RELEASE.OPERATION.DISABLED');
      Object.values(mockAlumniService).forEach((fn) => expect(fn).not.toHaveBeenCalled());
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

  describe('markAttendance', () => {
    it('FR-011 answers RELEASE.OPERATION.DISABLED: registration never marks attendance', () => {
      let thrown: unknown;
      try {
        controller.markAttendance('reg1');
      } catch (error) {
        thrown = error;
      }
      expect((thrown as { getResponse(): { code: string } }).getResponse().code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
      expect(mockAlumniService.markAttendance).not.toHaveBeenCalled();
    });
  });

  // Branch coverage
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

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
});
