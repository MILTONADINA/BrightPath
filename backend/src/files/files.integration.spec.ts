/**
 * Files Upload Contract Integration Tests
 *
 * Verifies the file-upload API contract that web portal and Flutter clients
 * rely on for storage operations:
 *   - POST /api/v1/files/upload-url validates category enum, file size limits,
 *     and MIME type allowlists before calling Supabase Storage
 *   - POST /api/v1/files/confirm rejects paths that do not belong to the tenant
 *
 * Strategy:
 *   - Build a minimal NestJS TestingModule with FilesController + FilesService
 *   - Mock SupabaseService so no real storage calls are made
 *   - Override SupabaseGuard and RolesGuard to always pass (auth is covered
 *     in auth.integration.spec.ts)
 *   - Inject a mock user via the guard override that supplies tenant_id + sub
 */

import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
  BadRequestException,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import request = require('supertest');
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { FilesStorageService } from './files-storage.service';
import { FilesUploadService } from './files-upload.service';
import { FilesScanService } from './files-scan.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { SupabaseService } from '../supabase/supabase.service';
import { PrismaService } from '../prisma/prisma.service';
import { FileCategory, FILE_SIZE_LIMITS } from './dto/upload-url.dto';

// ── Shared mock values ─────────────────────────────────────────────────────

const TEST_TENANT_ID = 'tenant-files-test-001';
const TEST_USER_ID = 'user-files-test-001';
const MOCK_SIGNED_URL = 'https://storage.supabase.co/object/upload/sign/mock';

// ── Helpers ────────────────────────────────────────────────────────────────

function buildUploadUrlPayload(
  overrides: Partial<{
    filename: string;
    mimeType: string;
    fileSize: number;
    category: string;
  }> = {},
) {
  return {
    filename: 'test-file.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1024 * 100, // 100 KB — well within avatar limit
    category: FileCategory.AVATAR,
    ...overrides,
  };
}

// ── Test suite ─────────────────────────────────────────────────────────────

/**
 * PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this Prisma fixture models the desired
 * post-migration contract; it does not prove either route works in production.
 */
