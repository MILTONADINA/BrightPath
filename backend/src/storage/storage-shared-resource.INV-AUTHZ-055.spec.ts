import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';
import { DownloadQueryDto } from './dto/storage-files.dto';
import { LibraryResourcesService } from '../library/library-resources.service';
import { servableStorageRecord } from './storage-servable.spec-helper';
import {
  reservationReader,
  type OwnedReservation,
} from './storage-reservation.spec-helper';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const caller = {
  tenantId: 'tenant-a',
  scope: { tenantWide: false, organizationIds: ['school-a'] },
};
const rows = [
  {
    id: id(1),
    tenant_id: 'tenant-a',
    organization_id: 'school-a',
    deleted_at: null,
    content: { file_paths: ['tenant-a/one.pdf', 'tenant-a/two.pdf'] },
    is_published: true,
  },
  {
    id: id(2),
    tenant_id: 'tenant-a',
    organization_id: 'school-b',
    deleted_at: null,
    content: { file_paths: ['tenant-a/foreign.pdf'] },
    is_published: true,
  },
  {
    id: id(3),
    tenant_id: 'tenant-b',
    organization_id: 'school-a',
    deleted_at: null,
    content: { file_paths: ['tenant-b/foreign.pdf'] },
    is_published: true,
  },
  {
    id: id(4),
    tenant_id: 'tenant-a',
    organization_id: null,
    deleted_at: null,
    content: { file_paths: ['tenant-a/common.pdf'] },
    is_published: true,
  },
  {
    id: id(5),
    tenant_id: 'tenant-a',
    organization_id: 'school-a',
    deleted_at: new Date(),
    content: { file_paths: ['tenant-a/deleted.pdf'] },
    is_published: true,
  },
  {
    id: id(6),
    tenant_id: 'tenant-a',
    organization_id: 'school-a',
    deleted_at: null,
    content: { file_paths: ['tenant-b/escape.pdf'] },
    is_published: true,
  },
  {
    id: id(7),
    tenant_id: 'tenant-a',
    organization_id: 'school-a',
    deleted_at: null,
    content: { file_paths: ['tenant-a/draft.pdf'] },
    is_published: false,
  },
];

// Execute the actual Prisma predicates, so dropping a school/tenant guard leaks a row.
function field(actual: string | null, condition: unknown): boolean {
  if (condition === undefined) return true;
  if (condition === null || typeof condition === 'string')
    return actual === condition;
  if (
    typeof condition === 'object' &&
    'in' in condition &&
    Array.isArray(condition.in)
  )
    return condition.in.includes(actual);
  throw new Error('Unsupported condition');
}
function matches(
  row: (typeof rows)[number],
  where: Prisma.shared_resourcesWhereInput,
): boolean {
  return (
    field(row.id, where.id) &&
    field(row.tenant_id, where.tenant_id) &&
    field(row.organization_id, where.organization_id) &&
    (where.deleted_at === undefined || row.deleted_at === where.deleted_at) &&
    (where.OR === undefined || where.OR.some((branch) => matches(row, branch)))
  );
}
async function build(
  mimetype = 'application/pdf',
  infoError: object | null = null,
  reservations?: OwnedReservation[],
) {
  const findFirst = jest.fn(
    async ({ where }: { where: Prisma.shared_resourcesWhereInput }) =>
      rows.find((row) => matches(row, where)) ?? null,
  );
  const sign = jest.fn().mockResolvedValue({
    data: { signedUrl: 'https://provider/signed' },
    error: null,
  });
  const info = jest
    .fn()
    .mockResolvedValue({ data: { metadata: { mimetype } }, error: infoError });
  const download = jest.fn().mockResolvedValue({
    data: new Blob(['file'], { type: mimetype }),
    error: null,
  });
  const from = jest
    .fn()
    .mockReturnValue({ createSignedUrl: sign, info, download });
  const module = await Test.createTestingModule({
    providers: [
      StorageService,
      StorageFilesService,
      {
        provide: PrismaService,
        useValue: {
          shared_resources: { findFirst },
          file_records: {
            findFirst: async ({
              where,
            }: {
              where: Prisma.file_recordsWhereInput;
            }) => {
              if (typeof where.path !== 'string')
                throw new Error('Expected exact file path');
              return servableStorageRecord(where.path);
            },
          },
          file_upload_intents: {
            findFirst: reservationReader(
              reservations ??
                rows.flatMap((row) =>
                  row.content.file_paths.map((path) => ({
                    path,
                    tenant_id: row.tenant_id,
                    organization_id: row.organization_id,
                    consumed_at: new Date(),
                    expires_at: new Date(Date.now() + 3600000),
                  })),
                ),
            ),
          },
        },
      },
      {
        provide: SupabaseService,
        useValue: { getClient: () => ({ storage: { from } }) },
      },
    ],
  }).compile();
  return {
    signer: module.get(StorageService),
    proxy: module.get(StorageFilesService),
    sign,
    info,
    download,
    from,
  };
}

