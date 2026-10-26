import { Test, TestingModule } from '@nestjs/testing';
import { FilesUploadService } from './files-upload.service';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from './dto';

/**
 * PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma delegate models the desired
 * post-migration contract; it does not prove upload-url works in production.
 */
describe('FilesUploadService', () => {
  let service: FilesUploadService;

  const mockSupabaseService = {
    getClient: jest.fn().mockReturnValue({
      storage: {
        from: jest.fn().mockReturnValue({
          createSignedUploadUrl: jest.fn().mockResolvedValue({
            data: { signedUrl: 'https://example.com/upload', token: 'tok' },
            error: null,
          }),
        }),
      },
    }),
  };
  const createIntent = jest.fn().mockResolvedValue({ id: 'intent-issued' });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesUploadService,
        { provide: SupabaseService, useValue: mockSupabaseService },
        {
          provide: PrismaService,
          useValue: { file_upload_intents: { create: createIntent } },
        },
      ],
    }).compile();

    service = module.get<FilesUploadService>(FilesUploadService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    mockSupabaseService.getClient.mockReturnValue({
      storage: {
        from: jest.fn().mockReturnValue({
          createSignedUploadUrl: jest.fn().mockResolvedValue({
            data: { signedUrl: 'https://example.com/upload', token: 'tok' },
            error: null,
          }),
        }),
      },
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // =========================================================================
  // requestUploadUrl
  // =========================================================================

  describe('requestUploadUrl', () => {
    it('should return a presigned upload URL for a valid request [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const result = await service.requestUploadUrl(
        {
          filename: 'photo.jpg',
          mimeType: 'image/jpeg',
          fileSize: 1024,
          category: 'avatar' as any,
        },
        'tenant-1',
        'user-issued-1',
      );

      expect(result.uploadUrl).toBe('https://example.com/upload');
      // INV-STORAGE-005: the provider path is persisted on the intent and
      // never returned to the client.
      expect(result).not.toHaveProperty('path');
      const issuedPath = createIntent.mock.calls[0][0].data.path as string;
      expect(issuedPath).toMatch(/^tenant-1\/avatar\/\d{4}\/.+\.jpg$/);
      expect(result.expiresIn).toBe(600);
      // INV-STORAGE-005: the opaque handle is the created intent's id.
      expect(result.reservationId).toBe(
        (await createIntent.mock.results[0].value).id,
      );
      expect(createIntent).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          requested_by: 'user-issued-1',
          path: issuedPath,
          file_name: 'photo.jpg',
          category: 'avatar',
          expires_at: expect.any(Date),
        }),
      });
    });

    it('should reject file exceeding category size limit', async () => {
      await expect(
        service.requestUploadUrl(
          {
            filename: 'huge.jpg',
            mimeType: 'image/jpeg',
            fileSize: 10 * 1024 * 1024, // 10MB exceeds avatar limit of 5MB
            category: 'avatar' as any,
          },
          'tenant-1',
          'user-issued-1',
        ),
      ).rejects.toThrow(/exceeds/i);
    });

    it('should reject disallowed MIME type for category', async () => {
      await expect(
        service.requestUploadUrl(
          {
            filename: 'hack.exe',
            mimeType: 'application/x-msdownload',
            fileSize: 1024,
            category: 'avatar' as any,
          },
          'tenant-1',
          'user-issued-1',
        ),
      ).rejects.toThrow(/not allowed/i);
    });

    it('should handle files with no extension [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const result = await service.requestUploadUrl(
        {
          filename: 'noext',
          mimeType: 'image/jpeg',
          fileSize: 1024,
          category: 'avatar' as any,
        },
        'tenant-1',
        'user-issued-1',
      );

      const issuedPath = createIntent.mock.calls[0][0].data.path as string;
      expect(issuedPath).toMatch(/^tenant-1\/avatar\/\d{4}\/.+$/);
      // Path should NOT have a trailing dot
      expect(issuedPath).not.toMatch(/\.$/);
      expect(result).not.toHaveProperty('path');
    });

    it('should handle filename ending with a dot (empty extension) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const result = await service.requestUploadUrl(
        {
          filename: 'trailingdot.',
          mimeType: 'image/jpeg',
          fileSize: 1024,
          category: 'avatar' as any,
        },
        'tenant-1',
        'user-issued-1',
      );

      const issuedPath = createIntent.mock.calls[0][0].data.path as string;
      expect(issuedPath).not.toMatch(/\.$/);
      expect(result).not.toHaveProperty('path');
    });

    // INV-STORAGE-007: the client name is display metadata; the key is
    // server-chosen and carries at most an ASCII-alphanumeric extension.
    it.each([
      ['Essay (1).pdf', 'Essay (1).pdf', '.pdf'],
      ["John's essay.DOCX", "John's essay.DOCX", '.docx'],
      ['ጽሑፍ.pdf', 'ጽሑፍ.pdf', '.pdf'],
      ['evil\u202Efdp.pdf', 'evilfdp.pdf', '.pdf'],
      ['notes.p df', 'notes.p df', ''],
      ['  ...  ', 'file', ''],
    ])(
      'records %p as the display name %p with a server-chosen key [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]',
      async (filename, displayName, extension) => {
        await service.requestUploadUrl(
          {
            filename,
            mimeType: 'application/pdf',
            fileSize: 1024,
            category: FileCategory.ASSIGNMENT,
          },
          'tenant-1',
          'user-issued-1',
        );

        const data = createIntent.mock.calls[0][0].data;
        expect(data.file_name).toBe(displayName);
        const ext = extension.replace('.', '\\.');
        expect(data.path).toMatch(
          new RegExp(
            `^tenant-1/assignment/\\d{4}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}${ext}$`,
          ),
        );
      },
    );

    it('should throw when Supabase storage fails', async () => {
      mockSupabaseService.getClient.mockReturnValueOnce({
        storage: {
          from: jest.fn().mockReturnValue({
            createSignedUploadUrl: jest.fn().mockResolvedValue({
              data: null,
              error: { message: 'Storage unavailable' },
            }),
          }),
        },
      });

      await expect(
        service.requestUploadUrl(
          {
            filename: 'photo.jpg',
            mimeType: 'image/jpeg',
            fileSize: 1024,
            category: 'avatar' as any,
          },
          'tenant-1',
          'user-issued-1',
        ),
      ).rejects.toThrow(/upload URL/i);
    });
  });
});
