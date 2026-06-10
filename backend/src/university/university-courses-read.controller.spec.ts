import { Test, TestingModule } from '@nestjs/testing';
import { UniversityCoursesReadController } from './university-courses-read.controller';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('UniversityCoursesReadController', () => {
  let controller: UniversityCoursesReadController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      listCourseOfferings: jest.fn(),
      listCourseRegistrations: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityCoursesReadController],
      providers: [
        { provide: UniversityCoursesReadService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UniversityCoursesReadController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('listCourseOfferings forwards sub and mapped filters', () => {
    service.listCourseOfferings.mockReturnValue([]);
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;
    const query = { academicYearId: 'ay-1', semester: '1' } as never;
    controller.listCourseOfferings(query, req);
    expect(service.listCourseOfferings).toHaveBeenCalledWith('u-1', {
      academicYearId: 'ay-1',
      semester: '1',
    });
  });

  it('listCourseOfferings defaults sub to empty when absent', () => {
    service.listCourseOfferings.mockReturnValue([]);
    const req = { user: {} } as never;
    controller.listCourseOfferings({} as never, req);
    expect(service.listCourseOfferings).toHaveBeenCalledWith('', {
      academicYearId: undefined,
      semester: undefined,
    });
  });

  it('listCourseRegistrations forwards sub and mapped filters', () => {
    service.listCourseRegistrations.mockReturnValue([]);
    const req = { user: { sub: 'u-2', tenant_id: 't-2' } } as never;
    const query = { studentId: 's-2', enrollmentId: 'e-2' } as never;
    controller.listCourseRegistrations(query, req);
    expect(service.listCourseRegistrations).toHaveBeenCalledWith('u-2', {
      studentId: 's-2',
      enrollmentId: 'e-2',
    });
  });
});
