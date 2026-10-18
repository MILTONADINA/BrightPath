import { Test, TestingModule } from '@nestjs/testing';
import { UniversityCoursesReadController } from './university-courses-read.controller';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { universityTestRequest } from './university-test-context.spec-helper';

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
      providers: [{ provide: UniversityCoursesReadService, useValue: service }],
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
    const req = universityTestRequest('t-1', 'u-1') as never;
    const query = { academicYearId: 'ay-1', semester: '1' } as never;
    controller.listCourseOfferings(query, req);
    expect(service.listCourseOfferings).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-1', userId: 'u-1' }),
      {
        academicYearId: 'ay-1',
        semester: '1',
        search: undefined,
        page: undefined,
        limit: undefined,
      },
    );
  });

  it('listCourseOfferings fails closed when guard context is absent', () => {
    service.listCourseOfferings.mockReturnValue([]);
    const req = { user: {} } as never;
    expect(() => controller.listCourseOfferings({} as never, req)).toThrow(
      ForbiddenException,
    );
    expect(service.listCourseOfferings).not.toHaveBeenCalled();
  });

  it('listCourseRegistrations forwards sub and mapped filters', () => {
    service.listCourseRegistrations.mockReturnValue([]);
    const req = universityTestRequest('t-2', 'u-2') as never;
    const query = { studentId: 's-2', enrollmentId: 'e-2' } as never;
    controller.listCourseRegistrations(query, req);
    expect(service.listCourseRegistrations).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-2', userId: 'u-2' }),
      { studentId: 's-2', enrollmentId: 'e-2' },
    );
  });
});
