import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { FilesStorageService } from './files-storage.service';

describe('SEC-014 signing cannot fall back to mutable uploads', () => {
  it('defaults only to the promoted bucket and refuses an explicit staging bucket', async () => {
    const sign = jest.fn();
    sign.mockResolvedValue({
      data: { signedUrl: 'https://fixture.invalid/promoted' },
      error: null,
    });
    const from = jest.fn().mockReturnValue({ createSignedUrl: sign });
    const module = await Test.createTestingModule({
      providers: [
        FilesStorageService,
        { provide: PrismaService, useValue: {} },
        {
          provide: SupabaseService,
          useValue: { getClient: () => ({ storage: { from } }) },
        },
      ],
    }).compile();
    try {
      const service = module.get(FilesStorageService);
      await expect(
        service.getSignedDownloadUrl('tenant-a/file/digest'),
      ).resolves.toBe('https://fixture.invalid/promoted');
      expect(from).toHaveBeenCalledWith('file-promoted');
      from.mockClear();
      await expect(
        service.getSignedDownloadUrl(
          'tenant-a/staging',
          'file.pdf',
          'document',
          'uploads',
        ),
      ).resolves.toBeUndefined();
      expect(from).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });
});
