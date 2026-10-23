import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('AssignmentFileUploadsController', () => {
  let controller: AssignmentFileUploadsController;
  let service: {
    uploadAssignmentFile: jest.Mock;
    uploadSubmissionFile: jest.Mock;
  };

  const file = {
    originalname: 'f.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('x'),
    size: 1,
  };
  const req = {
    user: { sub: 'user-1' },
    userRoles: ['teacher'],
  } as AuthenticatedRequest;

  beforeEach(async () => {
    service = {
      uploadAssignmentFile: jest.fn().mockResolvedValue({ id: 'f1' }),
      uploadSubmissionFile: jest.fn().mockResolvedValue({ id: 'sf1' }),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentFileUploadsController],
      providers: [{ provide: AssignmentFileUploadsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssignmentFileUploadsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates uploadAssignmentFile with sub, id and file', async () => {
    const result = await controller.uploadAssignmentFile('a1', file, req);
    expect(service.uploadAssignmentFile).toHaveBeenCalledWith(
      'user-1',
      'a1',
      file,
      ['teacher'],
    );
    expect(result).toEqual({ id: 'f1' });
  });

  it('delegates uploadSubmissionFile with sub, id and file', async () => {
    const result = await controller.uploadSubmissionFile('sub1', file, req);
    expect(service.uploadSubmissionFile).toHaveBeenCalledWith(
      'user-1',
      'sub1',
      file,
      ['teacher'],
    );
    expect(result).toEqual({ id: 'sf1' });
  });

  it('rejects with 401 and never calls the service when the JWT has no subject', () => {
    expect(() =>
      controller.uploadAssignmentFile('a1', file, {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
    expect(service.uploadAssignmentFile).not.toHaveBeenCalled();
  });

  it('uploadSubmissionFile rejects with 401 and never calls the service when the JWT has no subject', () => {
    expect(() =>
      controller.uploadSubmissionFile('sub1', file, {} as AuthenticatedRequest),
    ).toThrow(UnauthorizedException);
    expect(service.uploadSubmissionFile).not.toHaveBeenCalled();
  });
});
