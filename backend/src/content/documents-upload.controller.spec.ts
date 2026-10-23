import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { DocumentsUploadController } from './documents-upload.controller';
import { DocumentsUploadService } from './documents-upload.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateDocumentDto } from './dto/create-document.dto';

const FILE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';

describe('DocumentsUploadController', () => {
  let controller: DocumentsUploadController;
  const service = { create: jest.fn() };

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

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
  } as AuthenticatedRequest;
  const dto = { file_id: FILE_ID, title: 'T', document_type: 'academic' };

  it('delegates create with the JWT subject and the JSON dto', async () => {
    service.create.mockResolvedValue({ id: 'd1' });
    expect(await controller.create(dto, req)).toEqual({ id: 'd1' });
    expect(service.create).toHaveBeenCalledWith('u1', 't1', dto);
  });

  it('401s without calling the service when no JWT subject is present', () => {
    expect(() => controller.create(dto, {} as AuthenticatedRequest)).toThrow(
      UnauthorizedException,
    );
    expect(service.create).not.toHaveBeenCalled();
  });

  it('403s without calling the service when no JWT tenant is present', () => {
    expect(() =>
      controller.create(dto, { user: { sub: 'u1' } } as AuthenticatedRequest),
    ).toThrow(ForbiddenException);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('INV-STORAGE-006: the retired upload-file route is gone', () => {
    expect(Reflect.get(controller, 'uploadFile')).toBeUndefined();
  });

  describe('CreateDocumentDto (INV-STORAGE-006: file by opaque id only)', () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validate = (body: unknown) =>
      pipe.transform(body, { type: 'body', metatype: CreateDocumentDto });

    it('accepts a v4 file_id with metadata', async () => {
      await expect(validate(dto)).resolves.toMatchObject({ file_id: FILE_ID });
    });

    it.each([
      ['no file_id', { title: 'T', document_type: 'academic' }],
      ['a storage path as file_id', { ...dto, file_id: 't1/documents/x.pdf' }],
      ['a smuggled file_url', { ...dto, file_url: 'https://x/y.pdf' }],
      ['a smuggled path', { ...dto, path: 't1/documents/victim.pdf' }],
    ])('rejects %s', async (_label, body) => {
      await expect(validate(body)).rejects.toThrow();
    });
  });
});
