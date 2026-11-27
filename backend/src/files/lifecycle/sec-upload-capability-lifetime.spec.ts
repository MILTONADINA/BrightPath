/**
 * INV-STORAGE-010 regression (red-team sec-upload-capability CONFIRMED-1).
 *
 * Supabase signed upload URLs carry a provider-fixed lifetime (about 2 h)
 * that `createSignedUploadUrl` cannot shorten. The 600 s reservation used to
 * be reported as the capability expiry, and nothing ever retired a RESERVED
 * object whose capability outlived it. These specs prove that:
 * - the disclosed capability expiry is the provider's real expiry;
 * - confirm refuses bytes created outside the reservation window;
 * - cleanup expires RESERVED objects only once every capability is dead.
 */
import { createHash } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import { FilesCleanupService } from '../usage/files-cleanup.service';
import { SupabaseFileObjectStore } from './file-object-store';
import { FileReservationService } from './file-reservation.service';
import { FileConfirmationService } from './file-confirmation.service';
import {
  PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS,
  ABANDONED_RESERVATION_GRACE_SECONDS,
} from './file-lifecycle-policy';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  PDF_HEAD,
  SCHOOL_A,
  callerFor,
  seedSchoolAuthority,
} from './file-lifecycle-fakes.spec-helper';

jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_OPERATIONS_ENABLED: true,
  FILE_TENANT_BYTE_QUOTA: BigInt(1_000_000_000),
}));
jest.mock(
  '../../common/capabilities/durable-process-files-intake.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-files-intake.capabilities',
    ),
    isDurableProcessFilesIntakeGranted: (_op: string, roles: string[]) =>
      roles.includes('teacher'),
  }),
);

const BYTES = Buffer.concat([Buffer.from(PDF_HEAD), Buffer.alloc(1016, 7)]);
const SHA = createHash('sha256').update(BYTES).digest('hex');
const segment = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const providerToken = (expSeconds: number) =>
  `${segment({ alg: 'HS256' })}.${segment({ exp: expSeconds })}.signature`;

const supabaseWith = (storage: Record<string, jest.Mock>) =>
  ({
    getClient: () => ({
      storage: { from: jest.fn().mockReturnValue(storage) },
    }),
  }) as never;

const reserveDto = () =>
  Object.assign(new DurableProcessReserveFileDto(), {
    purpose: 'document',
    scope_ref: SCHOOL_A,
    expected_bytes: BYTES.byteLength,
    content_type: 'application/pdf',
    checksum: SHA,
    intent_id: '66666666-6666-4666-8666-666666666666',
  });

describe('INV-STORAGE-010 upload capability lifetime is disclosed truthfully', () => {
  it('reports the provider token expiry, not the shorter reservation expiry', async () => {
    const providerExp =
      Math.floor(Date.now() / 1000) + PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS;
    const storage = {
      createSignedUploadUrl: jest.fn().mockResolvedValue({
        data: {
          signedUrl: 'https://storage.example.test/upload',
          token: providerToken(providerExp),
        },
        error: null,
      }),
    };
    const db = new FakeLifecycleDb();
    seedSchoolAuthority(db);
    const reservations = new FileReservationService(
      db.client,
      new SupabaseFileObjectStore(supabaseWith(storage)),
    );
    const reserved = await reservations.reserve(reserveDto(), callerFor());

    expect(reserved.capability.expires_at).toBe(
      new Date(providerExp * 1000).toISOString(),
    );
    expect(Date.parse(reserved.capability.expires_at)).toBeGreaterThan(
      Date.parse(reserved.expires_at),
    );
  });

  it('falls back to the documented provider lifetime when the token is opaque', async () => {
    const storage = {
      createSignedUploadUrl: jest.fn().mockResolvedValue({
        data: {
          signedUrl: 'https://storage.example.test/upload',
          token: 'opaque',
        },
        error: null,
      }),
    };
    const before = Date.now();
    const capability = await new SupabaseFileObjectStore(
      supabaseWith(storage),
    ).issueUploadCapability('p');
    expect(capability.expires_at.getTime()).toBeGreaterThanOrEqual(
      before + PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS * 1000,
    );
  });

  it('inspect reports the provider object creation time, or none', async () => {
    const created = '2026-11-26T10:00:00.000Z';
    const storage = {
      download: jest.fn().mockResolvedValue({
        data: {
          arrayBuffer: async () => Uint8Array.from(BYTES).buffer,
          size: BYTES.byteLength,
        },
        error: null,
      }),
      info: jest
        .fn()
        .mockResolvedValue({ data: { createdAt: created }, error: null }),
    };
    const store = new SupabaseFileObjectStore(supabaseWith(storage));
    expect((await store.inspect('p', BYTES.byteLength))?.created_at).toEqual(
      new Date(created),
    );
    storage.info.mockResolvedValue({ data: null, error: { message: 'x' } });
    expect((await store.inspect('p', BYTES.byteLength))?.created_at).toBeNull();
  });
});

