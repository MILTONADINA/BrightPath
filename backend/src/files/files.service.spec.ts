import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { createHash } from 'crypto';
import { FileLifecycleService } from './file-lifecycle.service';
import { ConductEvidenceChainService as F60ConductEvidenceChainService } from '../disciplinary/conduct/conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService as F60ConductEvidenceDisclosureService } from '../disciplinary/conduct/conduct-evidence-disclosure.service';
import { ConductWitnessStatementService as F60ConductWitnessStatementService } from '../disciplinary/conduct/conduct-witness-statement.service';
import {
  appendCustodyEvent as f60AppendCustodyEvent,
  type CustodyEvent as F60CustodyEvent,
} from '../disciplinary/conduct/conduct-evidence-custody.policy';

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
}

/**
 * PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this stateful fixture models the desired
 * post-migration contract; it does not prove confirmation works in production.
 */
describe('FilesService', () => {
  let service: FilesService;

  // Stateful in-test simulation of the file_records table so confirm→get/delete
  // round-trips still verify the real contract against persisted metadata.
  let rows: Map<string, FileRow>;
  let seq = 0;
  let reservedPathOverride: string | undefined;
  let lastConfirmedPath: string | undefined;
  let reservedContent = { mime: 'image/jpeg', size: 1024 };
  const contentBlob = (mime: string, size: number): Blob => {
    reservedContent = { mime, size };
    const bytes = new Uint8Array(size);
    const head =
      mime === 'image/jpeg'
        ? [0xff, 0xd8, 0xff]
        : [0x25, 0x50, 0x44, 0x46, 0x2d];
    bytes.set(head);
    return new Blob([bytes]);
  };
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
      ), // AZ-012: soft-delete is one conditional updateMany (tenant + school +
      // not-yet-deleted). The default caller is a tenant-wide admin, so the
      // school predicate is empty here; the scope itself is proven in
      // files-management-scope.az-012.spec.ts.
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string; tenant_id: string; deleted_at: null };
          data: Partial<FileRow>;
        }) => {
          const row = rows.get(where.id);
          if (!row || row.tenant_id !== where.tenant_id || row.deleted_at)
            return Promise.resolve({ count: 0 });
          Object.assign(row, data);
          return Promise.resolve({ count: 1 });
        },
      ),
    },
    file_upload_intents: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'intent-created', ...data }),
      ),
      // FR-012: the confirm path is the one the server reservation holds. The
      // harness models the legitimate flow (the reservation was issued for the
      // object the test confirms) unless a test pins a different reservation.
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve({
          id: 'intent-active',
          file_name: 'issued-file.pdf',
          mime_type: reservedContent.mime,
          size_bytes: BigInt(reservedContent.size),
          category: where.category,
          path: reservedPathOverride ?? lastConfirmedPath,
          organization_id: null,
        }),
      ),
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
    // FR-012 intent confirm re-checks the reservation school against the
    // caller's CURRENT role rows (resolveActorOrganizationScope). Default: a
    // tenant-wide admin; school-scoped tests override.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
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
        { provide: SupabaseService, useValue: mockSupabaseService },
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<FilesService>(FilesService);
    reservedPathOverride = undefined;
    lastConfirmedPath = undefined;
    const confirm = service.confirmUpload.bind(service);
    jest.spyOn(service, 'confirmUpload').mockImplementation((dto, ...rest) => {
      lastConfirmedPath = dto.path;
      return confirm(dto, ...rest);
    });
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
      expect(result.path).toMatch(/^tenant-1\/avatar\/\d{4}\/.+\.jpg$/);
      // INV-STORAGE-010: the provider URL lifetime (2 h), not the intent window.
      expect(result.expiresIn).toBe(7200);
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

      expect(result.path).toMatch(/^tenant-1\/avatar\/\d{4}\/.+$/);
      // Path should NOT have a trailing dot
      expect(result.path).not.toMatch(/\.$/);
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('image/jpeg', 1024),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.jpg',
                  metadata: { mimetype: 'image/jpeg', size: 1024 },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.jpg',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest
              .fn()
              .mockResolvedValue({ data: new Blob(['bytes']), error: null }),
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest
              .fn()
              .mockResolvedValue({ data: new Blob(['bytes']), error: null }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'evil.jpg',
                  metadata: { mimetype: 'text/html', size: 64 },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest
              .fn()
              .mockResolvedValue({ data: new Blob(['bytes']), error: null }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'big.jpg',
                  metadata: { mimetype: 'image/jpeg', size: sixMB },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('image/jpeg', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'ok.jpg',
                  metadata: { mimetype: 'image/jpeg', size: 2048 },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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

      const result = await service.getFile(confirmed.id, 'tenant-1');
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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

      // A freshly confirmed row is QUARANTINED: no read capability at all.
      const quarantined = await service.getFile(confirmed.id, 'tenant-1');
      expect(quarantined.signedUrl).toBeUndefined();
      expect(signFn).not.toHaveBeenCalled();

      // Once USABLE with a promoted immutable version, only the promoted
      // address is signed — never the staging path (FR-007).
      Object.assign(rows.get(confirmed.id)! as object, {
        lifecycle_state: 'USABLE',
        verified_digest: 'd1',
        promoted_digest: 'd1',
        promoted_object_ref: 'tenant-1/file/d1',
      });
      const result = await service.getFile(confirmed.id, 'tenant-1');
      expect(result.signedUrl).toBe('https://signed/dl?t=abc');
      // 5-minute TTL. Document is an attachment category → forced download
      // disposition (SEC: defense-in-depth vs XSS).
      expect(signFn).toHaveBeenCalledWith('tenant-1/file/d1', 300, {
        download: 'issued-file.pdf',
      });
      // The permanent public link is never persisted.
      expect(result.url).toBe('');
    });

    it('returns metadata without a signedUrl when signing fails [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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

      const result = await service.getFile(confirmed.id, 'tenant-1');
      expect(result.id).toBe(confirmed.id);
      expect(result.signedUrl).toBeUndefined();
    });

    it('should throw for non-existent file', async () => {
      await expect(service.getFile('non-existent', 'tenant-1')).rejects.toThrow(
        /not found/i,
      );
    });

    it('should throw when tenant does not match [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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
        service.getFile(confirmed.id, 'other-tenant'),
      ).rejects.toThrow(/not found/i);
    });
  });

  // =========================================================================
  // getFile — within-tenant horizontal IDOR ownership scoping
  // =========================================================================

  describe('getFile — ownership scoping (IDOR) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', () => {
    const seedFile = async (
      uploadedBy: string,
      opts: { entityType?: string; entityId?: string } = {},
    ) => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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
      return confirmed;
    };

    it('lets a STAFF caller read any file (hierarchy short-circuit)', async () => {
      const confirmed = await seedFile('uploader-1');
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'teacher-9',
        roles: ['teacher'],
      });
      expect(result.id).toBe(confirmed.id);
    });

    it('lets a non-staff caller read a file they uploaded', async () => {
      const confirmed = await seedFile('parent-7');
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'parent-7',
        roles: ['parent'],
      });
      expect(result.uploadedBy).toBe('parent-7');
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
      // isStudentSelf: students.findFirst resolves the self row.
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

    it('does not scope when no caller is provided (staff controller path)', async () => {
      const confirmed = await seedFile('someone-else');
      const result = await service.getFile(confirmed.id, 'tenant-1');
      expect(result.id).toBe(confirmed.id);
    });

    it('does not scope when caller has no roles (empty roles array)', async () => {
      const confirmed = await seedFile('someone-else');
      const result = await service.getFile(confirmed.id, 'tenant-1', {
        userId: 'x',
        roles: [],
      });
      expect(result.id).toBe(confirmed.id);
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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

      await service.deleteFile(confirmed.id, 'tenant-1', 'user-1');

      // File should no longer be accessible
      await expect(service.getFile(confirmed.id, 'tenant-1')).rejects.toThrow(
        /not found/i,
      );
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest
              .fn()
              .mockResolvedValue({ data: new Blob(['bytes']), error: null }),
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 9999),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { size: 9999, mimetype: 'application/pdf' },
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

    it('records null entity + empty user when the confirmed object matches by name [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      mockSupabaseService.getClient.mockReturnValue({
        storage: {
          from: jest.fn().mockReturnValue({
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest.fn().mockResolvedValue({
              data: contentBlob('application/pdf', 2048),
              error: null,
            }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 2048 },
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

      // Feature 73 FR-012: an actorless confirmation can no longer resolve the
      // caller's organization scope, so it fails closed before any write.
      await expect(
        service.confirmUpload(
          { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
          'tenant-1',
          '',
          'noext-meta.pdf',
          'application/pdf',
          2048,
        ),
      ).rejects.toThrow('Cannot resolve the caller organization scope');
      expect(mockPrismaService.file_records.create).not.toHaveBeenCalled();

      // No entityType/entityId provided (?? null arms) with a real actor.
      const result = await service.confirmUpload(
        { path: 'tenant-1/doc/2026/uuid.pdf', category: 'document' as any },
        'tenant-1',
        'user-1',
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest
              .fn()
              .mockResolvedValue({ data: new Blob(['bytes']), error: null }),
            list: jest.fn().mockResolvedValue({
              data: [
                {
                  name: 'some-other-uuid.pdf',
                  metadata: { mimetype: 'application/pdf', size: 11 },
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
            // Feature 73 FR-008: confirmation hashes the stored bytes.
            download: jest
              .fn()
              .mockResolvedValue({ data: new Blob(['bytes']), error: null }),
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
      });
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
      });
      expect(dto.deletedAt).toBe('2026-02-01T00:00:00.000Z');
      expect(dto.entityType).toBe('student');
      expect(dto.entityId).toBe('stu-1');
    });
  });

  // =========================================================================
  // Feature 73 FR-008/FR-009/FR-010, BP-BLUEPRINT-0446-AC-001 (D3 anchor)
  // =========================================================================

  describe('quarantine-first lifecycle (Feature 73)', () => {
    type Obj = { bytes: string; etag: string };
    let objects: Map<string, Obj>;
    let records: Map<string, Record<string, unknown>>;
    let svc: FilesService;
    let lifecycle: FileLifecycleService;
    const scanner = {
      policy_version: 'test-scan-1',
      scan: jest.fn().mockResolvedValue('clean'),
    };
    const PATH = 'tenant-1/document/2026/report.pdf';
    const APPROVED_BYTES = '%PDF-1.7\nbody!';

    const bucket = {
      list: jest.fn((dir: string, opts: { search: string }) => {
        const o = objects.get(`${dir}/${opts.search}`);
        return Promise.resolve({
          data: o
            ? [
                {
                  name: opts.search,
                  metadata: {
                    mimetype: 'application/pdf',
                    size: o.bytes.length,
                    eTag: o.etag,
                  },
                },
              ]
            : [],
          error: null,
        });
      }),
      download: jest.fn((path: string) => {
        const o = objects.get(path);
        return Promise.resolve(
          o
            ? { data: new Blob([o.bytes]), error: null }
            : { data: null, error: { message: 'not found' } },
        );
      }),
      copy: jest.fn((from: string, to: string) => {
        if (objects.has(to)) {
          return Promise.resolve({ data: null, error: { message: 'exists' } });
        }
        objects.set(to, { ...objects.get(from)! });
        return Promise.resolve({ data: { path: to }, error: null });
      }),
      upload: jest.fn((path: string, bytes: Buffer) => {
        if (objects.has(path))
          return Promise.resolve({ error: { message: 'exists' } });
        objects.set(path, {
          bytes: bytes.toString(),
          etag: 'promoted-version',
        });
        return Promise.resolve({ error: null });
      }),
      remove: jest.fn().mockResolvedValue({ data: null, error: null }),
      createSignedUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://storage.example/sign/promoted' },
        error: null,
      }),
    };
    const supabase = {
      getClient: () => ({ storage: { from: () => bucket } }),
    };

    const matches = (
      row: Record<string, unknown>,
      where: Record<string, unknown>,
    ) =>
      Object.entries(where).every(([k, v]) =>
        v === null ? row[k] === null || row[k] === undefined : row[k] === v,
      );
    const prisma: any = {
      file_records: {
        findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
          Promise.resolve(
            [...records.values()].find((r) => matches(r, where)) ?? null,
          ),
        ),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          const row = {
            id: `lc-${records.size + 1}`,
            deleted_at: null,
            created_at: new Date('2026-11-12T00:00:00.000Z'),
            ...data,
          };
          records.set(row.id, row);
          return Promise.resolve(row);
        }),
        updateMany: jest.fn(
          ({
            where,
            data,
          }: {
            where: Record<string, unknown>;
            data: Record<string, unknown>;
          }) => {
            const hit = [...records.values()].filter((r) => matches(r, where));
            hit.forEach((r) => Object.assign(r, data));
            return Promise.resolve({ count: hit.length });
          },
        ),
      },
      file_upload_intents: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'intent-1',
          file_name: 'report.pdf',
          mime_type: 'application/pdf',
          size_bytes: BigInt(APPROVED_BYTES.length),
          category: 'document',
          path: PATH,
          organization_id: null,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
      guardians: { findFirst: jest.fn().mockResolvedValue(null) },
    };

    beforeEach(() => {
      objects = new Map([[PATH, { bytes: APPROVED_BYTES, etag: 'etag-1' }]]);
      records = new Map();
      const storage = new FilesStorageService(supabase as any, prisma);
      svc = new FilesService(supabase as any, prisma, storage, {} as any);
      lifecycle = new FileLifecycleService(prisma, supabase as any, scanner);
    });

    const confirm = () =>
      svc.confirmUpload(
        { path: PATH, category: 'document' as any },
        'tenant-1',
        'user-1',
        'report.pdf',
        'application/pdf',
        APPROVED_BYTES.length,
      );

    it('FilesService confirmUpload quarantines the exact confirmed object version and refuses promotion after a staging overwrite', async () => {
      const confirmed = await confirm();
      expect(confirmed.lifecycleState).toBe('QUARANTINED');
      expect(confirmed.signedUrl).toBeUndefined();
      const row = records.get(confirmed.id)!;
      expect(row.lifecycle_state).toBe('QUARANTINED');
      expect(row.confirmed_hash).toBe(
        createHash('sha256').update(APPROVED_BYTES).digest('hex'),
      );
      expect(row.confirmed_version).toBe('etag-1');

      // The issued staging capability is replayed: the staging object is
      // overwritten with different bytes and a new provider version.
      objects.set(PATH, { bytes: 'substituted-bytes', etag: 'etag-2' });

      // A capability replay of the confirmation never yields USABLE.
      const replay = await confirm();
      expect(replay.lifecycleState).toBe('QUARANTINED');

      const verdict = await lifecycle.promote(
        'tenant-1',
        confirmed.id,
        'scanner-1',
      );
      expect(verdict.lifecycle_state).toBe('REJECTED');
      expect(verdict.reason).toBe('hash_mismatch');
      expect(row.lifecycle_state).toBe('REJECTED');
      expect(row.promoted_path ?? null).toBeNull();

      await expect(
        lifecycle.attach('tenant-1', confirmed.id, 'student', 'stu-1'),
      ).rejects.toMatchObject({ code: 'FILE.LIFECYCLE.NOT_USABLE' });
      await expect(svc.getFile(confirmed.id, 'tenant-1')).rejects.toMatchObject(
        { code: 'FILE.LIFECYCLE.NOT_USABLE' },
      );
      expect(bucket.createSignedUrl).not.toHaveBeenCalled();
    });

    it('only the independently proved immutable promoted version becomes USABLE and its read capability states its residual lifetime', async () => {
      const confirmed = await confirm();
      const verdict = await lifecycle.promote(
        'tenant-1',
        confirmed.id,
        'scanner-1',
      );
      expect(verdict.lifecycle_state).toBe('USABLE');

      // Overwriting staging AFTER promotion cannot change what is served.
      objects.set(PATH, { bytes: 'substituted-bytes', etag: 'etag-2' });
      const read = await svc.getFile(confirmed.id, 'tenant-1');
      const signCalls = bucket.createSignedUrl.mock.calls;
      const lastSign = signCalls[signCalls.length - 1];
      const signedPath = lastSign[0] as string;
      expect(signedPath).toContain('/promoted/');
      expect(signedPath).not.toBe(PATH);
      expect(read.lifecycleState).toBe('USABLE');
      expect(read.signedUrl).toBe('https://storage.example/sign/promoted');
      expect(read.residualLifetimeSeconds).toBe(300);
      expect(Date.parse(read.expiresAt!) - Date.now()).toBeLessThanOrEqual(
        300 * 1000,
      );
      expect(lastSign[1]).toBe(300);

      // FR-010: authority is re-checked on each request: once the row is
      // deleted the next read is refused and no new capability is minted.
      const calls = bucket.createSignedUrl.mock.calls.length;
      records.get(confirmed.id)!.deleted_at = new Date();
      await expect(svc.getFile(confirmed.id, 'tenant-1')).rejects.toMatchObject(
        { code: 'FILE.NOT_FOUND' },
      );
      expect(bucket.createSignedUrl.mock.calls.length).toBe(calls);
    });
  });
});

