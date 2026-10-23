import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { AssignmentFileUploadsController } from './assignment-file-uploads.controller';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AttachUploadedFileDto } from '../files/dto';

const FILE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';

describe('AssignmentFileUploadsController', () => {
  let controller: AssignmentFileUploadsController;
  let service: {
    attachAssignmentFile: jest.Mock;
    attachSubmissionFile: jest.Mock;
  };

  const req = {
    user: { sub: 'user-1', tenant_id: 't1' },
    userRoles: ['teacher'],
  } as AuthenticatedRequest;

  beforeEach(async () => {
    service = {
      attachAssignmentFile: jest.fn().mockResolvedValue({ id: 'f1' }),
      attachSubmissionFile: jest.fn().mockResolvedValue({ id: 'sf1' }),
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

  it('delegates an assignment attach with the JWT subject, id and opaque file id', async () => {
    const result = await controller.attachAssignmentFile(
      'a1',
      { fileId: FILE_ID },
      req,
    );
    expect(service.attachAssignmentFile).toHaveBeenCalledWith(
      'user-1',
      't1',
      'a1',
      FILE_ID,
      ['teacher'],
    );
    expect(result).toEqual({ id: 'f1' });
  });

  it('delegates a submission attach with the JWT subject, id and opaque file id', async () => {
    const result = await controller.attachSubmissionFile(
      'sub1',
      { fileId: FILE_ID },
      req,
    );
    expect(service.attachSubmissionFile).toHaveBeenCalledWith(
      'user-1',
      't1',
      'sub1',
      FILE_ID,
      ['teacher'],
    );
    expect(result).toEqual({ id: 'sf1' });
  });

  it.each(['attachAssignmentFile', 'attachSubmissionFile'] as const)(
    '%s rejects a missing actor without calling its service',
    (handler) => {
      expect(() =>
        controller[handler](
          'a1',
          { fileId: FILE_ID },
          {} as AuthenticatedRequest,
        ),
      ).toThrow(UnauthorizedException);
      expect(service[handler]).not.toHaveBeenCalled();
    },
  );

  it.each(['attachAssignmentFile', 'attachSubmissionFile'] as const)(
    '%s rejects a missing JWT tenant without calling its service',
    (handler) => {
      expect(() =>
        controller[handler]('a1', { fileId: FILE_ID }, {
          user: { sub: 'user-1' },
        } as AuthenticatedRequest),
      ).toThrow(ForbiddenException);
      expect(service[handler]).not.toHaveBeenCalled();
    },
  );

  describe('AttachUploadedFileDto (INV-STORAGE-006: id only, never a path)', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validate = (body: unknown) =>
      pipe.transform(body, { type: 'body', metatype: AttachUploadedFileDto });

    it('accepts a v4 file id', async () => {
      await expect(validate({ fileId: FILE_ID })).resolves.toEqual({
        fileId: FILE_ID,
      });
    });

    it.each([
      ['no file id', {}],
      ['a malformed id', { fileId: 'not-a-uuid' }],
      ['a storage path', { fileId: 't1/assignment/2026/x.pdf' }],
      ['a smuggled path field', { fileId: FILE_ID, path: 't1/x.pdf' }],
      ['a smuggled url field', { fileId: FILE_ID, url: 'https://x/y' }],
    ])('rejects %s', async (_label, body) => {
      await expect(validate(body)).rejects.toThrow();
    });
  });
});
