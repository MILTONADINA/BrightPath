import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { LegacyFilePathGuard } from '../common/guards/legacy-file-path.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageController } from './storage.controller';
import { StorageFilesService } from './storage-files.service';
import { StorageService } from './storage.service';
import type { StorageScopedRequest } from './storage-object-scope.helper';
import { servableStorageRecord } from './storage-servable.spec-helper';

const draftId = '00000000-0000-4000-8000-000000000001';
const unknownId = '00000000-0000-4000-8000-000000000999';
const draft = {
  id: draftId,
  tenant_id: 'tenant-a',
  organization_id: 'school-a',
  deleted_at: null,
  is_published: false,
  created_by: 'another-teacher',
  content: { file_paths: ['tenant-a/draft.pdf'] },
};

describe('INV-AUTHZ-055 storage read error opacity (HTTP)', () => {
  let app: INestApplication;
  const from = jest.fn();
  const findResource = jest.fn(
    async ({ where }: { where: Prisma.shared_resourcesWhereInput }) =>
      where.id === draftId &&
      where.tenant_id === draft.tenant_id &&
      where.deleted_at === null
        ? draft
        : null,
  );
  const findGrant = jest.fn().mockResolvedValue(null);
  const findRoles = jest
    .fn()
    .mockResolvedValue([{ role: 'teacher', organization_id: 'school-a' }]);
  const findReservation = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [StorageController],
      providers: [
        StorageService,
        StorageFilesService,
        {
          provide: PrismaService,
          useValue: {
            shared_resources: { findFirst: findResource },
            user_roles: { findMany: findRoles },
            resource_permissions: { findFirst: findGrant },
            file_upload_intents: { findFirst: findReservation },
            file_records: {
              findFirst: async () =>
                servableStorageRecord('tenant-a/draft.pdf'),
            },
          },
        },
        {
          provide: SupabaseService,
          useValue: { getClient: () => ({ storage: { from } }) },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<StorageScopedRequest>();
          req.user = { sub: 'teacher-a', tenant_id: 'tenant-a' };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<StorageScopedRequest>();
          req.organizationScope = {
            tenantWide: false,
            organizationIds: ['school-a'],
          };
          return true;
        },
      })
      // Exercise the admitted implementation behind release containment;
      // this fixture does not assert that the legacy routes are enabled live.
      .overrideGuard(LegacyFilePathGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterEach(async () => app.close());

  it.each(['signed-url', 'download'] as const)(
    'makes an unauthorized draft indistinguishable from an unknown resource on %s',
    async (operation) => {
      const read = (sharedResourceId: string) =>
        operation === 'signed-url'
          ? request(app.getHttpServer())
              .post('/storage/signed-url')
              .send({ sharedResourceId })
          : request(app.getHttpServer())
              .get('/storage/download')
              .query({ sharedResourceId });
      const denied = await read(draftId);
      const missing = await read(unknownId);
      const deniedBody: unknown = JSON.parse(denied.text);
      const missingBody: unknown = JSON.parse(missing.text);

      expect(denied.status).toBe(404);
      expect(missing.status).toBe(denied.status);
      expect(deniedBody).toMatchObject({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Resource not found' },
      });
      expect(missingBody).toMatchObject({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Resource not found' },
      });
      // Ensure the real draft authorization path ran, not the missing-user shortcut.
      expect(findRoles).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'teacher-a', tenant_id: 'tenant-a' },
        }),
      );
      expect(findGrant).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ resource_id: draftId }),
        }),
      );
      expect(findReservation).not.toHaveBeenCalled();
      expect(from).not.toHaveBeenCalled();
    },
  );

  it.each(['signed-url', 'download'] as const)(
    'preserves a live draft grant on %s',
    async (operation) => {
      findGrant.mockResolvedValueOnce({ id: 'live-grant' });
      findReservation.mockResolvedValueOnce({ path: 'tenant-a/draft.pdf' });
      const sign = jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://provider/signed' },
        error: null,
      });
      const download = jest.fn().mockResolvedValue({
        data: new Blob(['file'], { type: 'application/pdf' }),
        error: null,
      });
      from.mockReturnValueOnce({ createSignedUrl: sign, download });
      const response =
        operation === 'signed-url'
          ? await request(app.getHttpServer())
              .post('/storage/signed-url')
              .send({ sharedResourceId: draftId })
          : await request(app.getHttpServer())
              .get('/storage/download')
              .query({ sharedResourceId: draftId });
      expect(response.status).toBe(200);
      expect(from).toHaveBeenCalledWith('file-promoted');
      if (operation === 'signed-url') {
        expect(sign).toHaveBeenCalledWith('tenant-a/draft.pdf/promoted', 300, {
          download: true,
        });
      } else {
        expect(download).toHaveBeenCalledWith('tenant-a/draft.pdf/promoted');
        expect(response.headers['content-disposition']).toBe('attachment');
      }
    },
  );

  it.each(['signed-url', 'download'] as const)(
    'does not hide non-authorization failures on %s',
    async (operation) => {
      const failure = new Error('database unavailable');
      findRoles.mockRejectedValueOnce(failure);
      const caller = {
        tenantId: 'tenant-a',
        userId: 'teacher-a',
        scope: { tenantWide: false, organizationIds: ['school-a'] },
      };
      const result =
        operation === 'signed-url'
          ? app.get(StorageService).createSignedUrl(caller, {
              sharedResourceId: draftId,
            })
          : app.get(StorageFilesService).download(caller, {
              sharedResourceId: draftId,
            });
      await expect(result).rejects.toBe(failure);
      expect(findReservation).not.toHaveBeenCalled();
      expect(from).not.toHaveBeenCalled();
    },
  );
});