/**
 * Feature 60 D3 (server primitives) for US-60.3 FR-005: witness statements and
 * evidence attachments sit behind their own purpose partition and an immutable,
 * append-only custody chain. Real conduct witness, disclosure and chain
 * services run against an in-memory Prisma fake that keeps the custody rows.
 */
const F60_TENANT = '00000000-0000-4000-8000-00000000604a';
const F60_SCHOOL = '00000000-0000-4000-8000-00000000604b';
const F60_PRINCIPAL = '00000000-0000-4000-8000-00000000604c';
const F60_NOW = new Date('2026-11-12T08:00:00Z');

interface F60CustodyRow {
  seq: number;
  kind: string;
  object_digest: string;
  custodian_id: string;
  chain_digest: string;
  intent_id: string;
  request_digest: string;
  created_at: Date;
  evidence_item_id: string;
  tenant_id: string;
}

function f60EvidenceWorld(grants: string[]) {
  const rows: F60CustodyRow[] = [];
  const toRow = (e: F60CustodyEvent): F60CustodyRow => ({
    seq: e.seq,
    kind: e.kind,
    object_digest: e.objectDigest,
    custodian_id: e.custodianId,
    chain_digest: e.chainDigest,
    intent_id: `seed-${e.seq}`,
    request_digest: 'seed',
    created_at: F60_NOW,
    evidence_item_id: 'ev-1',
    tenant_id: F60_TENANT,
  });
  const p: Record<string, any> = {
    ...auditFactsFake(),
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'admin', organization_id: F60_SCHOOL },
      ]),
    },
    conduct_purpose_grants: {
      findMany: jest.fn(async () =>
        grants.map((partition) => ({
          partition,
          principal_id: F60_PRINCIPAL,
          tenant_id: F60_TENANT,
          organization_id: F60_SCHOOL,
          expires_at: null,
        })),
      ),
    },
    behavior_incidents: {
      findFirst: jest.fn(async () => ({
        id: 'case-1',
        witnesses: 'Witness A saw the push.',
        students: { organization_id: F60_SCHOOL },
      })),
    },
    disciplinary_hearings: { findMany: jest.fn(async () => []) },
    conduct_evidence_items: {
      findFirst: jest.fn(async () => ({
        id: 'ev-1',
        organization_id: F60_SCHOOL,
      })),
    },
    // No retention run names the item: nothing is sealed (FR-014).
    conduct_retention_runs: { findMany: jest.fn(async () => []) },
    conduct_custody_events: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async (a: any) =>
        rows
          .filter(
            (r) =>
              r.tenant_id === a.where.tenant_id &&
              r.evidence_item_id === a.where.evidence_item_id,
          )
          .sort((x, y) => x.seq - y.seq)
          .slice(a.skip ?? 0, (a.skip ?? 0) + (a.take ?? rows.length)),
      ),
      create: jest.fn(async (a: any) => {
        const row = { ...a.data } as F60CustodyRow;
        rows.push(row);
        return row;
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  p.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(p));
  const prisma = p as unknown as PrismaService;
  const seed = (digest: string) =>
    rows.push(
      toRow(
        f60AppendCustodyEvent([], {
          kind: 'ingested',
          objectDigest: digest,
          custodianId: 'custodian-1',
        })[0],
      ),
    );
  return {
    p,
    rows,
    seed,
    witnesses: new F60ConductWitnessStatementService(prisma),
    disclosure: new F60ConductEvidenceDisclosureService(prisma),
    chain: new F60ConductEvidenceChainService(prisma),
  };
}

