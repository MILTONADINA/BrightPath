import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentSubmissionsReadController } from './assignment-submissions-read.controller';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { UnauthorizedException } from '@nestjs/common';

describe('AssignmentSubmissionsReadController', () => {
  let controller: AssignmentSubmissionsReadController;
  const service = {
    getOne: jest.fn(),
    getForStudent: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentSubmissionsReadController],
      providers: [
        { provide: AssignmentSubmissionsReadService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssignmentSubmissionsReadController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  } as AuthenticatedRequest;

  it('getOne delegates with the JWT subject and the id param', async () => {
    service.getOne.mockResolvedValue({ id: 'sub1' });
    const result = await controller.getOne('sub1', req);
    expect(service.getOne).toHaveBeenCalledWith('u1', 'sub1', ['teacher']);
    expect(result).toEqual({ id: 'sub1' });
  });

  it('listForStudent delegates with the JWT subject and the studentId param', async () => {
    service.getForStudent.mockResolvedValue([{ id: 'sub1' }]);
    const result = await controller.listForStudent('stu1', req);
    expect(service.getForStudent).toHaveBeenCalledWith('u1', 'stu1', [
      'teacher',
    ]);
    expect(result).toEqual([{ id: 'sub1' }]);
  });

  it('rejects with 401 and never calls the service when the JWT user is absent', async () => {
    await expect(async () =>
      controller.getOne('sub1', {} as AuthenticatedRequest),
    ).rejects.toThrow(UnauthorizedException);
    await expect(async () =>
      controller.listForStudent('stu1', {} as AuthenticatedRequest),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.getOne).not.toHaveBeenCalled();
    expect(service.getForStudent).not.toHaveBeenCalled();
  });
});
