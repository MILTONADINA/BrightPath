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
});
