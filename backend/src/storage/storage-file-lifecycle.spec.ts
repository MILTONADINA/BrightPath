import { NotFoundException, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { LegacyFilePathGuard } from '../common/guards/legacy-file-path.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { StorageController } from './storage.controller';
import type { StorageScopedRequest } from './storage-object-scope.helper';

const tenantId = '00000000-0000-4000-8000-000000000001';
const schoolId = '00000000-0000-4000-8000-000000000002';
const reservationId = '00000000-0000-4000-8000-000000000003';
const sharedResourceId = '00000000-0000-4000-8000-000000000004';
const path = `${tenantId}/document/2026/staging.pdf`;
const caller = {
  tenantId,
  userId: '00000000-0000-4000-8000-000000000005',
  scope: { tenantWide: false, organizationIds: [schoolId] },
};
const references = [{ reservationId }, { sharedResourceId }];
const operations = ['download', 'signed-url'] as const;
const deniedCases = [
  'QUARANTINED',
  'REJECTED',
  'DELETED',
  'RESERVED',
  'SCAN_PENDING',
  'EXPIRED',
  'CLEANUP_PENDING',
  'PURGED',
  'CONFLICT',
  'unknown',
  null,
].flatMap((state) =>
  references.flatMap((reference) =>
    operations.map((operation) => ({ state, reference, operation })),
  ),
);

const promoted = {
  promoted_object_ref: `${tenantId}/file-id/digest`,
  promoted_digest: 'digest',
  verified_digest: 'digest',
  promoted_path: null,
};
async function build(state: string | null) {
  const recordRead = jest.fn().mockResolvedValue({
    id: 'file-record',
    tenant_id: tenantId,
    organization_id: schoolId,
    path,
    lifecycle_state: state,
    custody_state: 'USABLE',
    deleted_at: state === 'DELETED' ? new Date() : null,
    ...promoted,
  });
  const prisma = {
    file_upload_intents: {
      findFirst: jest.fn().mockResolvedValue({
        id: reservationId,
        path,
        tenant_id: tenantId,
        organization_id: schoolId,
        consumed_at: new Date(Date.now() - 1000),
        expires_at: new Date(Date.now() + 60000),
      }),
    },
    shared_resources: {
      findFirst: jest.fn().mockResolvedValue({
        id: sharedResourceId,
        organization_id: schoolId,
        is_published: true,
        content: { file_paths: [path] },
      }),
    },
    file_records: { findFirst: recordRead },
  };
  const download = jest.fn().mockResolvedValue({
    data: new Blob(['file bytes'], { type: 'application/pdf' }),
    error: null,
  });
  const sign = jest.fn().mockResolvedValue({
    data: { signedUrl: 'https://fixture.invalid/read' },
    error: null,
  });
  const from = jest.fn().mockReturnValue({ download, createSignedUrl: sign });
  const module = await Test.createTestingModule({
    controllers: [StorageController],
    providers: [
      StorageService,
      StorageFilesService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: SupabaseService,
        useValue: { getClient: () => ({ storage: { from } }) },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest<StorageScopedRequest>().user = {
          sub: caller.userId,
          tenant_id: tenantId,
        };
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context
          .switchToHttp()
          .getRequest<StorageScopedRequest>().organizationScope = caller.scope;
        return true;
      },
    })
    // Exercise the read implementation behind release containment, not live enablement.
    .overrideGuard(LegacyFilePathGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return {
    module,
    recordRead,
    from,
    download,
    sign,
    read: (
      operation: (typeof operations)[number],
      reference: (typeof references)[number],
    ) =>
      operation === 'download'
        ? module.get(StorageFilesService).download(caller, reference)
        : module.get(StorageService).createSignedUrl(caller, reference),
  };
}

// API-FILE-AC-003 / feature 26 FR-014: a consumed reservation is not scan authority.
describe('storage file lifecycle read admission', () => {
  it.each(deniedCases)(
    'refuses $state via $reference $operation before provider access',
    async ({ state, reference, operation }) => {
      const b = await build(state);
      try {
        await expect(b.read(operation, reference)).rejects.toThrow(
          new NotFoundException('Resource not found'),
        );
        expect(b.recordRead).toHaveBeenCalledWith({
          where: {
            tenant_id: tenantId,
            path,
            deleted_at: null,
            ...('sharedResourceId' in reference
              ? { organization_id: schoolId }
              : {}),
            AND: [
              {
                OR: [
                  { organization_id: { in: [schoolId] } },
                  { organization_id: null },
                ],
              },
            ],
          },
          select: {
            lifecycle_state: true,
            custody_state: true,
            deleted_at: true,
            promoted_object_ref: true,
            promoted_digest: true,
            verified_digest: true,
            promoted_path: true,
          },
        });
        expect(b.from).toHaveBeenCalledTimes(0);
        expect(b.download).not.toHaveBeenCalled();
        expect(b.sign).not.toHaveBeenCalled();
      } finally {
        await b.module.close();
      }
    },
  );

  it.each([
    'QUARANTINED',
    'REJECTED',
    'DELETED',
    'RESERVED',
    'SCAN_PENDING',
    'CLEANUP',
    'PURGED',
    'unknown',
    null,
  ])('also refuses shared-resource view signing in state %s', async (state) => {
    const b = await build(state);
    try {
      await expect(
        b.module.get(StorageService).createSignedUrl(caller, {
          sharedResourceId,
          purpose: 'view',
        }),
      ).rejects.toThrow(new NotFoundException('Resource not found'));
      expect(b.from).toHaveBeenCalledTimes(0);
    } finally {
      await b.module.close();
    }
  });

  it.each(
    references.flatMap((reference) =>
      operations.map((operation) => ({ reference, operation })),
    ),
  )(
    'makes an absent record indistinguishable from a rejected record via $reference $operation',
    async ({ reference, operation }) => {
      const b = await build('REJECTED');
      try {
        const denied = await b
          .read(operation, reference)
          .catch((error: unknown) => error);
        b.recordRead.mockResolvedValueOnce(null);
        const missing = await b
          .read(operation, reference)
          .catch((error: unknown) => error);
        expect(denied).toBeInstanceOf(NotFoundException);
        expect(missing).toEqual(denied);
        expect(b.from).toHaveBeenCalledTimes(0);
      } finally {
        await b.module.close();
      }
    },
  );

  it.each(
    [
      'QUARANTINED',
      'REJECTED',
      'CLEANUP',
      'PURGED',
      'CONFIRMED',
      'RESERVED',
      'unknown',
      null,
    ].flatMap((custody_state) =>
      references.flatMap((reference) =>
        operations.map((operation) => ({
          custody_state,
          reference,
          operation,
        })),
      ),
    ),
  )(
    'refuses USABLE lifecycle with non-servable custody $custody_state via $reference $operation',
    async ({ custody_state, reference, operation }) => {
      const b = await build('USABLE');
      b.recordRead.mockResolvedValue({
        lifecycle_state: 'USABLE',
        custody_state,
        deleted_at: null,
        ...promoted,
      });
      try {
        await expect(b.read(operation, reference)).rejects.toThrow(
          NotFoundException,
        );
        expect(b.from).toHaveBeenCalledTimes(0);
      } finally {
        await b.module.close();
      }
    },
  );

  it.each(['USABLE', 'ATTACHED'])(
    'preserves both reference kinds and operations with USABLE lifecycle and %s custody',
    async (custody_state) => {
      const b = await build('USABLE');
      b.recordRead.mockResolvedValue({
        lifecycle_state: 'USABLE',
        custody_state,
        deleted_at: null,
        ...promoted,
      });
      try {
        for (const reference of references) {
          await expect(b.read('download', reference)).resolves.toHaveProperty(
            'buffer',
          );
          await expect(b.read('signed-url', reference)).resolves.toHaveProperty(
            'signedUrl',
          );
        }
        expect(b.from).toHaveBeenCalledTimes(4);
        expect(b.recordRead).toHaveBeenCalledTimes(4);
      } finally {
        await b.module.close();
      }
    },
  );
});

describe('storage file lifecycle refusal opacity (HTTP)', () => {
  it.each(deniedCases)(
    'returns canonical 404 for $state via $reference $operation with no provider calls',
    async ({ state, reference, operation }) => {
      const b = await build(state);
      const app = b.module.createNestApplication({ logger: false });
      app.useGlobalPipes(new BrightPathValidationPipe());
      app.useGlobalFilters(new HttpExceptionFilter());
      await app.init();
      const read = () =>
        operation === 'download'
          ? request(app.getHttpServer())
              .get('/storage/download')
              .query(reference)
          : request(app.getHttpServer())
              .post('/storage/signed-url')
              .send(reference);
      try {
        const denied = await read();
        b.recordRead.mockResolvedValueOnce(null);
        const missing = await read();
        expect(denied.status).toBe(404);
        expect(missing.status).toBe(404);
        for (const response of [denied, missing]) {
          expect(JSON.parse(response.text)).toMatchObject({
            success: false,
            error: { code: 'NOT_FOUND', message: 'Resource not found' },
          });
        }
        expect(b.recordRead).toHaveBeenCalledTimes(2);
        expect(b.from).toHaveBeenCalledTimes(0);
        expect(b.download).not.toHaveBeenCalled();
        expect(b.sign).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    },
  );
});
