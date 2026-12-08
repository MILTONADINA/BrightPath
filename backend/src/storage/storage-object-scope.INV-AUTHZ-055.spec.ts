// INV-AUTHZ-055 (SEC-014): attack spec for the storage proxy and signed-URL
// minter. A school-A principal must not reach a school-B or other-tenant
// object by id or by any crafted path, and a signed URL is bound to the one
// server-derived key and the download purpose.
import {
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { StorageService } from './storage.service';
import { StorageFilesService } from './storage-files.service';
import { CreateSignedUrlDto } from './dto/create-signed-url.dto';
import { DownloadQueryDto } from './dto/storage-files.dto';
import { servableStorageRecord } from './storage-servable.spec-helper';
import {
  STORAGE_PROXY_BUCKET,
  storageCallerFromRequest,
  type StorageCaller,
} from './storage-object-scope.helper';

// ---------------------------------------------------------------- doubles

interface ReservationRow {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  path: string;
  consumed_at: Date | null;
  expires_at: Date;
}

type Where = Prisma.file_upload_intentsWhereInput;

function matchField(actual: string | Date | null, cond: unknown): boolean {
  if (cond === undefined) return true;
  if (cond === null) return actual === null;
  if (typeof cond === 'string') return actual === cond;
  if (typeof cond === 'object' && 'not' in cond && cond.not === null) {
    return actual !== null;
  }
  if (typeof cond === 'object' && 'in' in cond && Array.isArray(cond.in)) {
    return cond.in.some((v: unknown) => v === actual);
  }
  if (typeof cond === 'object' && 'gt' in cond && cond.gt instanceof Date) {
    return actual instanceof Date && actual > cond.gt;
  }
  throw new Error('prisma double: unsupported where shape');
}

function matches(row: ReservationRow, where: Where): boolean {
  const {
    OR,
    id,
    tenant_id,
    consumed_at,
    expires_at,
    organization_id,
    ...rest
  } = where;
  if (Object.keys(rest).length > 0) {
    throw new Error('prisma double: unsupported where key');
  }
  return (
    matchField(row.id, id) &&
    matchField(row.tenant_id, tenant_id) &&
    matchField(row.consumed_at, consumed_at) &&
    matchField(row.expires_at, expires_at) &&
    matchField(row.organization_id, organization_id) &&
    (OR === undefined || OR.some((branch) => matches(row, branch)))
  );
}

class PrismaDouble {
  readonly wheres: Where[] = [];
  constructor(private readonly rows: ReservationRow[]) {}
  readonly file_records = {
    findFirst: async ({ where }: { where: Prisma.file_recordsWhereInput }) => {
      if (typeof where.path !== 'string')
        throw new Error('Expected exact file path');
      return servableStorageRecord(where.path);
    },
  };
  readonly file_upload_intents = {
    findFirst: async (args: {
      where: Where;
    }): Promise<{ path: string } | null> => {
      this.wheres.push(args.where);
      const row = this.rows.find((r) => matches(r, args.where));
      return row ? { path: row.path } : null;
    },
  };
}

interface SignCall {
  bucket: string;
  path: string;
  ttl: number;
  opts: { download?: boolean } | undefined;
}

class SupabaseDouble {
  readonly signs: SignCall[] = [];
  readonly reads: Array<{ bucket: string; path: string }> = [];
  getClient() {
    return {
      storage: {
        from: (bucket: string) => ({
          download: async (path: string) => {
            this.reads.push({ bucket, path });
            const bytes = new TextEncoder().encode(`${bucket}:${path}`);
            return {
              data: {
                size: bytes.byteLength,
                type: 'application/pdf',
                arrayBuffer: async () => bytes.buffer,
              },
              error: null,
            };
          },
          createSignedUrl: async (
            path: string,
            ttl: number,
            opts?: { download?: boolean },
          ) => {
            this.signs.push({ bucket, path, ttl, opts });
            return {
              data: { signedUrl: `https://provider/sign/${bucket}/${path}` },
              error: null,
            };
          },
        }),
      },
    };
  }
}

// ---------------------------------------------------------------- fixtures

const UUID = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const HOUR = 3_600_000;
const confirmed = new Date(Date.now() - HOUR);
const future = new Date(Date.now() + HOUR);
const past = new Date(Date.now() - HOUR);

const row = (n: number, over: Partial<ReservationRow>): ReservationRow => ({
  id: UUID(n),
  tenant_id: 'tenant-a',
  organization_id: 'school-a',
  path: `tenant-a/attachment/2026/obj-${n}.pdf`,
  consumed_at: confirmed,
  expires_at: future,
  ...over,
});

const OWN = row(1, {});
const OTHER_SCHOOL = row(2, { organization_id: 'school-b' });
const OTHER_TENANT = row(3, {
  tenant_id: 'tenant-b',
  organization_id: 'school-x',
  path: 'tenant-b/attachment/2026/obj-3.pdf',
});
const EXPIRED_UNCONFIRMED = row(4, { consumed_at: null, expires_at: past });
const ACTIVE_UNCONFIRMED = row(5, { consumed_at: null, expires_at: future });
const EXPIRED_CONFIRMED = row(6, { expires_at: past });
const TAMPERED_KEYS = [
  'tenant-a/../tenant-b/attachment/2026/obj-3.pdf',
  'tenant-a/%2e%2e/tenant-b/attachment/2026/obj-3.pdf',
  'tenant-a/attachment%2f..%2f..%2ftenant-b%2fobj-3.pdf',
  'tenant-a//attachment/2026/obj.pdf',
  'tenant-a/./attachment/obj.pdf',
  '/tenant-b/attachment/2026/obj-3.pdf',
  'tenant-a\\..\\tenant-b\\obj-3.pdf',
  'tenant-b/attachment/2026/obj-3.pdf',
];
const TAMPERED = TAMPERED_KEYS.map((path, i) => row(100 + i, { path }));
const UNKNOWN_ID = UUID(999);

const schoolA: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};
const CALLER_A: StorageCaller = { tenantId: 'tenant-a', scope: schoolA };
const CALLER_TENANT_B: StorageCaller = {
  tenantId: 'tenant-b',
  scope: { tenantWide: false, organizationIds: ['school-a'] },
};
const NO_SCHOOL: StorageCaller = {
  tenantId: 'tenant-a',
  scope: { tenantWide: false, organizationIds: [] },
};

