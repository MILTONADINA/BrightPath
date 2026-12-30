import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { FileLifecycleService } from '../files/file-lifecycle.service';
import { FILE_SCANNER } from '../files/file-quarantine.helper';

export const caller = {
  tenantId: 'tenant-a',
  scope: { tenantWide: false, organizationIds: ['school-a'] },
};
export const reservationId = '00000000-0000-4000-8000-000000000001';
export const sharedResourceId = '00000000-0000-4000-8000-000000000002';
export const path = 'tenant-a/document/staging.pdf';
export const promotedPath = 'tenant-a/file-id/verified-digest';
export const references = [{ reservationId }, { sharedResourceId }];
export const operations = ['download', 'signed-url'] as const;
export const readCases = references.flatMap((reference) =>
  operations.map((operation) => ({ reference, operation })),
);

function field(actual: string | null, condition: unknown): boolean {
  if (condition === undefined) return true;
  if (typeof condition === 'string' || condition === null)
    return actual === condition;
  if (
    typeof condition === 'object' &&
    'in' in condition &&
    Array.isArray(condition.in)
  )
    return condition.in.includes(actual);
  throw new Error('Unsupported field predicate');
}

export async function buildPersistentRead() {
  const reservation = {
    id: reservationId,
    path,
    tenant_id: caller.tenantId,
    organization_id: 'school-a',
    consumed_at: new Date('2025-01-01T00:00:00Z') as Date | null,
    expires_at: new Date('2025-01-01T00:10:00Z'),
  };
  const record: {
    id: string;
    path: string;
    tenant_id: string;
    organization_id: string | null;
    lifecycle_state: string | null;
    custody_state: string | null;
    deleted_at: Date | null;
    promoted_object_ref: string | null;
    promoted_digest: string | null;
    verified_digest: string | null;
    promoted_path: string | null;
    confirmed_hash: string | null;
    confirmed_version: string | null;
  } = {
    id: 'file-id',
    path,
    tenant_id: caller.tenantId,
    organization_id: 'school-a',
    lifecycle_state: 'USABLE',
    custody_state: 'USABLE',
    deleted_at: null,
    promoted_object_ref: promotedPath,
    promoted_digest: 'digest',
    verified_digest: 'digest',
    promoted_path: null,
    confirmed_hash: null,
    confirmed_version: 'version-1',
  };
  function reservationMatches(
    where: Prisma.file_upload_intentsWhereInput,
  ): boolean {
    const expiry = where.expires_at;
    return (
      field(reservation.id, where.id) &&
      field(reservation.path, where.path) &&
      field(reservation.tenant_id, where.tenant_id) &&
      field(reservation.organization_id, where.organization_id) &&
      (where.consumed_at === undefined || reservation.consumed_at !== null) &&
      (expiry === undefined ||
        (typeof expiry === 'object' &&
          !(expiry instanceof Date) &&
          expiry.gt instanceof Date &&
          reservation.expires_at > expiry.gt)) &&
      (where.OR === undefined || where.OR.some(reservationMatches))
    );
  }
  function recordMatches(where: Prisma.file_recordsWhereInput): boolean {
    const and =
      where.AND === undefined
        ? []
        : Array.isArray(where.AND)
          ? where.AND
          : [where.AND];
    return (
      field(record.path, where.path) &&
      field(record.tenant_id, where.tenant_id) &&
      field(record.organization_id, where.organization_id) &&
      (where.deleted_at === undefined ||
        record.deleted_at === where.deleted_at) &&
      (where.OR === undefined || where.OR.some(recordMatches)) &&
      and.every(recordMatches)
    );
  }
  const reservationRead = jest.fn(
    ({ where }: { where: Prisma.file_upload_intentsWhereInput }) =>
      Promise.resolve(reservationMatches(where) ? reservation : null),
  );
  const recordRead = jest.fn(
    ({ where }: { where: Prisma.file_recordsWhereInput }) =>
      Promise.resolve(recordMatches(where) ? record : null),
  );
  const objects = new Map([
    [`uploads:${path}`, 'original staging bytes'],
    [`file-promoted:${promotedPath}`, 'verified promoted bytes'],
  ]);
  const download = jest.fn((bucket: string, key: string) =>
    Promise.resolve({
      data: new Blob([objects.get(`${bucket}:${key}`) ?? 'missing'], {
        type: 'application/pdf',
      }),
      error: null,
    }),
  );
  const sign = jest.fn((bucket: string, key: string) =>
    Promise.resolve({
      data: { signedUrl: `https://fixture.invalid/${bucket}/${key}` },
      error: null,
    }),
  );
  const from = jest.fn((bucket: string) => ({
    download: (key: string) => download(bucket, key),
    createSignedUrl: (key: string) => sign(bucket, key),
    list: (_directory: string, options: { search: string }) =>
      Promise.resolve({
        data: [{ name: options.search, metadata: { eTag: 'version-1' } }],
        error: null,
      }),
    copy: (source: string, destination: string) => {
      objects.set(
        `${bucket}:${destination}`,
        objects.get(`${bucket}:${source}`) ?? 'missing',
      );
      return Promise.resolve({ error: null });
    },
    upload: (key: string, bytes: Buffer) => {
      if (objects.has(`${bucket}:${key}`))
        return Promise.resolve({ error: { message: 'exists' } });
      objects.set(`${bucket}:${key}`, bytes.toString());
      return Promise.resolve({ error: null });
    },
  }));
  const module = await Test.createTestingModule({
    providers: [
      StorageService,
      StorageFilesService,
      FileLifecycleService,
      {
        provide: FILE_SCANNER,
        useValue: {
          policy_version: 'fixture-policy',
          scan: () => Promise.resolve('clean'),
        },
      },
      {
        provide: PrismaService,
        useValue: {
          file_upload_intents: { findFirst: reservationRead },
          file_records: {
            findFirst: recordRead,
            updateMany: ({ data }: { data: Record<string, unknown> }) => {
              Object.assign(record, data);
              return Promise.resolve({ count: 1 });
            },
          },
          shared_resources: {
            findFirst: () =>
              Promise.resolve({
                id: sharedResourceId,
                organization_id: 'school-a',
                is_published: true,
                content: { file_paths: [path] },
              }),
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
    module,
    reservation,
    record,
    reservationRead,
    recordRead,
    from,
    download,
    sign,
    objects,
    read: (
      operation: (typeof operations)[number],
      reference: (typeof references)[number],
    ) =>
      operation === 'download'
        ? module.get(StorageFilesService).download(caller, reference)
        : module.get(StorageService).createSignedUrl(caller, reference),
  };
}