describe('INV-STORAGE-010 confirm binds the stored object to the reservation window', () => {
  let db: FakeLifecycleDb;
  let store: FakeObjectStore;
  let confirmations: FileConfirmationService;
  let ref: string;

  const storeBytes = (createdAt: Date | null) =>
    store.stored.set(db.objects[0].server_path, {
      bytes: BYTES.byteLength,
      sha256: SHA,
      head: new Uint8Array(BYTES.subarray(0, 16)),
      created_at: createdAt,
    });
  const confirm = () =>
    confirmations.confirm(
      ref,
      { bytes: BYTES.byteLength, checksum: SHA },
      callerFor(),
    );

  beforeEach(async () => {
    db = new FakeLifecycleDb();
    store = new FakeObjectStore();
    seedSchoolAuthority(db);
    confirmations = new FileConfirmationService(db.client, store);
    ref = (
      await new FileReservationService(db.client, store).reserve(
        reserveDto(),
        callerFor(),
      )
    ).reservation_ref;
  });

  it.each([
    [
      'created before the reservation',
      () => new Date(db.reservations[0].created_at.getTime() - 1000),
    ],
    [
      'created after the reservation expired',
      () => new Date(db.reservations[0].expires_at.getTime() + 1000),
    ],
    ['with no provider creation time', () => null],
  ])(
    'refuses an object %s and leaves it RESERVED',
    async (_label, createdAt) => {
      storeBytes(createdAt());
      await expect(confirm()).rejects.toMatchObject({
        code: ErrorCode.FILE_RESERVATION_INVALID,
      });
      expect(db.objects[0].state).toBe('RESERVED');
    },
  );

  it('confirms an object created inside the reservation window', async () => {
    storeBytes(new Date(db.reservations[0].created_at.getTime() + 1));
    await expect(confirm()).resolves.toMatchObject({ state: 'QUARANTINED' });
  });
});

describe('INV-STORAGE-010 cleanup retires RESERVED objects once every capability is dead', () => {
  it('expires abandoned reservations past the provider lifetime before selecting a candidate', async () => {
    const order: string[] = [];
    const prisma = {
      $executeRaw: jest.fn().mockImplementation((sql: TemplateStringsArray) => {
        order.push(sql.join('?').includes("'EXPIRED'") ? 'expire' : 'recover');
        return Promise.resolve(0);
      }),
      $queryRaw: jest.fn().mockImplementation(() => {
        order.push('select');
        return Promise.resolve([]);
      }),
    };
    const service = new FilesCleanupService(prisma as never, {} as never, {
      attach: false,
      read: false,
      cleanup: true,
    });
    await service.runOnce();

    const expireCall = prisma.$executeRaw.mock.calls.find((call) =>
      (call[0] as TemplateStringsArray).join('?').includes("'EXPIRED'"),
    );
    expect(expireCall).toBeDefined();
    const sql = (expireCall![0] as TemplateStringsArray).join('?');
    expect(sql).toMatch(/state = 'RESERVED'/);
    expect(sql).toMatch(/r\.tenant_id = c\.tenant_id/);
    expect(sql).toMatch(/r\.organization_id = c\.organization_id/);
    expect(sql).toMatch(/r\.expires_at > now\(\) - make_interval/);
    expect(expireCall!.slice(1)).toContain(ABANDONED_RESERVATION_GRACE_SECONDS);
    expect(ABANDONED_RESERVATION_GRACE_SECONDS).toBeGreaterThanOrEqual(
      PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS,
    );
    expect(order.indexOf('expire')).toBeLessThan(order.indexOf('select'));
  });
});
