import { Test, TestingModule } from '@nestjs/testing';
import { DocumentsUploadController } from './documents-upload.controller';
import {
  DocumentsUploadService,
  UploadedFileLike,
} from './documents-upload.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { UnauthorizedException } from '@nestjs/common';

describe('DocumentsUploadController', () => {
  let controller: DocumentsUploadController;
  const service = { uploadFile: jest.fn(), create: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DocumentsUploadController],
      providers: [{ provide: DocumentsUploadService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(DocumentsUploadController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = { user: { sub: 'u1' } } as AuthenticatedRequest;
  const file = { originalname: 'a.pdf' } as UploadedFileLike;

  it('delegates uploadFile with the JWT subject and file', async () => {
    service.uploadFile.mockResolvedValue({ url: 'http://x' });
    expect(await controller.uploadFile(file, req)).toEqual({ url: 'http://x' });
    expect(service.uploadFile).toHaveBeenCalledWith('u1', file);
  });

  it('delegates create with the dto and file', async () => {
    service.create.mockResolvedValue({ id: 'd1' });
    const dto = { title: 'T', document_type: 'academic' };
    expect(await controller.create(file, dto, req)).toEqual({ id: 'd1' });
    expect(service.create).toHaveBeenCalledWith('u1', dto, file);
  });

  it('rejects with 401 and never calls the service when no JWT user is present', async () => {
    await expect(async () =>
      controller.uploadFile(file, {} as AuthenticatedRequest),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.uploadFile).not.toHaveBeenCalled();
  });
});
