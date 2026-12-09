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
  const scope = { tenantWide: false, organizationIds: ['school-1'] };
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: scope,
  };
  const caller = { tenantId: 'tenant-1', userId: 'user-1', scope };
  const RID = '6f1d2c4e-8a9b-4c3d-9e2f-1a2b3c4d5e6f';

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

  it('createSignedUrl delegates with the principal tenant + RolesGuard scope', async () => {
    const dto = { reservationId: RID, expiresIn: 300 };
    const res = await controller.createSignedUrl(dto, req);
    expect(service.createSignedUrl).toHaveBeenCalledWith(caller, dto);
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
    const res = await controller.download({ reservationId: RID }, req);
    expect(files.download).toHaveBeenCalledWith(caller, { reservationId: RID });
    expect(res).toBeInstanceOf(StreamableFile);
    // Never render inline on our origin — force download.
    expect(res.getHeaders().disposition).toBe('attachment');
  });
});
