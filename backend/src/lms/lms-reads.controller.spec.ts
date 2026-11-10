import { Test, TestingModule } from '@nestjs/testing';
import { LmsReadsController } from './lms-reads.controller';
import { LmsReadsService } from './lms-reads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('LmsReadsController', () => {
  let controller: LmsReadsController;
  const service = { listMaterials: jest.fn(), studentProgress: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsReadsController],
      providers: [{ provide: LmsReadsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsReadsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1' }, userRoles: ['teacher'] };

  it('delegates listMaterials with subject, filter and roles', async () => {
    service.listMaterials.mockResolvedValue([]);
    await controller.listMaterials(req, 'c1', 's1', 'cl1');
    expect(service.listMaterials).toHaveBeenCalledWith(
      'u1',
      { courseId: 'c1', subjectId: 's1', classId: 'cl1' },
      ['teacher'],
    );
  });

  it('passes only roles that authorized the LMS route', async () => {
    service.listMaterials.mockResolvedValue([]);
    await controller.listMaterials({
      user: { sub: 'parent-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as any);

    expect(service.listMaterials).toHaveBeenCalledWith(
      'parent-1',
      { courseId: undefined, subjectId: undefined, classId: undefined },
      ['parent'],
    );
  });

  it('passes empty roles when none attached', async () => {
    service.listMaterials.mockResolvedValue([]);
    await controller.listMaterials({ user: { sub: 'u1' } } as any);
    expect(service.listMaterials).toHaveBeenCalledWith(
      'u1',
      { courseId: undefined, subjectId: undefined, classId: undefined },
      [],
    );
  });

  it('delegates studentProgress with subject, studentId and courseId', async () => {
    service.studentProgress.mockResolvedValue([]);
    await controller.studentProgress('stud1', req, 'c1');
    expect(service.studentProgress).toHaveBeenCalledWith(
      'u1',
      'stud1',
      'c1',
      [],
    );
  });
});