async function build() {
  const prisma = new PrismaDouble([
    OWN,
    OTHER_SCHOOL,
    OTHER_TENANT,
    EXPIRED_UNCONFIRMED,
    ACTIVE_UNCONFIRMED,
    EXPIRED_CONFIRMED,
    ...TAMPERED,
  ]);
  const supabase = new SupabaseDouble();
  const moduleRef = await Test.createTestingModule({
    providers: [
      StorageService,
      StorageFilesService,
      { provide: PrismaService, useValue: prisma },
      { provide: SupabaseService, useValue: supabase },
    ],
  }).compile();
  return {
    prisma,
    supabase,
    signer: moduleRef.get(StorageService),
    proxy: moduleRef.get(StorageFilesService),
  };
}

type Built = Awaited<ReturnType<typeof build>>;

/** Both routes, called the way the controller calls them. */
const ROUTES = {
  download: (b: Built, caller: StorageCaller, id: string) =>
    b.proxy.download(caller, id),
  'signed-url': (b: Built, caller: StorageCaller, id: string) =>
    b.signer.createSignedUrl(caller, { reservationId: id }),
} as const;
const ROUTE_NAMES = ['download', 'signed-url'] as const;

async function refusal(p: Promise<unknown>): Promise<HttpException> {
  try {
    await p;
  } catch (e) {
    if (e instanceof HttpException) return e;
    throw e;
  }
  throw new Error('expected a refusal, got success');
}

const pipe = new BrightPathValidationPipe();
async function validate(
  metatype: typeof DownloadQueryDto | typeof CreateSignedUrlDto,
  value: Record<string, unknown>,
): Promise<'accepted' | 'rejected'> {
  try {
    await pipe.transform(value, { type: 'body', metatype });
    return 'accepted';
  } catch {
    return 'rejected';
  }
}

// ---------------------------------------------------------------- attacks

