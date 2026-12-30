import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  signedDocumentUrl,
  releaseDocumentDownload,
} from './document-download.helper';
import { DocumentsUploadService } from './documents-upload.service';

describe('SEC-014 sweep: document routes never mint uploads reads', () => {
  it('refuses stored uploads URLs and direct-upload signing before provider access', async () => {
    const sign = jest.fn();
    sign.mockResolvedValue({
      data: { signedUrl: 'https://fixture.invalid/staging' },
      error: null,
    });
    const publicUrl = jest.fn();
    publicUrl.mockReturnValue({
      data: {
        publicUrl:
          'https://fixture.invalid/object/public/uploads/tenant-a/a.pdf',
      },
    });
    const from = jest.fn().mockReturnValue({
      createSignedUrl: sign,
      upload: jest.fn().mockResolvedValue({ error: null }),
      remove: jest.fn().mockResolvedValue({ error: null }),
      getPublicUrl: publicUrl,
    });
    const receipt = jest.fn();
    const module = await Test.createTestingModule({
      providers: [
        DocumentsUploadService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: async () => ({ tenant_id: 'tenant-a' }) },
            document_access_logs: { create: receipt },
          },
        },
        {
          provide: SupabaseService,
          useValue: { getClient: () => ({ storage: { from } }) },
        },
      ],
    }).compile();
    try {
      const provider = module.get(SupabaseService);
      const url =
        'https://fixture.invalid/object/public/uploads/tenant-a/a.pdf';
      await expect(signedDocumentUrl(provider, url, 'a.pdf')).rejects.toThrow(
        'Document storage reference is invalid',
      );
      await expect(
        releaseDocumentDownload(
          module.get(PrismaService),
          provider,
          { id: 'doc-a', tenant_id: 'tenant-a', file_url: url },
          'user-a',
        ),
      ).rejects.toThrow('Document storage reference is invalid');
      expect(receipt).not.toHaveBeenCalled();
      expect(from).not.toHaveBeenCalled();
      const buffer = Buffer.from('%PDF-1.4\nfixture\n%%EOF');
      await expect(
        module.get(DocumentsUploadService).uploadFile('user-a', {
          originalname: 'a.pdf',
          mimetype: 'application/pdf',
          buffer,
          size: buffer.length,
        }),
      ).rejects.toMatchObject({ code: 'FILE.LIFECYCLE.NOT_USABLE' });
      expect(sign).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });
});