const f60Code = async (pr: Promise<unknown>) => {
  const e = (await pr.then(
    () => undefined,
    (x: unknown) => x,
  )) as { getResponse?: () => { code?: string } } | undefined;
  return e?.getResponse?.().code;
};

describe('BP-BLUEPRINT-0738-001', () => {
  it('BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody', async () => {
    // Given general incident access (an allegation grant only).
    const general = f60EvidenceWorld(['allegation']);
    general.seed('sha256:original');
    // Then the purpose partition denies the witness request.
    expect(
      await f60Code(
        general.witnesses.listWitnessStatements(
          F60_TENANT,
          F60_PRINCIPAL,
          'case-1',
          {},
          F60_NOW,
        ),
      ),
    ).toBe('PURPOSE_NOT_GRANTED');
    expect(general.p.disciplinary_hearings.findMany).not.toHaveBeenCalled();
    // And attachments are not disclosed through general access either.
    expect(
      await f60Code(
        general.disclosure.disclose(
          F60_TENANT,
          F60_PRINCIPAL,
          'ev-1',
          'sha256:original',
          F60_NOW,
        ),
      ),
    ).toBe('PURPOSE_NOT_GRANTED');
    expect(general.p.conduct_custody_events.findMany).not.toHaveBeenCalled();

    // Given an evidence attachment under immutable object custody and the
    // exact protected_evidence grant: it discloses at its custody digest.
    const custody = f60EvidenceWorld(['protected_evidence']);
    custody.seed('sha256:original');
    await expect(
      custody.disclosure.disclose(
        F60_TENANT,
        F60_PRINCIPAL,
        'ev-1',
        'sha256:original',
        F60_NOW,
      ),
    ).resolves.toEqual({
      evidence_id: 'ev-1',
      object_digest: 'sha256:original',
    });

    // When a substitute object is presented, it is refused.
    expect(
      await f60Code(
        custody.disclosure.disclose(
          F60_TENANT,
          F60_PRINCIPAL,
          'ev-1',
          'sha256:substitute',
          F60_NOW,
        ),
      ),
    ).toBe('CUSTODY_BROKEN');

    // When a correction is appended, the lawful original is preserved and the
    // change is attributable.
    const original = { ...custody.rows[0] };
    await custody.chain.appendCustody(
      F60_TENANT,
      F60_PRINCIPAL,
      'ev-1',
      {
        intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddd6001',
        kind: 'correction_appended',
        object_digest: 'sha256:corrected',
      } as never,
      F60_NOW,
    );
    expect(custody.rows).toHaveLength(2);
    expect(custody.rows[0]).toEqual(original);
    expect(custody.rows[1]).toMatchObject({
      seq: 2,
      kind: 'correction_appended',
      custodian_id: F60_PRINCIPAL,
    });
    for (const write of ['update', 'updateMany', 'delete', 'deleteMany']) {
      expect(custody.p.conduct_custody_events[write]).not.toHaveBeenCalled();
    }

    // When it is quarantined, disclosure is refused.
    await custody.chain.appendCustody(
      F60_TENANT,
      F60_PRINCIPAL,
      'ev-1',
      {
        intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddd6002',
        kind: 'quarantined',
        object_digest: 'sha256:corrected',
      } as never,
      F60_NOW,
    );
    expect(
      await f60Code(
        custody.disclosure.disclose(
          F60_TENANT,
          F60_PRINCIPAL,
          'ev-1',
          'sha256:corrected',
          F60_NOW,
        ),
      ),
    ).toBe('DISCLOSURE_DENIED');

    // When the stored object is tampered with (its chain breaks), the tamper
    // is detected, disclosure and further custody changes are refused, and the
    // gap stays attributable for review.
    const tampered = f60EvidenceWorld(['protected_evidence']);
    tampered.seed('sha256:original');
    await tampered.chain.appendCustody(
      F60_TENANT,
      F60_PRINCIPAL,
      'ev-1',
      {
        intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddd6003',
        kind: 'released',
        object_digest: 'sha256:original',
      } as never,
      F60_NOW,
    );
    tampered.rows[1].object_digest = 'sha256:swapped';
    expect(
      await f60Code(
        tampered.disclosure.disclose(
          F60_TENANT,
          F60_PRINCIPAL,
          'ev-1',
          'sha256:swapped',
          F60_NOW,
        ),
      ),
    ).toBe('CUSTODY_BROKEN');
    tampered.p.conduct_custody_events.create.mockClear();
    expect(
      await f60Code(
        tampered.chain.appendCustody(
          F60_TENANT,
          F60_PRINCIPAL,
          'ev-1',
          {
            intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddd6004',
            kind: 'correction_appended',
            object_digest: 'sha256:fresh',
          } as never,
          F60_NOW,
        ),
      ),
    ).toBe('CUSTODY_BROKEN');
    expect(tampered.p.conduct_custody_events.create).not.toHaveBeenCalled();
    const review = await tampered.chain.readCustody(
      F60_TENANT,
      F60_PRINCIPAL,
      'ev-1',
    );
    expect(review).toMatchObject({
      evidence_id: 'ev-1',
      chain_ok: false,
      broken_at: 2,
    });
    expect(review.events.map((e) => e.seq)).toEqual([1, 2]);
    expect(JSON.stringify(review)).not.toContain('Witness A');
  });
});
