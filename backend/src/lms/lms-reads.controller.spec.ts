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

describe('BPB-LMS-CONTENT D4 joined journey', () => {
  it('BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material', async () => {
    const material = {
      id: 'm1',
      tenant_id: 't1',
      organization_id: 'o1',
      class_id: 'k1',
      course_id: null,
      visibility: 'students_only',
      file_size_bytes: null,
      created_at: new Date(),
      updated_at: new Date(),
    };
    const links: Array<{ student_id: string }> = [{ student_id: 'stu1' }];
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      lms_capability_profile: {
        findMany: jest.fn().mockResolvedValue([{ organization_id: 'o1' }]),
      },
      student_guardians: {
        findMany: jest.fn(() => Promise.resolve([...links])),
      },
      lms_material_guardian_grants: {
        findMany: jest.fn().mockResolvedValue([
          {
            organization_id: 'o1',
            material_id: 'm1',
            student_id: 'stu1',
            guardian_user_id: 'g1',
            purpose: 'learning_content',
            projection: 'content',
            revoked_at: null,
          },
        ]),
      },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ class_sections: { class_id: 'k1' } }]),
      },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      course_materials: { findMany: jest.fn().mockResolvedValue([material]) },
      material_progress: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const joined = new LmsReadsController(new LmsReadsService(prisma));
    const req = {
      user: { sub: 'g1', tenant_id: 't1' },
      userRoles: ['parent'],
    } as never;
    const query = {} as never;
    const before = await joined.listMaterials(req, query);
    expect(before).toHaveLength(1);
    // the guardian's relationship is removed: the otherwise valid identity reads nothing
    links.length = 0;
    prisma.course_materials.findMany.mockClear();
    await expect(joined.listMaterials(req, query)).resolves.toEqual([]);
    expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
  });
});
