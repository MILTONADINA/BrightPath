import { Test, TestingModule } from '@nestjs/testing';
import { UniversityWriteController } from './university-write.controller';
import { UniversityWriteService } from './university-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { universityTestRequest } from './university-test-context.spec-helper';

describe('UniversityWriteController', () => {
  let controller: UniversityWriteController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      createCourseOffering: jest.fn(),
      createEnrollment: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UniversityWriteController],
      providers: [{ provide: UniversityWriteService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(UniversityWriteController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('advertises only institution-wide roles for enrollment writes', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      UniversityWriteController.prototype.createEnrollment,
    ) as UserRole[];

    expect(roles).toHaveLength(4);
    expect(roles).toContain(UserRole.ADMIN);
    expect(roles).toContain(UserRole.REGISTRAR);
    expect(roles).not.toContain(UserRole.DEAN);
    expect(roles).not.toContain(UserRole.DEPARTMENT_CHAIR);
  });

  it('createCourseOffering delegates with req.user.sub and dto', () => {
    service.createCourseOffering.mockReturnValue({ id: 'off-1' });
    const req = universityTestRequest('t-1', 'u-1') as never;
    const dto = {
      course_id: 'c-1',
      academic_year_id: 'ay-1',
      semester: 1,
    } as never;
    controller.createCourseOffering(dto, req);
    expect(service.createCourseOffering).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-1', userId: 'u-1' }),
      dto,
    );
  });

  it('createEnrollment delegates with req.user.sub and dto', () => {
    service.createEnrollment.mockReturnValue({ id: 'enr-1' });
    const req = universityTestRequest('t-2', 'u-2') as never;
    const dto = {
      student_id: 's-1',
      program_id: 'p-1',
      admission_year: 2026,
      expected_completion_year: 2030,
      registration_number: 'REG-1',
    } as never;
    controller.createEnrollment(dto, req);
    expect(service.createEnrollment).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 't-2', userId: 'u-2' }),
      dto,
    );
  });
});
