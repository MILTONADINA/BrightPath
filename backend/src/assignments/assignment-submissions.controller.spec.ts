import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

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

  it('submit rejects with 401 when the principal is absent', () => {
    expect(() =>
      controller.submit('asg-1', {}, {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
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

  it('saveDraft rejects with 401 when the principal is absent', () => {
    expect(() =>
      controller.saveDraft('asg-1', {}, {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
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

  it('listForAssignment rejects with 401 when the principal is absent', () => {
    expect(() =>
      controller.listForAssignment('asg-1', {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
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

  it('returnSubmission rejects with 401 when the principal is absent', () => {
    expect(() =>
      controller.returnSubmission(
        'sub-1',
        { feedback: 'Redo' },
        {} as AuthenticatedRequest,
      ),
    ).toThrow(UnauthorizedException);
    expect(service.returnToStudent).not.toHaveBeenCalled();
  });

  it('grade rejects with 401 when the principal is absent', () => {
    expect(() =>
      controller.grade('sub-1', { score: 1 }, {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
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

  it('getStudentSubmission rejects with 401 when the principal is absent', () => {
    expect(() =>
      controller.getStudentSubmission('asg-1', {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
    expect(service.getStudentSubmission).not.toHaveBeenCalled();
  });
});
