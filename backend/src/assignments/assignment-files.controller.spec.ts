import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentFilesController } from './assignment-files.controller';
import { AssignmentFilesService } from './assignment-files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('AssignmentFilesController', () => {
  let controller: AssignmentFilesController;
  const service = {
    removeAssignmentFile: jest.fn(),
    removeSubmissionFile: jest.fn(),
    removeReminder: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentFilesController],
      providers: [{ provide: AssignmentFilesService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssignmentFilesController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  };

  it('delegates assignment-file delete with JWT subject and roles', async () => {
    service.removeAssignmentFile.mockResolvedValue({ id: 'f1', deleted: true });
    const result = await controller.removeAssignmentFile('f1', req);
    expect(service.removeAssignmentFile).toHaveBeenCalledWith('f1', 'u1', [
      'teacher',
    ]);
    expect(result).toEqual({ id: 'f1', deleted: true });
  });

  it('delegates submission-file delete with JWT subject and roles', async () => {
    service.removeSubmissionFile.mockResolvedValue({ id: 's1', deleted: true });
    await controller.removeSubmissionFile('s1', req);
    expect(service.removeSubmissionFile).toHaveBeenCalledWith('s1', 'u1', [
      'teacher',
    ]);
  });

  it('delegates reminder delete with JWT subject and roles', async () => {
    service.removeReminder.mockResolvedValue({ id: 'r1', deleted: true });
    await controller.removeReminder('r1', req);
    expect(service.removeReminder).toHaveBeenCalledWith('r1', 'u1', [
      'teacher',
    ]);
  });

  it('rejects with 401 and never calls the service when the JWT user is absent', () => {
    expect(() =>
      controller.removeAssignmentFile('f1', {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
    expect(service.removeAssignmentFile).not.toHaveBeenCalled();
  });

  it('removeSubmissionFile and removeReminder reject with 401 when the JWT user is absent', () => {
    expect(() =>
      controller.removeSubmissionFile('s1', {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.removeReminder('r1', {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
    expect(service.removeSubmissionFile).not.toHaveBeenCalled();
    expect(service.removeReminder).not.toHaveBeenCalled();
  });

  it('threads undefined roles for reminder delete when absent', async () => {
    service.removeReminder.mockResolvedValue({ id: 'r1', deleted: true });
    await controller.removeReminder('r1', { user: { sub: 'u1' } } as any);
    expect(service.removeReminder).toHaveBeenCalledWith('r1', 'u1', undefined);
  });
});
