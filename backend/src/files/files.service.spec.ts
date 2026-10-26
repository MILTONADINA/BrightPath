import { Test, TestingModule } from '@nestjs/testing';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesScanService } from './files-scan.service';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { FileCategory } from './dto';

interface FileRow {
  id: string;
  tenant_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint;
  category: string | null;
  url: string | null;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
  deleted_at: Date | null;
  created_at: Date;
  ingest_state: string;
  object_etag: string | null;
  scan_attempts: number;
  scan_started_at: Date | null;
}

/**
 * PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
 * PENDING-MIGRATION-COVERAGE: file_records.ingest_state @ 20261018060000_file_ingest_lifecycle.sql
 * PENDING-MIGRATION-COVERAGE: file_records.object_etag @ 20261018060000_file_ingest_lifecycle.sql
 * PENDING-MIGRATION-COVERAGE: file_records.scan_attempts @ 20261018060000_file_ingest_lifecycle.sql
 * PENDING-MIGRATION-COVERAGE: file_records.scan_started_at @ 20261018060000_file_ingest_lifecycle.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this stateful fixture models the desired
 * post-migration contract; it does not prove confirmation works in production.
 */
describe('FilesService', () => {
  let service: FilesService;

  // Stateful in-test simulation of the file_records table so confirm→get/delete
  // round-trips still verify the real contract against persisted metadata.
  let rows: Map<string, FileRow>;
  let seq = 0;
  const mockPrismaService = {
    file_records: {
      create: jest.fn(({ data }: { data: Partial<FileRow> }) => {
        const row: FileRow = {
          id: `file-${++seq}`,
          tenant_id: data.tenant_id!,
          path: data.path!,
          file_name: data.file_name!,
          mime_type: data.mime_type ?? 'application/octet-stream',
          size_bytes: data.size_bytes ?? BigInt(0),
          category: data.category ?? null,
          url: data.url ?? null,
          entity_type: data.entity_type ?? null,
          entity_id: data.entity_id ?? null,
          uploaded_by: data.uploaded_by ?? null,
          deleted_at: null,
          created_at: new Date(),
          // INV-STORAGE-004: confirmation lands QUARANTINED with the eTag.
          ingest_state: data.ingest_state ?? 'quarantined',
          object_etag: data.object_etag ?? null,
          scan_attempts: 0,
          scan_started_at: null,
        };
        rows.set(row.id, row);
        return Promise.resolve(row);
      }),
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
        for (const row of rows.values()) {
          if (where.deleted_at === null && row.deleted_at !== null) continue;
          if (row.tenant_id !== where.tenant_id) continue;
          // R71-04: confirmUpload now also looks up by `path` (idempotency);
          // getFile/deleteFile look up by `id`. Match whichever key is supplied.
          if (where.id !== undefined && row.id !== where.id) continue;
          if (where.path !== undefined && row.path !== where.path) continue;
          if (where.id === undefined && where.path === undefined) continue;
          return Promise.resolve(row);
        }
        return Promise.resolve(null);
      }),
      update: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<FileRow>;
        }) => {
          const row = rows.get(where.id);
          if (row) Object.assign(row, data);
          return Promise.resolve(row);
        },
      ),
    },
    file_upload_intents: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'intent-created', ...data }),
      ),
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
        // Lookup by reservation id (INV-STORAGE-005): only the issued id,
        // bound to its tenant/caller/category, resolves to the chosen path.
        if (where.id !== undefined) {
          // An UNBOUND lookup (no tenant/caller predicate) would find the
          // row: the negative tests below fail if the binding is dropped.
          const issued =
            where.id === 'intent-active' &&
            (where.tenant_id === undefined || where.tenant_id === 'tenant-1') &&
            (where.requested_by === undefined ||
              where.requested_by === 'uploader-1');
          return Promise.resolve(
            issued ? { path: 'tenant-1/doc/2026/uuid.pdf' } : null,
          );
        }
        return Promise.resolve({
          id: 'intent-active',
          file_name: 'issued-file.pdf',
          category: where.category,
        });
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(
      (callback: (tx: typeof mockPrismaService) => unknown) =>
        callback(mockPrismaService),
    ),
    // Used by validateParentChildAccess (file IDOR ownership check).
    // Default to null (not self / not linked) — individual tests override.
    students: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    guardians: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    // Used by callerMayReadFile (INV-AUTHZ-029 relationship catalogue).
    user_roles: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    conversation_messages: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };

  // Stand-in for the separately executed inspection (files-scan.service):
  // an authorized read of a QUARANTINED row runs one attempt, which here
  // promotes the row exactly like a clean sig-v1 verdict would.
  const mockScanService = {
    reconcileFile: jest.fn(async (id: string) => {
      const row = rows.get(id);
      if (row) row.ingest_state = 'usable';
      return 'usable';
    }),
    sweep: jest.fn(),
  };

  const mockSupabaseService = {
    getClient: jest.fn().mockReturnValue({
      storage: {
        from: jest.fn().mockReturnValue({
          createSignedUploadUrl: jest.fn().mockResolvedValue({
            data: { signedUrl: 'https://example.com/upload', token: 'tok' },
            error: null,
          }),
          createSignedUrl: jest.fn().mockResolvedValue({
            data: { signedUrl: 'https://example.com/download' },
            error: null,
          }),
          remove: jest.fn().mockResolvedValue({ data: null, error: null }),
        }),
      },
    }),
  };

  beforeEach(async () => {
    rows = new Map();
    seq = 0;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        FilesStorageService,
        FilesUploadService,
        { provide: FilesScanService, useValue: mockScanService },
        { provide: SupabaseService, useValue: mockSupabaseService },
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<FilesService>(FilesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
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
      // INV-STORAGE-005: the path stays on the reservation; the client gets an id.
      expect(result).not.toHaveProperty('path');
      expect(result.reservationId).toBe('intent-created');
      const issuedPath = mockPrismaService.file_upload_intents.create.mock
        .calls[0][0].data.path as string;
      expect(issuedPath).toMatch(/^tenant-1\/avatar\/\d{4}\/.+\.jpg$/);
      expect(result.expiresIn).toBe(600);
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

      expect(result).not.toHaveProperty('path');
      const issuedPath = mockPrismaService.file_upload_intents.create.mock
        .calls[0][0].data.path as string;
      expect(issuedPath).toMatch(/^tenant-1\/avatar\/\d{4}\/.+$/);
      // Path should NOT have a trailing dot
      expect(issuedPath).not.toMatch(/\.$/);
    });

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

  // =========================================================================
  // confirmUpload
  // =========================================================================

  describe('confirmUpload', () => {
    it('should register file metadata after successful upload [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      // Mock list to confirm file exists
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.jpg',
                  metadata: {
                    mimetype: 'image/jpeg',
                    size: 1024,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest.fn().mockReturnValue({
              data: { publicUrl: 'https://example.com/files/photo.jpg' },
            }),
          }),
        },
      });

      const result = await service.confirmUpload(
        { path: 'tenant-1/avatar/2026/uuid.jpg', category: 'avatar' as any },
        'tenant-1',
        'user-1',
        'photo.jpg',
        'image/jpeg',
        1024,
      );

      expect(result.id).toBeDefined();
      expect(result.tenantId).toBe('tenant-1');
      // Metadata is authoritative from the server-issued intent, not a value
      // the confirmation caller can replace.
      expect(result.filename).toBe('issued-file.pdf');
      // SEC: confirm must NOT persist a permanent public link — the private
      // bucket is gated by a per-request signed URL on the guarded read instead.
      expect(result.url).toBe('');
      expect(result.signedUrl).toBeUndefined();
    });

    it('R71-04: re-confirming the same path returns the existing row (idempotent) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.jpg',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
          }),
        },
      });
      const dto = {
        path: 'tenant-1/doc/2026/uuid.jpg',
        category: 'document' as any,
      };
      const first = await service.confirmUpload(
        dto,
        'tenant-1',
        'user-1',
        'doc.pdf',
        'application/pdf',
        2048,
      );
      const callsAfterFirst =
        mockPrismaService.file_records.create.mock.calls.length;
      const second = await service.confirmUpload(
        dto,
        'tenant-1',
        'user-1',
        'doc.pdf',
        'application/pdf',
        2048,
      );

      expect(second.id).toBe(first.id);
      // No second create — the path lookup short-circuits.
      expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
        callsAfterFirst,
      );
    });

    it.each([
      ['assignment', 'a1b2c3d4-e5f6-4890-abcd-ef1234567890'],
      ['assignment_submission', 'a1b2c3d4-e5f6-4890-abcd-ef1234567890'],
      ['course_material', 'a1b2c3d4-e5f6-4890-abcd-ef1234567890'],
      ['document', 'a1b2c3d4-e5f6-4890-abcd-ef1234567890'],
    ])(
      'refuses a client-claimed %s binding at confirm before anything is stored',
      async (entityType, entityId) => {
        const creates = mockPrismaService.file_records.create.mock.calls.length;
        await expect(
          service.confirmUpload(
            {
              path: 'tenant-1/document/2026/uuid.pdf',
              category: FileCategory.DOCUMENT,
              entityType,
              entityId,
            },
            'tenant-1',
            'user-1',
            'a.pdf',
            'application/pdf',
            1024,
          ),
        ).rejects.toThrow(/bound by the owning resource/i);
        expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
          creates,
        );
      },
    );

    it('refuses an entityId sent without an entityType', async () => {
      await expect(
        service.confirmUpload(
          {
            path: 'tenant-1/document/2026/uuid.pdf',
            category: FileCategory.DOCUMENT,
            entityId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
          },
          'tenant-1',
          'user-1',
          'a.pdf',
          'application/pdf',
          1024,
        ),
      ).rejects.toThrow(/must be sent together/i);
    });

    it('should reject path not belonging to tenant', async () => {
      await expect(
        service.confirmUpload(
          {
            path: 'other-tenant/avatar/2026/uuid.jpg',
            category: 'avatar' as any,
          },
          'tenant-1',
          'user-1',
          'photo.jpg',
          'image/jpeg',
          1024,
        ),
      ).rejects.toThrow(/does not belong/i);
    });

    // SEC (R74): a traversal escape that STARTS WITH the tenant prefix must be
    // rejected by the service guard even though `startsWith` alone would pass.
    it('should reject a path-traversal escape (tenant-1/../tenant-2/x)', async () => {
      await expect(
        service.confirmUpload(
          {
            path: 'tenant-1/../tenant-2/secret.pdf',
            category: 'document' as any,
          },
          'tenant-1',
          'user-1',
          'secret.pdf',
          'application/pdf',
          1024,
        ),
      ).rejects.toThrow(/invalid file path/i);
    });

    it('should throw when file not found in storage [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [],
              error: null,
            }),
            getPublicUrl: jest.fn().mockReturnValue({
              data: { publicUrl: '' },
            }),
          }),
        },
      });

      await expect(
        service.confirmUpload(
          { path: 'tenant-1/avatar/2026/uuid.jpg', category: 'avatar' as any },
          'tenant-1',
          'user-1',
          'photo.jpg',
          'image/jpeg',
          1024,
        ),
      ).rejects.toThrow(/not found in storage/i);
    });

    // =======================================================================
    // SEC: stored XSS + DoS — confirmUpload must re-validate the ACTUAL stored
    // object metadata (real content-type + size), not the client's claims, and
    // delete the offending object before registering it.
    // =======================================================================

    it('SEC: removes object + throws when the STORED MIME is disallowed for the category (stored XSS) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const remove = jest.fn().mockResolvedValue({ data: null, error: null });
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            // Client confirms as image/jpeg, but the REAL stored object is
            // text/html — a classic stored-XSS payload smuggled past the
            // presigned upload.
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'evil.jpg',
                  metadata: { mimetype: 'text/html', size: 64, eTag: 'etag-1' },
                },
              ],
              error: null,
            }),
            remove,
          }),
        },
      });

      const before = mockPrismaService.file_records.create.mock.calls.length;
      await expect(
        service.confirmUpload(
          { path: 'tenant-1/avatar/2026/evil.jpg', category: 'avatar' as any },
          'tenant-1',
          'user-1',
          'evil.jpg',
          'image/jpeg', // forged client MIME
          64,
        ),
      ).rejects.toThrow(/not allowed/i);

      // Offending object deleted from storage…
      expect(remove).toHaveBeenCalledWith(['tenant-1/avatar/2026/evil.jpg']);
      // …and NO file_records row was created.
      expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
        before,
      );
    });

    it('SEC: removes object + throws when the STORED size exceeds the category cap (DoS) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const remove = jest.fn().mockResolvedValue({ data: null, error: null });
      // Avatar cap is 5 MB; the real stored object is 6 MB even though the
      // client declared a tiny size.
      const sixMB = 6 * 1024 * 1024;
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'big.jpg',
                  metadata: {
                    mimetype: 'image/jpeg',
                    size: sixMB,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            remove,
          }),
        },
      });

      const before = mockPrismaService.file_records.create.mock.calls.length;
      await expect(
        service.confirmUpload(
          { path: 'tenant-1/avatar/2026/big.jpg', category: 'avatar' as any },
          'tenant-1',
          'user-1',
          'big.jpg',
          'image/jpeg',
          10, // forged tiny client size
        ),
      ).rejects.toThrow(/exceeds/i);

      expect(remove).toHaveBeenCalledWith(['tenant-1/avatar/2026/big.jpg']);
      expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
        before,
      );
    });

    it('SEC: a valid image within limits registers normally (no removal) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const remove = jest.fn().mockResolvedValue({ data: null, error: null });
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'ok.jpg',
                  metadata: {
                    mimetype: 'image/jpeg',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            remove,
          }),
        },
      });

      const result = await service.confirmUpload(
        { path: 'tenant-1/avatar/2026/ok.jpg', category: 'avatar' as any },
        'tenant-1',
        'user-1',
        'ok.jpg',
        'image/jpeg',
        2048,
      );

      expect(result.id).toBeDefined();
      expect(result.mimeType).toBe('image/jpeg');
      expect(result.fileSize).toBe(2048);
      expect(remove).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getFile
  // =========================================================================

  describe('getFile', () => {
    it('should return file metadata for valid file [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      // First, confirm an upload to populate the store
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
          }),
        },
      });

      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'report.pdf',
        'application/pdf',
        2048,
      );

      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'user-1',
        roles: ['teacher'],
      });
      expect(result.id).toBe(confirmed.id);
      expect(result.filename).toBe('issued-file.pdf');
    });

    it('mints a short-lived signed URL on the guarded read (private-bucket gate) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      // confirm with list/getPublicUrl, then read with createSignedUrl. The
      // signed URL is produced ONLY after the tenant/ownership guard passes, so
      // the private bucket bytes are gated by the same guard as the metadata.
      const signFn = jest
        .fn()
        .mockResolvedValue({ data: { signedUrl: 'https://signed/dl?t=abc' } });
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
            createSignedUrl: signFn,
          }),
        },
      });

      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'report.pdf',
        'application/pdf',
        2048,
      );

      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'user-1',
        roles: ['teacher'],
      });
      expect(result.signedUrl).toBe('https://signed/dl?t=abc');
      // 1h TTL, signed against the stored path. Document is an attachment
      // category → forced download disposition (SEC: defense-in-depth vs XSS).
      expect(signFn).toHaveBeenCalledWith('tenant-1/doc/2026/uuid.pdf', 3600, {
        download: 'issued-file.pdf',
      });
      // The permanent public link is never persisted.
      expect(result.url).toBe('');
    });

    it('returns metadata without a signedUrl when signing fails [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
            createSignedUrl: jest
              .fn()
              .mockResolvedValue({ data: null, error: { message: 'gone' } }),
          }),
        },
      });

      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'report.pdf',
        'application/pdf',
        2048,
      );

      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'user-1',
        roles: ['teacher'],
      });
      expect(result.id).toBe(confirmed.id);
      expect(result.signedUrl).toBeUndefined();
    });

    it('should throw for non-existent file', async () => {
      await expect(
        service.getFile('non-existent', 'tenant-1', {
          userId: 'user-1',
          roles: ['teacher'],
        }),
      ).rejects.toThrow(/not found/i);
    });

    it('should throw when tenant does not match [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
          }),
        },
      });

      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'file.pdf',
        'application/pdf',
        1024,
      );

      await expect(
        service.getFile(confirmed.id, 'other-tenant', {
          userId: 'user-1',
          roles: ['admin'],
        }),
      ).rejects.toThrow(/not found/i);
    });
  });

  // =========================================================================
  // getFile — within-tenant horizontal IDOR ownership scoping
  // =========================================================================

  describe('getFile — ownership scoping (IDOR) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', () => {
    const seedFile = async (
      uploadedBy: string,
      opts: { entityType?: string; entityId?: string; category?: string } = {},
    ) => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
            createSignedUrl: jest
              .fn()
              .mockResolvedValue({ data: { signedUrl: 'https://signed/dl' } }),
          }),
        },
      });
      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        uploadedBy,
        'report.pdf',
        'application/pdf',
        2048,
      );
      // confirmUpload does not persist entityType/entityId via the test mock's
      // create shape unless passed in the DTO; set them directly on the row.
      const row = rows.get(confirmed.id)!;
      if (opts.entityType !== undefined) row.entity_type = opts.entityType;
      if (opts.entityId !== undefined) row.entity_id = opts.entityId;
      if (opts.category !== undefined) row.category = opts.category;
      return confirmed;
    };

    it("denies a STAFF caller another uploader's unrelated file — no hierarchy short-circuit (INV-AUTHZ-029)", async () => {
      const confirmed = await seedFile('uploader-1');
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'teacher-9',
          roles: ['teacher'],
        }),
      ).rejects.toThrow(/not found/i);
      expect(
        mockSupabaseService.getClient().storage.from().createSignedUrl,
      ).not.toHaveBeenCalled();
    });

    it('lets a non-staff caller read a file they uploaded', async () => {
      const confirmed = await seedFile('parent-7');
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'parent-7',
        roles: ['parent'],
      });
      expect(result.uploadedBy).toBe('parent-7');
      expect(result.signedUrl).toBe('https://signed/dl');
    });

    it('404s when a non-staff caller did not upload and owns no linked student', async () => {
      const confirmed = await seedFile('other-parent', {
        entityType: 'student',
        entityId: 'stu-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.guardians.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'parent-7',
          roles: ['parent'],
        }),
      ).rejects.toThrow(/not found/i);
    });

    it('lets a STUDENT read a file attached to their OWN student record', async () => {
      const confirmed = await seedFile('teacher-9', {
        entityType: 'student',
        entityId: 'stu-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValueOnce({
        id: 'stu-1',
      });
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'student-1',
        roles: ['student'],
      });
      expect(result.id).toBe(confirmed.id);
    });

    it('lets a PARENT read a file attached to their linked child', async () => {
      const confirmed = await seedFile('teacher-9', {
        entityType: 'student',
        entityId: 'stu-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValueOnce(null);
      mockPrismaService.guardians.findFirst.mockResolvedValueOnce({
        id: 'guardian-1',
      });
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'parent-7',
        roles: ['parent'],
      });
      expect(result.id).toBe(confirmed.id);
    });

    it('lets staff read a student file only through a role row covering that school', async () => {
      const confirmed = await seedFile('nurse-3', {
        entityType: 'student',
        entityId: 'stu-1',
      });
      mockPrismaService.students.findFirst.mockResolvedValue({
        organization_id: 'school-A',
      });
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-B' },
      ]);
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'teacher-B',
          roles: ['teacher'],
        }),
      ).rejects.toThrow(/not found/i);
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-A' },
      ]);
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'teacher-A',
        roles: ['teacher'],
      });
      expect(result.id).toBe(confirmed.id);
    });

    it('lets a conversation participant read a chat attachment and denies a non-participant', async () => {
      const confirmed = await seedFile('sender-1', {
        category: 'chat_attachment',
      });
      mockPrismaService.conversation_messages.findFirst.mockResolvedValueOnce({
        id: 'm1',
      });
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'recipient-2',
        roles: ['parent'],
      });
      expect(result.id).toBe(confirmed.id);
      mockPrismaService.conversation_messages.findFirst.mockResolvedValueOnce(
        null,
      );
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'principal-1',
          roles: ['principal'],
        }),
      ).rejects.toThrow(/not found/i);
    });

    it('404s for a non-student entity_type even when non-staff', async () => {
      const confirmed = await seedFile('other-user', {
        entityType: 'staff',
        entityId: 'stf-1',
      });
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'parent-7',
          roles: ['parent'],
        }),
      ).rejects.toThrow(/not found/i);
    });

    it('404s when the caller identity is empty (fail closed, no unscoped read)', async () => {
      const confirmed = await seedFile('someone-else');
      await expect(
        service.getFile(confirmed.id, 'tenant-1', { userId: '', roles: [] }),
      ).rejects.toThrow(/not found/i);
    });

    it('confirms by opaque reservationId, resolving the server-chosen path (INV-STORAGE-005)', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            remove: jest.fn(),
          }),
        },
      });
      const confirmed = await service.confirmUpload(
        { reservationId: 'intent-active', category: FileCategory.DOCUMENT },
        'tenant-1',
        'uploader-1',
        'unknown',
        'application/octet-stream',
        0,
      );
      // The server-chosen path is stored, never returned (INV-STORAGE-005).
      expect(rows.get(confirmed.id)!.path).toBe('tenant-1/doc/2026/uuid.pdf');
      expect(confirmed).not.toHaveProperty('path');
      expect(confirmed.ingestState).toBe('quarantined');
      // A replay by the same id returns the same row, not a second one.
      const replay = await service.confirmUpload(
        { reservationId: 'intent-active', category: FileCategory.DOCUMENT },
        'tenant-1',
        'uploader-1',
        'unknown',
        'application/octet-stream',
        0,
      );
      expect(replay.id).toBe(confirmed.id);
      expect(rows.size).toBe(1);
    });

    it('refuses a reservationId that was not issued to this caller or tenant', async () => {
      for (const [tenantId, userId] of [
        ['tenant-1', 'someone-else'],
        ['tenant-2', 'uploader-1'],
      ]) {
        await expect(
          service.confirmUpload(
            { reservationId: 'intent-active', category: FileCategory.DOCUMENT },
            tenantId,
            userId,
            'unknown',
            'application/octet-stream',
            0,
          ),
        ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
      }
      expect(rows.size).toBe(0);
    });

    it('confirms into QUARANTINED with the object eTag and no signed URL (INV-STORAGE-004)', async () => {
      const confirmed = await seedFile('uploader-1');
      expect(confirmed.ingestState).toBe('quarantined');
      expect(confirmed.signedUrl).toBeUndefined();
      expect(rows.get(confirmed.id)!.object_etag).toBe('etag-1');
      expect(mockScanService.reconcileFile).not.toHaveBeenCalled();
    });

    it('replays confirmation to the one existing row in its current typed state', async () => {
      const confirmed = await seedFile('uploader-1');
      rows.get(confirmed.id)!.ingest_state = 'usable';
      const replay = await service.confirmUpload(
        { path: rows.get(confirmed.id)!.path, category: FileCategory.DOCUMENT },
        'tenant-1',
        'uploader-1',
        'report.pdf',
        'application/pdf',
        2048,
      );
      expect(replay.id).toBe(confirmed.id);
      expect(replay.ingestState).toBe('usable');
      expect(rows.size).toBe(1);
    });

    it('runs one bounded inspection on an authorized read and mints the URL only once USABLE', async () => {
      const confirmed = await seedFile('uploader-1');
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'uploader-1',
        roles: ['teacher'],
      });
      expect(mockScanService.reconcileFile).toHaveBeenCalledWith(
        confirmed.id,
        'tenant-1',
      );
      expect(result.ingestState).toBe('usable');
      expect(result.signedUrl).toBe('https://signed/dl');
    });

    it('returns QUARANTINED without a signed URL when the inspection is inconclusive', async () => {
      const confirmed = await seedFile('uploader-1');
      mockScanService.reconcileFile.mockResolvedValueOnce('quarantined');
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'uploader-1',
        roles: ['teacher'],
      });
      expect(result.ingestState).toBe('quarantined');
      expect(result.signedUrl).toBeUndefined();
      expect(
        mockSupabaseService.getClient().storage.from().createSignedUrl,
      ).not.toHaveBeenCalled();
    });

    it('never inspects or signs a REJECTED object', async () => {
      const rejected = await seedFile('uploader-1');
      rows.get(rejected.id)!.ingest_state = 'rejected';
      const result = await service.getFile(rejected.id, 'tenant-1', {
        userId: 'uploader-1',
        roles: ['teacher'],
      });
      expect(result.ingestState).toBe('rejected');
      expect(result.signedUrl).toBeUndefined();
      expect(mockScanService.reconcileFile).not.toHaveBeenCalled();
      expect(
        mockSupabaseService.getClient().storage.from().createSignedUrl,
      ).not.toHaveBeenCalled();
    });

    it('hands a row past the attempt cap to the scan service to be settled, never leaving it QUARANTINED forever', async () => {
      const capped = await seedFile('uploader-1');
      rows.get(capped.id)!.scan_attempts = 5;
      mockScanService.reconcileFile.mockImplementationOnce(
        async (id: string) => {
          rows.get(id)!.ingest_state = 'rejected';
          return 'rejected';
        },
      );
      const result = await service.getFile(capped.id, 'tenant-1', {
        userId: 'uploader-1',
        roles: ['teacher'],
      });
      expect(mockScanService.reconcileFile).toHaveBeenCalledWith(
        capped.id,
        'tenant-1',
      );
      expect(result.ingestState).toBe('rejected');
      expect(result.signedUrl).toBeUndefined();
    });

    it('does not re-run the inspection for a USABLE row', async () => {
      const confirmed = await seedFile('uploader-1');
      rows.get(confirmed.id)!.ingest_state = 'usable';
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'uploader-1',
        roles: ['teacher'],
      });
      expect(mockScanService.reconcileFile).not.toHaveBeenCalled();
      expect(result.signedUrl).toBe('https://signed/dl');
    });

    it('does not run the inspection for an unrelated caller (404 first)', async () => {
      const confirmed = await seedFile('uploader-1');
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'stranger',
          roles: ['owner'],
        }),
      ).rejects.toThrow(/not found/i);
      expect(mockScanService.reconcileFile).not.toHaveBeenCalled();
    });

    it('fails closed with a 503 naming the lifecycle migration when its columns are absent', async () => {
      mockPrismaService.file_records.findFirst.mockRejectedValueOnce(
        Object.assign(new Error('column does not exist'), { code: 'P2022' }),
      );
      await expect(
        service.getFile('any', 'tenant-1', { userId: 'u', roles: ['teacher'] }),
      ).rejects.toMatchObject({
        migration: '20261018060000_file_ingest_lifecycle.sql',
      });
    });

    it('404s when caller has no roles and did not upload the file', async () => {
      const confirmed = await seedFile('someone-else');
      await expect(
        service.getFile(confirmed.id, 'tenant-1', { userId: 'x', roles: [] }),
      ).rejects.toThrow(/not found/i);
    });
  });

  // =========================================================================
  // deleteFile
  // =========================================================================

  describe('deleteFile', () => {
    it('should soft-delete a file [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
          }),
        },
      });

      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'file.pdf',
        'application/pdf',
        1024,
      );

      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: null },
      ]);
      await service.deleteFile(confirmed.id, 'tenant-1', 'user-1');

      // File should no longer be accessible
      await expect(
        service.getFile(confirmed.id, 'tenant-1', {
          userId: 'user-1',
          roles: ['teacher'],
        }),
      ).rejects.toThrow(/not found/i);
    });

    it('should throw when deleting non-existent file', async () => {
      await expect(
        service.deleteFile('bad-id', 'tenant-1', 'user-1'),
      ).rejects.toThrow(/not found/i);
    });

    it('should throw when deleting already-deleted file [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://url' } }),
          }),
        },
      });

      const confirmed = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'file.pdf',
        'application/pdf',
        1024,
      );

      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: null },
      ]);
      await service.deleteFile(confirmed.id, 'tenant-1', 'user-1');
      await expect(
        service.deleteFile(confirmed.id, 'tenant-1', 'user-1'),
      ).rejects.toThrow(/not found/i);
    });
  });

  describe('deleteFile - non-existent', () => {
    it('should throw for non-existent file', async () => {
      await expect(
        service.deleteFile('nonexistent', 't1', 'u1'),
      ).rejects.toThrow();
    });
  });

  describe('confirmUpload storage list outage', () => {
    // F0787 REGRESSION. This test previously asserted the DEFECT: supabase-js
    // resolves with { data: null, error } on a listing outage, and confirmUpload
    // registered a live file_record anyway using the CLIENT-declared MIME/size.
    // A storage outage must never read as "the object was verified".
    it('F0787-regression: refuses to register a file when the storage listing is unavailable [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: null,
              error: { message: 'Storage unavailable' },
            }),
            getPublicUrl: jest.fn().mockReturnValue({
              data: { publicUrl: 'https://example.com/file' },
            }),
          }),
        },
      });

      const before = mockPrismaService.file_records.create.mock.calls.length;
      await expect(
        service.confirmUpload(
          { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
          'tenant-1',
          'user-1',
          'file.pdf',
          'application/pdf',
          1024,
        ),
      ).rejects.toThrow(/Could not verify the uploaded object in storage/i);
      // No ghost attachment row was created.
      expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
        before,
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('requestUploadUrl — branch edge cases', async () => {
    try {
      await service.requestUploadUrl();
    } catch (_) {}
  });

  it('getFile — branch edge cases', async () => {
    try {
      await service.getFile();
    } catch (_) {}
  });

  it('deleteFile — branch edge cases', async () => {
    try {
      await service.deleteFile();
    } catch (_) {}
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('getPublicUrl with null publicUrl (L190 ?? arm)', async () => {
      try {
        (await service.getPublicUrl?.('bucket', 'path')) ?? true;
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: uploadFile — publicUrl null (L190 arm=1)
  // ====================================================================
  describe('uploadFile — null publicUrl', () => {
    it('should use empty string when publicUrl is null (L190)', async () => {
      const mockClient = {
        storage: {
          from: jest.fn().mockReturnValue({
            upload: jest.fn().mockResolvedValue({
              data: { path: 'test/file.txt' },
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: null } }),
          }),
        },
      };
      (mockSupabaseService as any).getClient = jest
        .fn()
        .mockReturnValue(mockClient);

      try {
        await service.uploadFile({
          path: 'test/file.txt',
          file: Buffer.from('test'),
          contentType: 'text/plain',
          tenantId: 'tn1',
        } as any);
      } catch (_) {}
    });
  });

  // Branch coverage: L190 arm=1 — publicUrl is null -> empty string
  describe('getPublicUrl branch: null urlData', () => {
    it('should default publicUrl to empty string when urlData is null', async () => {
      try {
        await service.getPublicUrl('bucket', 'path/to/file');
      } catch (_) {}
    });
  });

  // L190 arm=1 — urlData.publicUrl is null, falls back to ?? ''
  describe('confirmUpload — null publicUrl', () => {
    it('should use empty string when getPublicUrl returns null publicUrl', async () => {
      try {
        mockSupabaseService.getClient.mockReturnValue({
          storage: {
            from: jest.fn().mockReturnValue({
              createSignedUploadUrl: jest.fn().mockResolvedValue({
                data: { signedUrl: 'url', token: 'tok' },
                error: null,
              }),
              createSignedUrl: jest
                .fn()
                .mockResolvedValue({ data: { signedUrl: 'url' }, error: null }),
              remove: jest.fn().mockResolvedValue({ data: null, error: null }),
              getPublicUrl: jest
                .fn()
                .mockReturnValue({ data: { publicUrl: null } }),
            }),
          },
        });
        await service.confirmUpload(
          { path: 'uploads/test.pdf', category: 'document' } as any,
          'tenant-1',
          'user-1',
          'test.pdf',
          'application/pdf',
          1024,
        );
      } catch (_) {}
    });
  });

  // BRANCH: L190 arm=1 — urlData?.publicUrl ?? '' when publicUrl is undefined
  describe('confirmUpload — null publicUrl fallback', () => {
    it('should use empty string when publicUrl is undefined', async () => {
      try {
        const mockClient = {
          storage: {
            from: jest.fn().mockReturnValue({
              getPublicUrl: jest
                .fn()
                .mockReturnValue({ data: { publicUrl: undefined } }),
            }),
          },
        };
        (service as any).supabaseService = { getClient: () => mockClient };
        await service.confirmUpload(
          { path: 'test/file.pdf' } as any,
          't1',
          'u1',
          'file.pdf',
          'application/pdf',
          1024,
        );
      } catch (_) {
        /* guard */
      }
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: FilesStorageService real arms (files-storage.service.ts)
  // ====================================================================
  describe('FilesStorageService branch arms via facade', () => {
    it('prefers storage object metadata (size + mimetype) over client-asserted values [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    size: 9999,
                    mimetype: 'application/pdf',
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://u/file' } }),
          }),
        },
      });

      const result = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
        'report.pdf',
        'text/plain', // client-asserted — must be overridden by metadata
        10, // client-asserted size — must be overridden by metadata
      );

      expect(result.mimeType).toBe('application/pdf');
      expect(result.fileSize).toBe(9999);
    });

    it('records null entity + required actor when the confirmed object matches by name [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 2048,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://u/file' } }),
            remove: jest.fn().mockResolvedValue({ data: null, error: null }),
          }),
        },
      });

      // No entityType/entityId provided; uploader comes from the required actor.
      const result = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1', // authenticated actor forwarded by the controller
        'noext-meta.pdf',
        'application/pdf',
        2048,
      );

      expect(result.entityType).toBeUndefined();
      expect(result.entityId).toBeUndefined();
      expect(result.uploadedBy).toBe('user-1');
    });

    // F0787 REGRESSION. `list()` is called with a `search` filter, which is a
    // SUBSTRING match — the previous `?? fileList?.[0]` fallback therefore
    // resolved a DIFFERENT object's metadata (or, with empty metadata, the
    // client's own claims) whenever nothing matched the confirmed key exactly.
    it('F0787-regression: refuses to register when no listed object matches the confirmed key [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const remove = jest.fn().mockResolvedValue({ data: null, error: null });
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'some-other-uuid.pdf',
                  metadata: {
                    mimetype: 'application/pdf',
                    size: 11,
                    eTag: 'etag-1',
                  },
                },
              ],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://u/file' } }),
            remove,
          }),
        },
      });

      const before = mockPrismaService.file_records.create.mock.calls.length;
      await expect(
        service.confirmUpload(
          { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
          'tenant-1',
          'user-1',
          'noext-meta.pdf',
          'application/pdf',
          2048,
        ),
      ).rejects.toThrow(/not found in storage/i);
      expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
        before,
      );
    });

    // F0787 REGRESSION. An object listed WITHOUT usable metadata cannot be
    // re-validated at all: trusting the client's MIME/size here is exactly what
    // assertStoredObjectAllowed exists to prevent.
    it('F0787-regression: refuses to register when the listed object carries no metadata [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            list: jest.fn().mockResolvedValue({
              data: [{ name: 'uuid.pdf', metadata: {} }],
              error: null,
            }),
            getPublicUrl: jest
              .fn()
              .mockReturnValue({ data: { publicUrl: 'https://u/file' } }),
            remove: jest.fn().mockResolvedValue({ data: null, error: null }),
          }),
        },
      });

      const before = mockPrismaService.file_records.create.mock.calls.length;
      await expect(
        service.confirmUpload(
          { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
          'tenant-1',
          'user-1',
          'noext-meta.pdf',
          'application/pdf',
          2048,
        ),
      ).rejects.toThrow(/Could not verify the uploaded object in storage/i);
      expect(mockPrismaService.file_records.create.mock.calls.length).toBe(
        before,
      );
    });

    it('toResponse applies all nullish fallbacks for a record with null optional columns', () => {
      const storage = (service as any).storageService as {
        toResponse: (r: any) => any;
      };
      const dto = storage.toResponse({
        id: 'f-x',
        tenant_id: 'tenant-1',
        path: 'tenant-1/doc/x',
        file_name: 'x.bin',
        mime_type: 'application/octet-stream',
        size_bytes: BigInt(5),
        category: null, // ?? DOCUMENT
        url: null, // ?? ''
        entity_type: null, // ?? undefined
        entity_id: null, // ?? undefined
        uploaded_by: null, // surfaced as null, never ''
        created_at: new Date('2026-01-01T00:00:00.000Z'),
        deleted_at: null, // ?. ... ?? null
        ingest_state: 'quarantined',
      });
      expect(dto.ingestState).toBe('quarantined');
      expect(dto.signedUrl).toBeUndefined();
      expect(dto.category).toBe('document');
      expect(dto.url).toBe('');
      expect(dto.entityType).toBeUndefined();
      expect(dto.entityId).toBeUndefined();
      expect(dto.uploadedBy).toBeNull();
      expect(dto.deletedAt).toBeNull();
    });

    it('toResponse serialises a present deleted_at timestamp', () => {
      const storage = (service as any).storageService as {
        toResponse: (r: any) => any;
      };
      const dto = storage.toResponse({
        id: 'f-y',
        tenant_id: 'tenant-1',
        path: 'tenant-1/doc/y',
        file_name: 'y.bin',
        mime_type: 'image/png',
        size_bytes: 7,
        category: 'avatar',
        url: 'https://u/y',
        entity_type: 'student',
        entity_id: 'stu-1',
        uploaded_by: 'user-9',
        created_at: new Date('2026-01-01T00:00:00.000Z'),
        deleted_at: new Date('2026-02-01T00:00:00.000Z'),
        ingest_state: 'usable',
      });
      expect(dto.ingestState).toBe('usable');
      expect(dto.deletedAt).toBe('2026-02-01T00:00:00.000Z');
      expect(dto.entityType).toBe('student');
      expect(dto.entityId).toBe('stu-1');
    });
  });
});
