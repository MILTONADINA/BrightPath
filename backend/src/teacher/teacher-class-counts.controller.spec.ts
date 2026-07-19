import { Test, TestingModule } from '@nestjs/testing';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { TeacherClassCountsController } from './teacher-class-counts.controller';
import { TeacherClassCountsService } from './teacher-class-counts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('TeacherClassCountsController', () => {
  let controller: TeacherClassCountsController;

  const mockService = { getStudentCountForClasses: jest.fn() };

  const req = {
    user: { sub: 'user-1' },
    tenantId: 'tenant-1',
    userRoles: ['teacher'],
  } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TeacherClassCountsController],
      providers: [
        { provide: TeacherClassCountsService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TeacherClassCountsController);
    jest.clearAllMocks();
  });

  it('exposes POST classes/student-count (locks the portal batch route — was a 404)', () => {
    // The portal calls backendApi.post('/teacher/classes/student-count').
    const handler =
      TeacherClassCountsController.prototype.getStudentCountForClasses;
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      'classes/student-count',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.POST,
    );
    expect(
      Reflect.getMetadata(PATH_METADATA, TeacherClassCountsController),
    ).toBe('teacher');
  });

  it('delegates with classIds, tenantId and the caller identity', async () => {
    mockService.getStudentCountForClasses.mockResolvedValue({ 'c-1': 4 });
    const result = await controller.getStudentCountForClasses(req, {
      classIds: ['c-1', 'c-2'],
    });
    expect(result).toEqual({ 'c-1': 4 });
    expect(mockService.getStudentCountForClasses).toHaveBeenCalledWith(
      ['c-1', 'c-2'],
      'tenant-1',
      { userId: 'user-1', roles: ['teacher'] },
    );
  });
});
