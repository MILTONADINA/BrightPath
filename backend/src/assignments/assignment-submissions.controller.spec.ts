import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ForbiddenException } from '@nestjs/common';
import { scenario0639 } from '../lms/lms-assignment-model-anchor-scenarios.spec-helper';

describe('AssignmentSubmissionsController', () => {
  let controller: AssignmentSubmissionsController;

  const service = {
    create: jest.fn(),
    saveDraft: jest.fn(),
    grade: jest.fn(),
    returnToStudent: jest.fn(),
    listForAssignment: jest.fn(),
    getStudentSubmission: jest.fn(),
  };

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentSubmissionsController],
      providers: [{ provide: AssignmentSubmissionsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AssignmentSubmissionsController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('submit delegates with the JWT tenant + student, never the body', async () => {
    service.create.mockResolvedValue({ id: 'sub-1', status: 'submitted' });
    const result = await controller.submit(
      'asg-1',
      { text_content: 'My answer', submission_notes: 'note' },
      req,
    );
    expect(service.create).toHaveBeenCalledWith(
      'asg-1',
      't1',
      { text_content: 'My answer', submission_notes: 'note' },
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'submitted' });
  });

  it('submit rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.submit('asg-1', {}, {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('saveDraft delegates with the JWT tenant + student, never the body', async () => {
    service.saveDraft.mockResolvedValue({ id: 'sub-1', status: 'draft' });
    const result = await controller.saveDraft(
      'asg-1',
      { text_content: 'Draft body', submission_notes: 'WIP' },
      req,
    );
    expect(service.saveDraft).toHaveBeenCalledWith(
      'asg-1',
      't1',
      { text_content: 'Draft body', submission_notes: 'WIP' },
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'draft' });
  });

  it('saveDraft rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.saveDraft('asg-1', {}, {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.saveDraft).not.toHaveBeenCalled();
  });

  it('listForAssignment delegates with the JWT tenant, user and roles', async () => {
    service.listForAssignment.mockResolvedValue([{ id: 'sub-1' }]);
    const result = await controller.listForAssignment('asg-1', req);
    expect(service.listForAssignment).toHaveBeenCalledWith(
      'asg-1',
      't1',
      'u1',
      ['teacher'],
    );
    expect(result).toEqual([{ id: 'sub-1' }]);
  });

  it('listForAssignment rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.listForAssignment('asg-1', {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.listForAssignment).not.toHaveBeenCalled();
  });

  it('grade delegates with tenant, dto, user and roles', async () => {
    service.grade.mockResolvedValue({ id: 'sub-1', status: 'graded' });
    const result = await controller.grade('sub-1', { score: 90 }, req);
    expect(service.grade).toHaveBeenCalledWith(
      'sub-1',
      't1',
      { score: 90 },
      'u1',
      ['teacher'],
    );
    expect(result).toEqual({ id: 'sub-1', status: 'graded' });
  });

  it('returnSubmission delegates with tenant, dto, user and roles', async () => {
    service.returnToStudent.mockResolvedValue({
      id: 'sub-1',
      status: 'returned',
    });
    const result = await controller.returnSubmission(
      'sub-1',
      { feedback: 'Redo' },
      req,
    );
    expect(service.returnToStudent).toHaveBeenCalledWith(
      'sub-1',
      't1',
      { feedback: 'Redo' },
      'u1',
      ['teacher'],
    );
    expect(result.status).toBe('returned');
  });

  it('grade rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.grade('sub-1', { score: 1 }, {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.grade).not.toHaveBeenCalled();
  });

  it('getStudentSubmission delegates with the JWT tenant + student only', async () => {
    service.getStudentSubmission.mockResolvedValue({
      id: 'sub-1',
      status: 'draft',
    });
    const result = await controller.getStudentSubmission('asg-1', req);
    // The URL :studentId is intentionally not forwarded — ownership is JWT-derived.
    expect(service.getStudentSubmission).toHaveBeenCalledWith(
      'asg-1',
      't1',
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'draft' });
  });

  it('getStudentSubmission rejects with 403 and never calls the service when req.user is absent', async () => {
    await expect(async () =>
      controller.getStudentSubmission('asg-1', {} as AuthenticatedRequest),
    ).rejects.toThrow(ForbiddenException);
    expect(service.getStudentSubmission).not.toHaveBeenCalled();
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D4 joined journey', () => {
  it('BP-BLUEPRINT-0639-AC-001: Apply a lateness fact as a mutable before/after penalty score', async () => {
    // POST /assignments/submissions/:id/grade through the controller over the real
    // AssignmentSubmissionsService: a penalized score on a versioned assignment is refused
    // for a teacher and for a scripted admin caller alike.
    const callers: string[] = [];
    await scenario0639(async (service, score) => {
      const controller = new AssignmentSubmissionsController(service);
      let last: unknown;
      for (const roles of [['teacher'], ['admin']]) {
        callers.push(roles[0]);
        last = await controller
          .grade(
            'legacy-row',
            { score, feedback: 'late: -15' } as never,
            {
              user: { sub: 'u-teacher', tenant_id: 'tenant-1' },
              userRoles: roles,
            } as unknown as AuthenticatedRequest,
          )
          .catch((e: unknown) => e);
        expect(last).toMatchObject({
          code: 'SUBMISSION_RESULT_COLUMNS_FORBIDDEN',
        });
      }
      throw last;
    });
    expect(callers).toEqual(['teacher', 'admin']);
  });
});