describe('INV-AUTHZ-055 shared-resource storage boundary', () => {
  it.each([
    'legacy without ownership',
    'foreign tenant',
    'foreign school',
    'unconfirmed',
    'expired',
    'expiry boundary',
  ])(
    'checks confirmation and ownership, not upload expiry (%s)',
    async (scenario) => {
      const now = new Date('2026-12-06T12:00:00Z');
      jest.useFakeTimers({ now });
      try {
        const ownership: OwnedReservation = {
          path: 'tenant-a/one.pdf',
          tenant_id: 'tenant-a',
          organization_id: 'school-a',
          consumed_at: now,
          expires_at: new Date(now.getTime() + 1000),
        };
        if (scenario === 'foreign tenant') ownership.tenant_id = 'tenant-b';
        if (scenario === 'foreign school')
          ownership.organization_id = 'school-b';
        if (scenario === 'unconfirmed') ownership.consumed_at = null;
        if (scenario === 'expired')
          ownership.expires_at = new Date(now.getTime() - 1);
        if (scenario === 'expiry boundary') ownership.expires_at = now;
        const b = await build(
          'application/pdf',
          null,
          scenario === 'legacy without ownership' ? [] : [ownership],
        );
        const readable =
          scenario === 'expired' || scenario === 'expiry boundary';
        for (const reference of [
          { sharedResourceId: id(1) },
          { sharedResourceId: id(999) },
        ]) {
          if (readable && reference.sharedResourceId === id(1)) {
            await expect(
              b.signer.createSignedUrl(caller, reference),
            ).resolves.toHaveProperty('signedUrl');
            await expect(
              b.proxy.download(caller, reference),
            ).resolves.toHaveProperty('buffer');
            expect(b.from).toHaveBeenCalledWith('file-promoted');
          } else {
            await expect(
              b.signer.createSignedUrl(caller, reference),
            ).rejects.toThrow(new NotFoundException('Resource not found'));
            await expect(b.proxy.download(caller, reference)).rejects.toThrow(
              new NotFoundException('Resource not found'),
            );
          }
        }
        expect(b.from).toHaveBeenCalledTimes(readable ? 2 : 0);
      } finally {
        jest.useRealTimers();
      }
    },
  );
  it.each(['signed-url', 'download'] as const)(
    'refuses a school-B key planted through school-A resource creation (%s)',
    async (operation) => {
      const create = jest.fn(
        async ({
          data,
        }: {
          data: {
            organization_id: string;
            content: { file_paths: string[] };
            is_published: boolean;
          };
        }) => ({
          id: id(800),
          deleted_at: null,
          ...data,
        }),
      );
      const from = jest.fn().mockReturnValue({
        createSignedUrl: jest.fn().mockResolvedValue({
          data: { signedUrl: 'https://provider/foreign' },
          error: null,
        }),
        download: jest
          .fn()
          .mockResolvedValue({ data: new Blob(['foreign']), error: null }),
      });
      const module = await Test.createTestingModule({
        providers: [
          LibraryResourcesService,
          StorageService,
          StorageFilesService,
          {
            provide: PrismaService,
            useValue: {
              profiles: { findUnique: async () => ({ tenant_id: 'tenant-a' }) },
              organizations: { findFirst: async () => ({ id: 'school-a' }) },
              user_roles: {
                findMany: async () => [
                  { role: 'teacher', organization_id: 'school-a' },
                ],
              },
              shared_resources: {
                create,
                findFirst: async () => create.mock.results[0].value,
              },
              file_upload_intents: {
                findFirst: reservationReader([
                  {
                    path: 'tenant-a/foreign.pdf',
                    tenant_id: 'tenant-a',
                    organization_id: 'school-b',
                    consumed_at: new Date(),
                    expires_at: new Date(Date.now() + 3600000),
                  },
                ]),
              },
            },
          },
          {
            provide: SupabaseService,
            useValue: { getClient: () => ({ storage: { from } }) },
          },
        ],
      }).compile();
      const resource = await module.get(LibraryResourcesService).create(
        {
          title: 'Planted key',
          organization_id: 'school-a',
          file_paths: ['tenant-a/foreign.pdf'],
          is_published: true,
        },
        'teacher-a',
      );
      expect(resource.content).toEqual(
        expect.objectContaining({ file_paths: ['tenant-a/foreign.pdf'] }),
      );
      const reference = { sharedResourceId: resource.id };
      const result =
        operation === 'signed-url'
          ? module.get(StorageService).createSignedUrl(caller, reference)
          : module.get(StorageFilesService).download(caller, reference);
      await expect(result).rejects.toBeInstanceOf(NotFoundException);
      expect(from).not.toHaveBeenCalled();
    },
  );
  it.each([2, 3, 5, 6, 7, 999])(
    'refuses foreign-school, foreign-tenant, deleted, tampered, draft or missing resource %i before storage',
    async (n) => {
      const b = await build();
      await expect(
        b.signer.createSignedUrl(caller, { sharedResourceId: id(n) }),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        b.proxy.download(caller, { sharedResourceId: id(n) }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(b.from).not.toHaveBeenCalled();
    },
  );
  it('selects the indexed file only from its authoritative uploads reservation', async () => {
    const b = await build();
    await b.signer.createSignedUrl(caller, {
      sharedResourceId: id(1),
      fileIndex: 1,
    });
    expect(b.from).toHaveBeenCalledWith('file-promoted');
    expect(b.sign).toHaveBeenCalledWith('tenant-a/two.pdf/promoted', 300, {
      download: true,
    });
    expect(b.info).not.toHaveBeenCalled();
    await b.proxy.download(caller, { sharedResourceId: id(1) });
    expect(b.download).toHaveBeenCalledWith('tenant-a/one.pdf/promoted');
  });
  it('admits tenant-wide content and a tenant-wide principal within its tenant', async () => {
    const b = await build();
    await b.signer.createSignedUrl(caller, { sharedResourceId: id(4) });
    await b.signer.createSignedUrl(
      { ...caller, scope: { tenantWide: true, organizationIds: [] } },
      { sharedResourceId: id(2) },
    );
    expect(b.sign).toHaveBeenCalledTimes(2);
    await expect(
      b.signer.createSignedUrl(
        { ...caller, scope: { tenantWide: true, organizationIds: [] } },
        { sharedResourceId: id(3) },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
  it('refuses a caller with no school', async () => {
    const b = await build();
    await expect(
      b.signer.createSignedUrl(
        { ...caller, scope: { tenantWide: false, organizationIds: [] } },
        { sharedResourceId: id(1) },
      ),
    ).rejects.toThrow('No school scope');
    expect(b.from).not.toHaveBeenCalled();
  });
  it.each([-1, 2, 0.5])(
    'refuses a missing or invalid file index %s',
    async (fileIndex) => {
      const b = await build();
      await expect(
        b.signer.createSignedUrl(caller, {
          sharedResourceId: id(1),
          fileIndex,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(b.from).not.toHaveBeenCalled();
    },
  );
  it.each(['application/pdf', 'image/png', 'text/plain'])(
    'downloads even safe stored type %s when view requested',
    async (mimetype) => {
      const b = await build(mimetype);
      await b.signer.createSignedUrl(caller, {
        sharedResourceId: id(1),
        purpose: 'view',
      });
      expect(b.info).not.toHaveBeenCalled();
      expect(b.sign).toHaveBeenCalledWith('tenant-a/one.pdf/promoted', 300, {
        download: true,
      });
    },
  );
  it.each([
    'text/html',
    'image/svg+xml',
    'application/xml',
    'application/octet-stream',
    '',
  ])(
    'downloads unsafe or unknown stored type %s even when view requested',
    async (mimetype) => {
      const b = await build(mimetype);
      await b.signer.createSignedUrl(caller, {
        sharedResourceId: id(1),
        purpose: 'view',
      });
      expect(b.sign).toHaveBeenCalledWith('tenant-a/one.pdf/promoted', 300, {
        download: true,
      });
    },
  );
  it('fails closed on metadata failure', async () => {
    const b = await build('application/pdf', { message: 'missing' });
    await b.signer.createSignedUrl(caller, {
      sharedResourceId: id(1),
      purpose: 'view',
    });
    expect(b.sign).toHaveBeenCalledWith('tenant-a/one.pdf/promoted', 300, {
      download: true,
    });
  });
  it.each([
    {},
    { reservationId: id(1), sharedResourceId: id(1) },
    { sharedResourceId: id(1), bucket: 'uploads' },
    { sharedResourceId: id(1), path: 'tenant-a/one.pdf' },
    { reservationId: id(1), fileIndex: 1 },
    { reservationId: id(1), purpose: 'view' as const },
  ])(
    'refuses ambiguous and legacy references at the service boundary (%p)',
    async (dto) => {
      const b = await build();
      await expect(
        b.signer.createSignedUrl(caller, dto),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(b.from).not.toHaveBeenCalled();
    },
  );
  it.each([CreateSignedUrlDto, DownloadQueryDto])(
    'validates identifier requirements despite optional OpenAPI properties (%p)',
    async (metatype) => {
      const pipe = new BrightPathValidationPipe();
      await expect(
        pipe.transform({}, { type: 'body', metatype }),
      ).rejects.toThrow();
      await expect(
        pipe.transform({ sharedResourceId: id(1) }, { type: 'body', metatype }),
      ).resolves.toMatchObject({ sharedResourceId: id(1) });
      await expect(
        pipe.transform(
          { sharedResourceId: id(1), bucket: 'uploads' },
          { type: 'body', metatype },
        ),
      ).rejects.toThrow();
    },
  );
});
