import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicStandingController } from './grades-academic-standing.controller';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('GradesAcademicStandingController', () => {
  let controller: GradesAcademicStandingController;
  const service = {
    myGpaRecords: jest.fn().mockResolvedValue([]),
    gpaRecords: jest.fn().mockResolvedValue([]),
    currentGpa: jest.fn().mockResolvedValue([]),
    calculateGpa: jest.fn().mockResolvedValue({ cumulative_gpa: 0 }),
    performance: jest.fn().mockResolvedValue({ average: 0 }),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesAcademicStandingController],
      providers: [
        { provide: GradesAcademicStandingService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesAcademicStandingController);
  });

  afterEach(() => jest.clearAllMocks());

  it('myGpaRecords delegates with only the authenticated caller', async () => {
    await controller.myGpaRecords(req);
    expect(service.myGpaRecords).toHaveBeenCalledWith('user-1');
  });

  it('gpaRecords delegates with caller + studentId', async () => {
    await controller.gpaRecords('stu-1', req);
    expect(service.gpaRecords).toHaveBeenCalledWith('user-1', 'stu-1', false);
  });

  it('currentGpa delegates with caller + studentId', async () => {
    await controller.currentGpa('stu-1', req);
    expect(service.currentGpa).toHaveBeenCalledWith('user-1', 'stu-1', false);
  });

  it('calculateGpa delegates with caller + studentId + dto', async () => {
    const dto = { termId: 't1', gpaType: 'cumulative' as const };
    await controller.calculateGpa('stu-1', dto, req);
    expect(service.calculateGpa).toHaveBeenCalledWith('user-1', 'stu-1', dto);
  });

  it('performance delegates with caller + studentId + termId', async () => {
    await controller.performance('stu-1', { termId: 't1' }, req);
    expect(service.performance).toHaveBeenCalledWith('user-1', 'stu-1', 't1');
  });

  it('performance passes undefined termId when omitted', async () => {
    await controller.performance('stu-1', {}, req);
    expect(service.performance).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      undefined,
    );
  });

  it.each(['gpaRecords', 'currentGpa', 'performance'] as const)(
    'admits DIRECTOR_OF_STUDIES to the %s read without dropping teacher access',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        GradesAcademicStandingController.prototype[method],
      ) as string[];
      expect(roles.length).toBeGreaterThan(0);
      expect(roles).toContain(UserRole.DIRECTOR_OF_STUDIES);
      expect(roles).toContain(UserRole.TEACHER);
    },
  );
});
