import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ActivitiesController', () => {
  let controller: ActivitiesController;

  const mockActivitiesService = {
    createActivity: jest.fn(),
    findAllActivities: jest.fn(),
    findActivityById: jest.fn(),
    updateActivity: jest.fn(),
    deleteActivity: jest.fn(),
    enrollStudent: jest.fn(),
    unenrollStudent: jest.fn(),
    updateParticipation: jest.fn(),
    findParticipation: jest.fn(),
    createSession: jest.fn(),
    findSessions: jest.fn(),
    updateSession: jest.fn(),
    cancelSession: jest.fn(),
    recordSessionAttendance: jest.fn(),
    findHouses: jest.fn(),
    createHouse: jest.fn(),
    updateHouse: jest.fn(),
    assignStudentToHouse: jest.fn(),
    awardHousePoints: jest.fn(),
    deductHousePoints: jest.fn(),
    getHousePointsLeaderboard: jest.fn(),
    getHousePointsHistory: jest.fn(),
    getStudentActivities: jest.fn(),
    getActivitiesStats: jest.fn(),
    getSportsStats: jest.fn(),
    getSportsTeams: jest.fn(),
    createSportsTeam: jest.fn(),
    getSportsEvents: jest.fn(),
    createSportsEvent: jest.fn(),
    updateSportsEvent: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ActivitiesController],
      providers: [
        { provide: ActivitiesService, useValue: mockActivitiesService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ActivitiesController>(ActivitiesController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAllActivities).toBeDefined();
    expect(controller.findActivity).toBeDefined();
    expect(controller.getStats).toBeDefined();
    expect(controller.getLeaderboard).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createActivity).toBeDefined();
    expect(controller.enrollStudent).toBeDefined();
    expect(controller.createSession).toBeDefined();
    expect(controller.createHouse).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateActivity).toBeDefined();
    expect(controller.updateParticipation).toBeDefined();
    expect(controller.updateSession).toBeDefined();
    expect(controller.updateHouse).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteActivity).toBeDefined();
    expect(controller.unenrollStudent).toBeDefined();
  });
});
