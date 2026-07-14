import { Test, TestingModule } from '@nestjs/testing';
import { AcademicTimetableInitController } from './academic-timetable-init.controller';
import { AcademicTimetableInitService } from './academic-timetable-init.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('AcademicTimetableInitController', () => {
  let controller: AcademicTimetableInitController;

  const mockService = { initData: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicTimetableInitController],
      providers: [
        { provide: AcademicTimetableInitService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AcademicTimetableInitController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('initData delegates to the service with the JWT sub and query', async () => {
    const payload = {
      classSections: [],
      courses: [],
      teachers: [],
      rooms: [],
    };
    mockService.initData.mockResolvedValue(payload);
    const query = { schoolId: 'org-1', academicYearId: 'ay-1' };
    const req = { user: { sub: 'user-1' } } as unknown as AuthenticatedRequest;

    const result = await controller.initData(query, req);

    expect(mockService.initData).toHaveBeenCalledWith('user-1', query);
    expect(result).toBe(payload);
  });
});