describe('INV-AUTHZ-055 storage proxy + signed-URL scope (SEC-014)', () => {
  it('accepts reservation requests with the generated SDK defaults', async () => {
    const b = await build();
    const reference = {
      reservationId: OWN.id,
      fileIndex: 0,
      purpose: 'download' as const,
    };
    await b.signer.createSignedUrl(CALLER_A, reference);
    await b.proxy.download(CALLER_A, reference);
    expect(b.supabase.signs).toEqual([
      {
        bucket: STORAGE_PROXY_BUCKET,
        path: `${OWN.path}/promoted`,
        ttl: 300,
        opts: { download: true },
      },
    ]);
    expect(b.supabase.reads).toEqual([
      { bucket: STORAGE_PROXY_BUCKET, path: `${OWN.path}/promoted` },
    ]);
  });

  describe.each(ROUTE_NAMES)('%s', (name) => {
    const call = ROUTES[name];

    it('serves the caller-school object from the server-derived key only', async () => {
      const b = await build();
      await call(b, CALLER_A, OWN.id);
      const touched = name === 'download' ? b.supabase.reads : b.supabase.signs;
      expect(touched).toEqual([
        expect.objectContaining({
          bucket: STORAGE_PROXY_BUCKET,
          path: `${OWN.path}/promoted`,
        }),
      ]);
    });

    it('answers another school object by id exactly like an unknown id (404)', async () => {
      const b = await build();
      const foreign = await refusal(call(b, CALLER_A, OTHER_SCHOOL.id));
      const unknown = await refusal(call(b, CALLER_A, UNKNOWN_ID));
      expect(foreign).toBeInstanceOf(NotFoundException);
      expect([foreign.getStatus(), foreign.getResponse()]).toEqual([
        unknown.getStatus(),
        unknown.getResponse(),
      ]);
      expect(b.supabase.reads).toEqual([]);
      expect(b.supabase.signs).toEqual([]);
    });

    it('predicates tenant AND school on the reservation read', async () => {
      const b = await build();
      await call(b, CALLER_A, OWN.id);
      expect(b.prisma.wheres[0]).toMatchObject({
        id: OWN.id,
        tenant_id: 'tenant-a',
        OR: [
          { organization_id: { in: ['school-a'] } },
          { organization_id: null },
        ],
      });
    });

    it('refuses an other-tenant reservation (404) and never reaches storage', async () => {
      const b = await build();
      const err = await refusal(call(b, CALLER_TENANT_B, OWN.id));
      expect(err).toBeInstanceOf(NotFoundException);
      expect(b.prisma.wheres[0]).toMatchObject({ tenant_id: 'tenant-b' });
      expect(b.supabase.reads).toEqual([]);
      expect(b.supabase.signs).toEqual([]);
    });

    it.each([
      ['expired, never confirmed', EXPIRED_UNCONFIRMED.id],
      ['active, not yet confirmed', ACTIVE_UNCONFIRMED.id],
      ['expired, confirmed', EXPIRED_CONFIRMED.id],
    ])(
      'checks confirmation, not upload expiry, for a %s reservation',
      async (_label, id) => {
        const b = await build();
        if (id === EXPIRED_CONFIRMED.id) {
          await expect(call(b, CALLER_A, id)).resolves.toBeDefined();
          const touched =
            name === 'download' ? b.supabase.reads : b.supabase.signs;
          expect(touched).toEqual([
            expect.objectContaining({
              bucket: STORAGE_PROXY_BUCKET,
              path: `${EXPIRED_CONFIRMED.path}/promoted`,
            }),
          ]);
          return;
        }
        expect(await refusal(call(b, CALLER_A, id))).toBeInstanceOf(
          NotFoundException,
        );
        expect(b.supabase.reads).toEqual([]);
        expect(b.supabase.signs).toEqual([]);
      },
    );

    it.each(TAMPERED.map((r) => [r.path, r.id]))(
      'refuses a stored key that escapes the tenant prefix: %s',
      async (_path, id) => {
        const b = await build();
        expect(await refusal(call(b, CALLER_A, id))).toBeInstanceOf(
          NotFoundException,
        );
        expect(b.supabase.reads).toEqual([]);
        expect(b.supabase.signs).toEqual([]);
      },
    );

    it('fails closed for a caller whose authorizing rows name no school (403, no read)', async () => {
      const b = await build();
      expect(await refusal(call(b, NO_SCHOOL, OWN.id))).toBeInstanceOf(
        ForbiddenException,
      );
      expect(b.prisma.wheres).toEqual([]);
    });
  });

  describe('crafted path / bucket input is never accepted', () => {
    const CRAFTED = [
      'tenant-a/attachment/2026/obj-2.pdf',
      'tenant-a/../tenant-b/attachment/2026/obj-3.pdf',
      'tenant-a/%2e%2e/tenant-b/obj-3.pdf',
      'tenant-a//attachment/obj-2.pdf',
      '/tenant-b/attachment/2026/obj-3.pdf',
      'tenant-a%2f..%2ftenant-b%2fobj-3.pdf',
      '..%5ctenant-b%5cobj-3.pdf',
    ];
    const DTOS = [DownloadQueryDto, CreateSignedUrlDto] as const;

    it.each(
      DTOS.flatMap((dto) =>
        CRAFTED.map((path) => [dto.name, dto, path] as const),
      ),
    )(
      '%s rejects a client path %s (as path, as id, or beside a valid id)',
      async (_n, dto, path) => {
        expect(await validate(dto, { bucket: 'shared-resources', path })).toBe(
          'rejected',
        );
        expect(await validate(dto, { reservationId: path })).toBe('rejected');
        expect(await validate(dto, { reservationId: OWN.id, path })).toBe(
          'rejected',
        );
      },
    );

    it.each(DTOS.map((dto) => [dto.name, dto] as const))(
      '%s rejects a bucket-name switch and accepts only a reservation id',
      async (_n, dto) => {
        expect(
          await validate(dto, {
            reservationId: OWN.id,
            bucket: 'student-photos',
          }),
        ).toBe('rejected');
        expect(await validate(dto, { reservationId: OWN.id })).toBe('accepted');
      },
    );
  });

  describe('a signed URL is one object, one purpose, short-lived', () => {
    it('binds the signature to the reservation key with a download disposition', async () => {
      const b = await build();
      const { signedUrl } = await b.signer.createSignedUrl(CALLER_A, {
        reservationId: OWN.id,
        expiresIn: 120,
      });
      expect(b.supabase.signs).toEqual([
        {
          bucket: STORAGE_PROXY_BUCKET,
          path: `${OWN.path}/promoted`,
          ttl: 120,
          opts: { download: true },
        },
      ]);
      expect(signedUrl).toContain(`${OWN.path}/promoted`);
      expect(signedUrl).not.toContain(OTHER_SCHOOL.path);
    });

    it('a URL minted for one object grants no second object: the next mint is authorized afresh', async () => {
      const b = await build();
      await b.signer.createSignedUrl(CALLER_A, { reservationId: OWN.id });
      await refusal(
        b.signer.createSignedUrl(CALLER_A, { reservationId: OTHER_SCHOOL.id }),
      );
      expect(b.supabase.signs.map((s) => s.path)).toEqual([
        `${OWN.path}/promoted`,
      ]);
      expect(b.prisma.wheres.map((w) => w.id)).toEqual([
        OWN.id,
        OTHER_SCHOOL.id,
      ]);
    });

    it.each([3600, 99_999, undefined])(
      'grants at most 300 s whatever the request asks (%p)',
      async (expiresIn) => {
        const b = await build();
        await b.signer.createSignedUrl(CALLER_A, {
          reservationId: OWN.id,
          expiresIn,
        });
        expect(b.supabase.signs[0].ttl).toBe(300);
      },
    );

    it('the published request bound refuses a lifetime over 3600 s', async () => {
      expect(
        await validate(CreateSignedUrlDto, {
          reservationId: OWN.id,
          expiresIn: 3601,
        }),
      ).toBe('rejected');
    });
  });

  describe('caller scope comes only from the authenticated principal + RolesGuard', () => {
    it('ignores school/tenant claims in headers, query and body', () => {
      const req = {
        user: { sub: 'u-1', tenant_id: 'tenant-a' },
        organizationScope: schoolA,
        headers: { 'x-tenant-id': 'tenant-b', 'x-school-id': 'school-b' },
        query: { schoolId: 'school-b', tenantId: 'tenant-b' },
        body: { organizationId: 'school-b' },
      };
      expect(storageCallerFromRequest(req)).toEqual({
        ...CALLER_A,
        userId: 'u-1',
      });
    });

    it('a request RolesGuard gave no school scope resolves to no authority', async () => {
      const caller = storageCallerFromRequest({
        user: { sub: 'u-1', tenant_id: 'tenant-a' },
      });
      const b = await build();
      expect(await refusal(b.proxy.download(caller, OWN.id))).toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('a principal with no tenant is refused', () => {
      expect(() => storageCallerFromRequest({ user: { sub: 'u-1' } })).toThrow(
        HttpException,
      );
    });
  });
});
