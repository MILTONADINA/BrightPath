import { Test, TestingModule } from '@nestjs/testing';
import { GradesEnrollmentsController } from './grades-enrollments.controller';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('GradesEnrollmentsController', () => {
  let controller: GradesEnrollmentsController;
  const service = {
    listEnrollments: jest.fn().mockResolvedValue([]),
    createEnrollment: jest.fn().mockResolvedValue({ id: 'e1' }),
    updateEnrollment: jest.fn().mockResolvedValue({ id: 'e1' }),
  };
  const req = {
    user: { sub: 'user-1' },
    authorizedRoles: ['director_of_studies'],
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesEnrollmentsController],
      providers: [{ provide: GradesEnrollmentsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(GradesEnrollmentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listEnrollments delegates with caller + studentId + termId', async () => {
    await controller.listEnrollments('stu-1', { termId: 't1' }, req);
    expect(service.listEnrollments).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      't1',
      ['director_of_studies'],
      { termId: 't1' },
    );
  });

  it('listEnrollments passes undefined termId when omitted', async () => {
    await controller.listEnrollments('stu-1', {}, req);
    expect(service.listEnrollments).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      undefined,
      ['director_of_studies'],
      {},
    );
  });

  it('createEnrollment delegates with caller + studentId + dto', async () => {
    const dto = { courseId: 'c1', termId: 't1' };
    await controller.createEnrollment('stu-1', dto, req);
    expect(service.createEnrollment).toHaveBeenCalledWith(
      'user-1',
      'stu-1',
      dto,
      ['director_of_studies'],
    );
  });

  it('updateEnrollment delegates with caller + enrollmentId + dto', async () => {
    const dto = { grade: 'A', gradePoints: 4 };
    await controller.updateEnrollment('e1', dto, req);
    expect(service.updateEnrollment).toHaveBeenCalledWith('user-1', 'e1', dto, [
      'director_of_studies',
    ]);
  });
});
