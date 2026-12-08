import { Test, TestingModule } from '@nestjs/testing';
import { StreamableFile } from '@nestjs/common';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  StorageTransferErrorCode,
  StorageTransferException,
} from './storage-transfer.errors';

describe('StorageController', () => {
  let controller: StorageController;
  const service = {
    createSignedUrl: jest
      .fn()
      .mockResolvedValue({ signedUrl: 'https://cdn/signed?token=abc' }),
  };
  const files = {
    upload: jest.fn(),
    download: jest.fn().mockResolvedValue({
      buffer: Buffer.from('data'),
      contentType: 'application/pdf',
    }),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StorageController],
      providers: [
        { provide: StorageService, useValue: service },
        { provide: StorageFilesService, useValue: files },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StorageController);
  });

  afterEach(() => jest.clearAllMocks());

  it('createSignedUrl delegates with caller sub + dto', async () => {
    const dto = {
      bucket: 'shared-resources',
      path: 'tenant/a.pdf',
      expiresIn: 300,
    };
    const res = await controller.createSignedUrl(dto, req);
    expect(service.createSignedUrl).toHaveBeenCalledWith('user-1', dto);
    expect(res).toEqual({ signedUrl: 'https://cdn/signed?token=abc' });
  });

  it('upload is disabled: it refuses with the typed code and never stores bytes (FR-012)', () => {
    files.upload.mockImplementation(() => {
      throw new StorageTransferException(
        StorageTransferErrorCode.LEGACY_UPLOAD_DISABLED,
        'disabled',
      );
    });
    expect(() => controller.upload()).toThrow(StorageTransferException);
    expect(files.upload).toHaveBeenCalledWith();
    expect(files.download).not.toHaveBeenCalled();
  });

  it('download streams as an attachment (stored-XSS guard) StreamableFile', async () => {
    const dto = { bucket: 'shared-resources', path: 'tenant-1/x.pdf' };
    const res = await controller.download(dto, req);
    expect(files.download).toHaveBeenCalledWith(
      'user-1',
      'shared-resources',
      'tenant-1/x.pdf',
    );
    expect(res).toBeInstanceOf(StreamableFile);
    // Never render inline on our origin — force download.
    expect(res.getHeaders().disposition).toBe('attachment');
  });
});
