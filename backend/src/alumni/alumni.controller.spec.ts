import { Test, TestingModule } from '@nestjs/testing';
import { AlumniController } from './alumni.controller';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AlumniController', () => {
  let controller: AlumniController;

  const mockAlumniService = {
    createAlumni: jest.fn(),
    findAllAlumni: jest.fn(),
    findAlumniById: jest.fn(),
    updateAlumni: jest.fn(),
    deleteAlumni: jest.fn(),
    convertToAlumni: jest.fn(),
    addEmployment: jest.fn(),
    updateEmployment: jest.fn(),
    deleteEmployment: jest.fn(),
    addContribution: jest.fn(),
    findContributions: jest.fn(),
    createEvent: jest.fn(),
    findAllEvents: jest.fn(),
    findEventById: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
    registerForEvent: jest.fn(),
    cancelEventRegistration: jest.fn(),
    markAttendance: jest.fn(),
    getAlumniStats: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniController],
      providers: [
        { provide: AlumniService, useValue: mockAlumniService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AlumniController>(AlumniController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAllAlumni).toBeDefined();
    expect(controller.findAlumni).toBeDefined();
    expect(controller.findAllEvents).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createAlumni).toBeDefined();
    expect(controller.convertToAlumni).toBeDefined();
    expect(controller.addEmployment).toBeDefined();
    expect(controller.addContribution).toBeDefined();
    expect(controller.createEvent).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateAlumni).toBeDefined();
    expect(controller.updateEmployment).toBeDefined();
    expect(controller.updateEvent).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteAlumni).toBeDefined();
    expect(controller.deleteEmployment).toBeDefined();
    expect(controller.deleteEvent).toBeDefined();
  });

  // =========================================================================
  // Helper
  // =========================================================================
  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  // =========================================================================
  // ALUMNI CRUD
  // =========================================================================
  describe('createAlumni', () => {
    it('should create alumni with tenant_id from request', async () => {
      const dto = { first_name: 'John', last_name: 'Doe', graduation_year: 2020 };
      mockAlumniService.createAlumni.mockResolvedValue({ id: 'a1', ...dto, tenant_id: 'tenant-1' });

      const result = await controller.createAlumni(dto as any, mockReq());

      expect(result.id).toBe('a1');
      expect(mockAlumniService.createAlumni).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant is missing', () => {
      expect(() =>
        controller.createAlumni({} as any, mockReq({ tenant_id: '' })),
      ).toThrow('Tenant ID is required');
    });
  });

  describe('findAllAlumni', () => {
    it('should list alumni with no filters', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue([{ id: 'a1' }]);

      const result = await controller.findAllAlumni(mockReq());

      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith('tenant-1', {
        graduationYear: undefined,
        search: undefined,
      });
      expect(result).toHaveLength(1);
    });

    it('should parse graduationYear as integer', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue([]);

      await controller.findAllAlumni(mockReq(), '2022', undefined);

      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith('tenant-1', {
        graduationYear: 2022,
        search: undefined,
      });
    });

    it('should pass search filter', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue([]);

      await controller.findAllAlumni(mockReq(), undefined, 'John');

      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith('tenant-1', {
        graduationYear: undefined,
        search: 'John',
      });
    });
  });

  describe('findAlumni', () => {
    it('should return alumni by ID', async () => {
      const alumni = { id: 'a1', first_name: 'John' };
      mockAlumniService.findAlumniById.mockResolvedValue(alumni);

      const result = await controller.findAlumni('a1', mockReq());

      expect(result).toEqual(alumni);
      expect(mockAlumniService.findAlumniById).toHaveBeenCalledWith('a1', 'tenant-1');
    });
  });

  describe('updateAlumni', () => {
    it('should update alumni and return result', async () => {
      const updated = { id: 'a1', first_name: 'Jane' };
      mockAlumniService.updateAlumni.mockResolvedValue(updated);

      const result = await controller.updateAlumni('a1', { first_name: 'Jane' } as any, mockReq());

      expect(result).toEqual(updated);
      expect(mockAlumniService.updateAlumni).toHaveBeenCalledWith('a1', 'tenant-1', { first_name: 'Jane' });
    });
  });

  describe('deleteAlumni', () => {
    it('should delete alumni and return result', async () => {
      mockAlumniService.deleteAlumni.mockResolvedValue({ id: 'a1' });

      const result = await controller.deleteAlumni('a1', mockReq());

      expect(result).toEqual({ id: 'a1' });
      expect(mockAlumniService.deleteAlumni).toHaveBeenCalledWith('a1', 'tenant-1');
    });
  });

  describe('convertToAlumni', () => {
    it('should convert student to alumni', async () => {
      mockAlumniService.convertToAlumni.mockResolvedValue({ id: 'a1' });

      const result = await controller.convertToAlumni(
        'student-1',
        { graduationYear: 2024 } as any,
        mockReq(),
      );

      expect(result).toEqual({ id: 'a1' });
      expect(mockAlumniService.convertToAlumni).toHaveBeenCalledWith('student-1', 'tenant-1', 2024);
    });
  });

  // =========================================================================
  // EMPLOYMENT
  // =========================================================================
  describe('addEmployment', () => {
    it('should add employment record with alumni_id', async () => {
      mockAlumniService.addEmployment.mockResolvedValue({ id: 'e1' });

      const dto = { company: 'ACME', position: 'Engineer' };
      await controller.addEmployment('alumni-1', dto as any, mockReq());

      expect(mockAlumniService.addEmployment).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ alumni_id: 'alumni-1' }),
      );
    });
  });

  describe('updateEmployment', () => {
    it('should update employment record', async () => {
      mockAlumniService.updateEmployment.mockResolvedValue({ id: 'e1' });

      await controller.updateEmployment('e1', { position: 'Senior' } as any, mockReq());

      expect(mockAlumniService.updateEmployment).toHaveBeenCalledWith('e1', 'tenant-1', { position: 'Senior' });
    });
  });

  describe('deleteEmployment', () => {
    it('should delete employment record', async () => {
      mockAlumniService.deleteEmployment.mockResolvedValue({ id: 'e1' });

      await controller.deleteEmployment('e1', mockReq());

      expect(mockAlumniService.deleteEmployment).toHaveBeenCalledWith('e1', 'tenant-1');
    });
  });

  // =========================================================================
  // CONTRIBUTIONS
  // =========================================================================
  describe('addContribution', () => {
    it('should add contribution with tenant_id and alumni_id', async () => {
      mockAlumniService.addContribution.mockResolvedValue({ id: 'c1' });

      const dto = { amount: 5000, type: 'donation' };
      await controller.addContribution('alumni-1', dto as any, mockReq());

      expect(mockAlumniService.addContribution).toHaveBeenCalledWith(
        expect.objectContaining({
          alumni_id: 'alumni-1',
          tenant_id: 'tenant-1',
        }),
      );
    });

    it('should throw BadRequestException when tenant is missing', () => {
      expect(() =>
        controller.addContribution('alumni-1', {} as any, mockReq({ tenant_id: '' })),
      ).toThrow('Tenant ID is required');
    });
  });

  describe('findContributions', () => {
    it('should list contributions with filters', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);

      await controller.findContributions(mockReq(), 'alumni-1', 'donation', '2024-01-01', '2024-12-31');

      expect(mockAlumniService.findContributions).toHaveBeenCalledWith('tenant-1', {
        alumniId: 'alumni-1',
        type: 'donation',
        fromDate: expect.any(Date),
        toDate: expect.any(Date),
      });
    });

    it('should handle no date filters', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);

      await controller.findContributions(mockReq());

      expect(mockAlumniService.findContributions).toHaveBeenCalledWith('tenant-1', {
        alumniId: undefined,
        type: undefined,
        fromDate: undefined,
        toDate: undefined,
      });
    });
  });

  // =========================================================================
  // EVENTS
  // =========================================================================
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
      ).toThrow('Tenant ID is required');
    });
  });

  describe('findAllEvents', () => {
    it('should list events with upcoming filter', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);

      await controller.findAllEvents(mockReq(), 'true');

      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', { upcoming: true });
    });

    it('should pass upcoming false for non-"true" value', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);

      await controller.findAllEvents(mockReq(), 'false');

      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', { upcoming: false });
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

      await controller.updateEvent('ev1', { name: 'Updated' } as any, mockReq());

      expect(mockAlumniService.updateEvent).toHaveBeenCalledWith('ev1', 'tenant-1', { name: 'Updated' });
    });
  });

  describe('deleteEvent', () => {
    it('should delete event', async () => {
      mockAlumniService.deleteEvent.mockResolvedValue({ id: 'ev1' });

      await controller.deleteEvent('ev1', mockReq());

      expect(mockAlumniService.deleteEvent).toHaveBeenCalledWith('ev1', 'tenant-1');
    });
  });

  // =========================================================================
  // EVENT REGISTRATIONS
  // =========================================================================
  describe('registerForEvent', () => {
    it('should register alumni for event', async () => {
      mockAlumniService.registerForEvent.mockResolvedValue({ id: 'reg1' });

      await controller.registerForEvent('ev1', { alumniId: 'alumni-1' } as any, mockReq());

      expect(mockAlumniService.registerForEvent).toHaveBeenCalledWith('alumni-1', 'ev1', 'tenant-1');
    });
  });

  describe('cancelRegistration', () => {
    it('should cancel event registration', async () => {
      mockAlumniService.cancelEventRegistration.mockResolvedValue({ success: true });

      await controller.cancelRegistration('reg1', mockReq());

      expect(mockAlumniService.cancelEventRegistration).toHaveBeenCalledWith('reg1', 'tenant-1');
    });
  });

  describe('markAttendance', () => {
    it('should mark attendance', async () => {
      mockAlumniService.markAttendance.mockResolvedValue({ success: true });

      await controller.markAttendance('reg1', mockReq());

      expect(mockAlumniService.markAttendance).toHaveBeenCalledWith('reg1', 'tenant-1');
    });
  });

  // =========================================================================
  // STATS
  // =========================================================================
  describe('getStats', () => {
    it('should return alumni statistics', async () => {
      const stats = { total: 100, byYear: {} };
      mockAlumniService.getAlumniStats.mockResolvedValue(stats);

      const result = await controller.getStats(mockReq());

      expect(result).toEqual(stats);
      expect(mockAlumniService.getAlumniStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id (?? '' falsy paths)
  // =========================================================================
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  describe('branch: createAlumni with no tenant_id', () => {
    it('should throw BadRequestException when tenant_id is empty', async () => {
      // tenant_id ?? '' yields '' → if (!tenantId) throws
      expect(() => controller.createAlumni({} as any, noTenantReq())).toThrow('Tenant ID is required');
    });
  });

  describe('branch: findAllAlumni with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue([]);
      await controller.findAllAlumni(noTenantReq());
      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith('', { graduationYear: undefined, search: undefined });
    });
  });

  describe('branch: findAllAlumni with graduationYear string', () => {
    it('should parse graduationYear to int', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue([]);
      await controller.findAllAlumni(mockReq(), '2020');
      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith('tenant-1', { graduationYear: 2020, search: undefined });
    });
  });

  describe('branch: findAlumni with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.findAlumniById.mockResolvedValue(null);
      await controller.findAlumni('a1', noTenantReq());
      expect(mockAlumniService.findAlumniById).toHaveBeenCalledWith('a1', '');
    });
  });

  describe('branch: updateAlumni with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.updateAlumni.mockResolvedValue({});
      await controller.updateAlumni('a1', {} as any, noTenantReq());
      expect(mockAlumniService.updateAlumni).toHaveBeenCalledWith('a1', '', {});
    });
  });

  describe('branch: deleteAlumni with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.deleteAlumni.mockResolvedValue({});
      await controller.deleteAlumni('a1', noTenantReq());
      expect(mockAlumniService.deleteAlumni).toHaveBeenCalledWith('a1', '');
    });
  });

  describe('branch: convertToAlumni with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.convertToAlumni.mockResolvedValue({});
      await controller.convertToAlumni('s1', { graduationYear: 2024 } as any, noTenantReq());
      expect(mockAlumniService.convertToAlumni).toHaveBeenCalledWith('s1', '', 2024);
    });
  });

  describe('branch: addEmployment with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.addEmployment.mockResolvedValue({});
      await controller.addEmployment('a1', { company: 'Corp' } as any, noTenantReq());
      expect(mockAlumniService.addEmployment).toHaveBeenCalledWith('', expect.objectContaining({ alumni_id: 'a1' }));
    });
  });

  describe('branch: updateEmployment with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.updateEmployment.mockResolvedValue({});
      await controller.updateEmployment('e1', {} as any, noTenantReq());
      expect(mockAlumniService.updateEmployment).toHaveBeenCalledWith('e1', '', {});
    });
  });

  describe('branch: deleteEmployment with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.deleteEmployment.mockResolvedValue({});
      await controller.deleteEmployment('e1', noTenantReq());
      expect(mockAlumniService.deleteEmployment).toHaveBeenCalledWith('e1', '');
    });
  });

  describe('branch: addContribution with no tenant_id', () => {
    it('should throw BadRequestException when tenant_id is empty', async () => {
      expect(() => controller.addContribution('a1', {} as any, noTenantReq())).toThrow('Tenant ID is required');
    });
  });

  describe('branch: findContributions with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await controller.findContributions(noTenantReq());
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith('', expect.any(Object));
    });
  });

  describe('branch: findContributions with date filters', () => {
    it('should parse fromDate and toDate', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await controller.findContributions(mockReq(), undefined, undefined, '2024-01-01', '2024-12-31');
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith('tenant-1', expect.objectContaining({
        fromDate: expect.any(Date),
        toDate: expect.any(Date),
      }));
    });
  });

  describe('branch: createEvent with no tenant_id', () => {
    it('should throw BadRequestException when tenant_id is empty', async () => {
      expect(() => controller.createEvent({} as any, noTenantReq())).toThrow('Tenant ID is required');
    });
  });

  describe('branch: findAllEvents with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);
      await controller.findAllEvents(noTenantReq());
      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('', { upcoming: false });
    });
  });

  describe('branch: findAllEvents upcoming=true ternary', () => {
    it('should pass upcoming true', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);
      await controller.findAllEvents(mockReq(), 'true');
      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', { upcoming: true });
    });

    it('should pass upcoming false for non-true string', async () => {
      mockAlumniService.findAllEvents.mockResolvedValue([]);
      await controller.findAllEvents(mockReq(), 'false');
      expect(mockAlumniService.findAllEvents).toHaveBeenCalledWith('tenant-1', { upcoming: false });
    });
  });

  describe('branch: findEvent with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.findEventById.mockResolvedValue(null);
      await controller.findEvent('ev1', noTenantReq());
      expect(mockAlumniService.findEventById).toHaveBeenCalledWith('ev1', '');
    });
  });

  describe('branch: updateEvent with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.updateEvent.mockResolvedValue({});
      await controller.updateEvent('ev1', {} as any, noTenantReq());
      expect(mockAlumniService.updateEvent).toHaveBeenCalledWith('ev1', '', {});
    });
  });

  describe('branch: deleteEvent with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.deleteEvent.mockResolvedValue({});
      await controller.deleteEvent('ev1', noTenantReq());
      expect(mockAlumniService.deleteEvent).toHaveBeenCalledWith('ev1', '');
    });
  });

  describe('branch: registerForEvent with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.registerForEvent.mockResolvedValue({});
      await controller.registerForEvent('ev1', { alumniId: 'a1' } as any, noTenantReq());
      expect(mockAlumniService.registerForEvent).toHaveBeenCalledWith('a1', 'ev1', '');
    });
  });

  describe('branch: cancelRegistration with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.cancelEventRegistration.mockResolvedValue({});
      await controller.cancelRegistration('r1', noTenantReq());
      expect(mockAlumniService.cancelEventRegistration).toHaveBeenCalledWith('r1', '');
    });
  });

  describe('branch: markAttendance with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.markAttendance.mockResolvedValue({});
      await controller.markAttendance('r1', noTenantReq());
      expect(mockAlumniService.markAttendance).toHaveBeenCalledWith('r1', '');
    });
  });

  describe('branch: getStats with no tenant_id', () => {
    it('should fall back to empty string', async () => {
      mockAlumniService.getAlumniStats.mockResolvedValue({});
      await controller.getStats(noTenantReq());
      expect(mockAlumniService.getAlumniStats).toHaveBeenCalledWith('');
    });
  });
});
