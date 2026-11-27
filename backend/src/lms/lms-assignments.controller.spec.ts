import { Test, TestingModule } from '@nestjs/testing';
import { LmsAssignmentsController } from './lms-assignments.controller';
import { LmsAssignmentsService } from './lms-assignments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { scenario0634 } from './lms-assignment-model-anchor-scenarios.spec-helper';

describe('LmsAssignmentsController', () => {
  let controller: LmsAssignmentsController;
  const service = {
    create: jest.fn(),
    update: jest.fn(),
    mySubmission: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsAssignmentsController],
      providers: [{ provide: LmsAssignmentsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsAssignmentsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates create with the JWT subject and dto', async () => {
    service.create.mockResolvedValue({ id: 'a1' });
    const dto = { title: 'HW', description: 'do it' } as any;
    const out = await controller.create(dto, req);
    expect(service.create).toHaveBeenCalledWith('u1', dto, []);
    expect(out).toEqual({ id: 'a1' });
  });

  it('delegates update with subject, id and dto', async () => {
    service.update.mockResolvedValue({ id: 'a1' });
    const dto = { is_published: false } as any;
    await controller.update('a1', dto, req);
    expect(service.update).toHaveBeenCalledWith('u1', 'a1', dto, []);
  });

  it('delegates mySubmission with subject and assignment id', async () => {
    service.mySubmission.mockResolvedValue(null);
    const out = await controller.mySubmission('a1', req);
    expect(service.mySubmission).toHaveBeenCalledWith('u1', 'a1');
    expect(out).toBeNull();
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D4 joined journey', () => {
  it('BP-BLUEPRINT-0634-AC-001: Create an assignment with a cross-school or double anchor', async () => {
    // POST /lms/assignments through the controller over the real service: the principal
    // and its route-authorized role rows come from the request, never the body.
    const subjects: string[] = [];
    await scenario0634((service, dto, rows) => {
      const controller = new LmsAssignmentsController(service);
      subjects.push('u1');
      return controller.create(
        dto as never,
        {
          user: { sub: 'u1', tenant_id: 't1' },
          authorizedRoleRows: rows,
        } as never,
      );
    });
    expect(subjects).toHaveLength(4);
  });
});