describe('Files upload contract integration (POST /files/upload-url, POST /files/confirm)', () => {
  let app: INestApplication;
  let mockSupabaseStorage: {
    createSignedUploadUrl: jest.Mock;
    list: jest.Mock;
    getPublicUrl: jest.Mock;
    remove: jest.Mock;
  };

  // Hoisted so reservation-id cases can shape/inspect the intent (INV-STORAGE-005).
  const intentFindFirst = jest.fn();
  const mockPrismaCreateIntent = jest
    .fn()
    .mockResolvedValue({ id: 'intent-created' });

  beforeAll(async () => {
    mockSupabaseStorage = {
      createSignedUploadUrl: jest.fn().mockResolvedValue({
        data: { signedUrl: MOCK_SIGNED_URL, path: 'uploads/test/mock.jpg' },
        error: null,
      }),
      list: jest.fn().mockResolvedValue({
        // Real stored metadata (content-type + size) — confirmUpload re-validates
        // the ACTUAL object against the category allow-list, not the client claim.
        data: [
          {
            name: 'mock.jpg',
            metadata: { mimetype: 'image/jpeg', size: 1024, eTag: 'etag-1' },
          },
        ],
        error: null,
      }),
      getPublicUrl: jest.fn().mockReturnValue({
        data: { publicUrl: 'https://storage.supabase.co/mock.jpg' },
      }),
      remove: jest.fn().mockResolvedValue({ data: null, error: null }),
    };

    const mockSupabaseClient = {
      storage: {
        from: jest.fn().mockReturnValue(mockSupabaseStorage),
      },
    };

    const mockSupabaseService = {
      getClient: jest.fn().mockReturnValue(mockSupabaseClient),
      onModuleInit: jest.fn(),
    };

    // file_records is persisted via Prisma; mock the create so confirm returns
    // a real-shaped row.
    const mockPrismaService = {
      file_records: {
        create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            id: 'file-int-001',
            tenant_id: data.tenant_id,
            path: data.path,
            file_name: data.file_name,
            mime_type: data.mime_type ?? 'application/octet-stream',
            size_bytes: data.size_bytes ?? BigInt(0),
            category: data.category ?? null,
            url: data.url ?? null,
            entity_type: data.entity_type ?? null,
            entity_id: data.entity_id ?? null,
            uploaded_by: data.uploaded_by ?? null,
            deleted_at: null,
            created_at: new Date(),
          }),
        ),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue({}),
      },
      file_upload_intents: {
        create: mockPrismaCreateIntent,
        findFirst: intentFindFirst.mockResolvedValue({
          id: 'intent-confirm',
          file_name: 'mock.jpg',
          category: FileCategory.AVATAR,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(mockPrismaService),
      ),
    };

    // Guard stub: injects a synthetic authenticated user so guards always pass
    const authGuardStub = {
      canActivate: (context: import('@nestjs/common').ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: TEST_USER_ID, tenant_id: TEST_TENANT_ID };
        return true;
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true })],
      controllers: [FilesController],
      providers: [
        FilesService,
        FilesStorageService,
        FilesUploadService,
        {
          provide: FilesScanService,
          useValue: { reconcileFile: jest.fn(), sweep: jest.fn() },
        },
        { provide: SupabaseService, useValue: mockSupabaseService },
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authGuardStub)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) =>
          new BadRequestException({
            message: 'Validation failed',
            errors: errors.map((e) => ({
              field: e.property,
              constraints: e.constraints,
            })),
          }),
      }),
    );
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.clearAllMocks();
    // Re-prime defaults after clear
    mockSupabaseStorage.createSignedUploadUrl.mockResolvedValue({
      data: { signedUrl: MOCK_SIGNED_URL, path: 'uploads/test/mock.jpg' },
      error: null,
    });
    mockSupabaseStorage.list.mockResolvedValue({
      data: [
        {
          name: 'mock.jpg',
          metadata: { mimetype: 'image/jpeg', size: 1024, eTag: 'etag-1' },
        },
      ],
      error: null,
    });
    mockSupabaseStorage.getPublicUrl.mockReturnValue({
      data: { publicUrl: 'https://storage.supabase.co/mock.jpg' },
    });
    mockSupabaseStorage.remove.mockResolvedValue({ data: null, error: null });
  });

  // ── 1. Category enum validation ──────────────────────────────────────────

  describe('POST /api/v1/files/upload-url — category enum validation', () => {
    it('accepts all valid category values defined in FileCategory enum [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      for (const category of Object.values(FileCategory)) {
        const mimeType =
          category === FileCategory.AVATAR
            ? 'image/jpeg'
            : category === FileCategory.CHAT_ATTACHMENT
              ? 'image/jpeg'
              : 'application/pdf';

        const res = await request(app.getHttpServer())
          .post('/api/v1/files/upload-url')
          .send(buildUploadUrlPayload({ category, mimeType, fileSize: 1024 }))
          .expect(200);

        expect(res.body.success).toBe(true);
        expect(res.body.data).toHaveProperty('uploadUrl');
        expect(res.body.data).toHaveProperty('reservationId');
        expect(res.body.data).not.toHaveProperty('path');
        expect(res.body.data).toHaveProperty('expiresIn');
      }
    });

    it('returns 400 when category is not a valid enum value', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(buildUploadUrlPayload({ category: 'INVALID_CATEGORY' }))
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error).toBeDefined();
    });

    it('returns 400 when category is omitted entirely', async () => {
      const payload = buildUploadUrlPayload();
      // @ts-expect-error — intentionally omitting required field
      delete payload.category;

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 2. File size limit enforcement ──────────────────────────────────────

  describe('POST /api/v1/files/upload-url — file size limits per category', () => {
    it('returns 400 when avatar file exceeds the 5 MB limit', async () => {
      const oversized = FILE_SIZE_LIMITS[FileCategory.AVATAR] + 1; // 5 MB + 1 byte

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.AVATAR,
            mimeType: 'image/jpeg',
            fileSize: oversized,
          }),
        )
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FILE.SIZE_EXCEEDED');
    });

    it('returns 400 when chat_attachment file exceeds the 10 MB limit', async () => {
      const oversized = FILE_SIZE_LIMITS[FileCategory.CHAT_ATTACHMENT] + 1;

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.CHAT_ATTACHMENT,
            mimeType: 'image/jpeg',
            fileSize: oversized,
          }),
        )
        .expect(400);

      expect(res.body.error.code).toBe('FILE.SIZE_EXCEEDED');
    });

    it('returns 400 when document file exceeds the 25 MB limit', async () => {
      const oversized = FILE_SIZE_LIMITS[FileCategory.DOCUMENT] + 1;

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.DOCUMENT,
            mimeType: 'application/pdf',
            fileSize: oversized,
          }),
        )
        .expect(400);

      expect(res.body.error.code).toBe('FILE.SIZE_EXCEEDED');
    });

    it('accepts a file exactly at the category size limit (boundary condition) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const exactLimit = FILE_SIZE_LIMITS[FileCategory.AVATAR]; // 5 MB exactly

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.AVATAR,
            mimeType: 'image/jpeg',
            fileSize: exactLimit,
          }),
        )
        .expect(200);

      expect(res.body.success).toBe(true);
    });

    it('returns 400 when fileSize exceeds the absolute maximum (50 MB DTO constraint)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.ASSIGNMENT,
            mimeType: 'application/pdf',
            fileSize: 51 * 1024 * 1024, // 51 MB
          }),
        )
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 3. MIME type allowlist enforcement ────────────────────────────────────

  describe('POST /api/v1/files/upload-url — MIME type allowlist', () => {
    it('returns 400 when MIME type is not allowed for the avatar category', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.AVATAR,
            mimeType: 'application/pdf', // PDFs not allowed for avatars
            fileSize: 512,
          }),
        )
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FILE.TYPE_NOT_ALLOWED');
    });

    it('returns 400 when MIME type is an executable type (never allowed)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.DOCUMENT,
            mimeType: 'application/x-msdownload', // .exe — never allowed
            fileSize: 512,
          }),
        )
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('accepts image/jpeg for avatar category (explicitly allowed) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.AVATAR,
            mimeType: 'image/jpeg',
            fileSize: 1024,
          }),
        )
        .expect(200);

      expect(res.body.success).toBe(true);
    });

    it('accepts image/png for avatar category (explicitly allowed) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.AVATAR,
            mimeType: 'image/png',
            fileSize: 1024,
          }),
        )
        .expect(200);

      expect(res.body.success).toBe(true);
    });

    it('accepts image/gif for assignment category (concrete allow-list entry) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.ASSIGNMENT,
            mimeType: 'image/gif',
            fileSize: 1024,
          }),
        )
        .expect(200);

      expect(res.body.success).toBe(true);
    });

    it('returns 400 for image/svg+xml on assignment (SEC: stored-XSS — wildcard removed)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            category: FileCategory.ASSIGNMENT,
            mimeType: 'image/svg+xml', // script-bearing — must be rejected
            fileSize: 1024,
          }),
        )
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FILE.TYPE_NOT_ALLOWED');
    });

    it('returns 400 when mimeType format is invalid (not type/subtype)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(
          buildUploadUrlPayload({
            mimeType: 'not-a-valid-mime',
          }),
        )
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 3b. Filename is display metadata (INV-STORAGE-007) ───────────────────

  describe('POST /api/v1/files/upload-url — everyday filenames (INV-STORAGE-007)', () => {
    it.each(['Essay (1).pdf', "John's essay.pdf", 'Résumé.pdf', 'ጽሑፍ.pdf'])(
      'reserves %p through the real validation pipe and keeps it for display [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]',
      async (filename) => {
        const res = await request(app.getHttpServer())
          .post('/api/v1/files/upload-url')
          .send(
            buildUploadUrlPayload({
              filename,
              category: FileCategory.ASSIGNMENT,
              mimeType: 'application/pdf',
            }),
          )
          .expect(200);

        expect(res.body.data).toHaveProperty('reservationId');
        const data = mockPrismaCreateIntent.mock.calls[0][0].data;
        expect(data.file_name).toBe(filename);
        expect(data.path).toMatch(
          new RegExp(
            `^${TEST_TENANT_ID}/assignment/\\d{4}/[0-9a-f-]{36}\\.pdf$`,
          ),
        );
      },
    );

    it.each(['folder/essay.pdf', 'essay\n.pdf'])(
      'refuses %p before any reservation exists',
      async (filename) => {
        const res = await request(app.getHttpServer())
          .post('/api/v1/files/upload-url')
          .send(buildUploadUrlPayload({ filename }))
          .expect(400);

        expect(res.body.success).toBe(false);
        expect(mockPrismaCreateIntent).not.toHaveBeenCalled();
      },
    );
  });

  // ── 4. Upload confirm — non-existent path rejection ───────────────────────

  describe('POST /api/v1/files/confirm — opaque reservation id (INV-STORAGE-005)', () => {
    it('rejects a body carrying both reservationId and path', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({
          reservationId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
          path: `${TEST_TENANT_ID}/avatar/2026/x.jpg`,
          category: FileCategory.AVATAR,
        });
      expect(res.status).toBe(400);
    });

    it('rejects a body carrying neither identifier', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({ category: FileCategory.AVATAR });
      expect(res.status).toBe(400);
    });

    it('rejects a reservationId that was never issued to this caller (403, not 404)', async () => {
      intentFindFirst.mockResolvedValueOnce(null);
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({
          reservationId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
          category: FileCategory.AVATAR,
        });
      expect(res.status).toBe(403);
      expect(intentFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
            tenant_id: TEST_TENANT_ID,
            requested_by: TEST_USER_ID,
            category: FileCategory.AVATAR,
          }),
        }),
      );
    });
  });

  describe('POST /api/v1/files/confirm — path validation', () => {
    it('returns 403 when the path does not start with the tenant ID', async () => {
      // The tenant is TEST_TENANT_ID but the path belongs to a different tenant
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({
          path: 'other-tenant-id/avatar/2026/file.jpg',
          category: FileCategory.AVATAR,
        })
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('OPERATION.NOT_PERMITTED');
    });

    it('returns 404 when the file does not exist in storage after upload [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      // Simulate Supabase Storage returning an empty list (file not found)
      mockSupabaseStorage.list.mockResolvedValueOnce({
        data: [], // Empty — file was never uploaded
        error: null,
      });

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({
          path: `${TEST_TENANT_ID}/avatar/2026/nonexistent.jpg`,
          category: FileCategory.AVATAR,
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FILE.NOT_FOUND');
    });

    it('returns 201 and file metadata when confirm succeeds [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const validPath = `${TEST_TENANT_ID}/avatar/2026/valid-file.jpg`;

      // Storage confirms the file exists, with real image metadata so the
      // stored-object re-validation (type + size) passes.
      mockSupabaseStorage.list.mockResolvedValueOnce({
        data: [
          {
            name: 'valid-file.jpg',
            metadata: { mimetype: 'image/jpeg', size: 1024, eTag: 'etag-1' },
          },
        ],
        error: null,
      });

      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({
          path: validPath,
          category: FileCategory.AVATAR,
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('id');
      // INV-STORAGE-005: the provider path never leaves the backend.
      expect(res.body.data).not.toHaveProperty('path');
      expect(JSON.stringify(res.body)).not.toContain(validPath);
      expect(res.body.data).toHaveProperty('category', FileCategory.AVATAR);
      expect(res.body.data).toHaveProperty('tenantId', TEST_TENANT_ID);
      expect(res.body.data).toHaveProperty('uploadedBy', TEST_USER_ID);
    });

    it('returns 400 when confirm body is missing required fields', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({}) // Missing path and category
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('returns 400 when entityId is provided but is not a valid UUID', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/confirm')
        .send({
          path: `${TEST_TENANT_ID}/document/2026/doc.pdf`,
          category: FileCategory.DOCUMENT,
          entityType: 'student',
          entityId: 'not-a-uuid',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
    });
  });

  // ── 5. Successful upload URL response shape ───────────────────────────────

  describe('upload URL response shape contract', () => {
    it('response includes reservationId, uploadUrl and expiresIn — and no provider path (INV-STORAGE-005) [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(buildUploadUrlPayload())
        .expect(200);

      const data = res.body.data;
      expect(data.reservationId).toBe('intent-created');
      expect(typeof data.uploadUrl).toBe('string');
      expect(data.uploadUrl.length).toBeGreaterThan(0);
      expect(typeof data.expiresIn).toBe('number');
      expect(data.expiresIn).toBeGreaterThan(0);
      expect(data).not.toHaveProperty('path');
    });

    it('the server-chosen path stays on the reservation and carries the tenant prefix [PENDING MIGRATION — NOT DEPLOYED: file_upload_intents]', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/files/upload-url')
        .send(buildUploadUrlPayload())
        .expect(200);

      const issued = (
        mockPrismaCreateIntent.mock.calls.at(-1)?.[0] as {
          data: { path: string };
        }
      ).data.path;
      expect(issued).toMatch(new RegExp(`^${TEST_TENANT_ID}/`));
    });
  });
});
