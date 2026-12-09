import { Test } from '@nestjs/testing';
import { FileCategory, FILE_SIZE_LIMITS } from './dto';
import { FileReservationService } from './file-reservation.service';
import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { FilesUploadService } from './files-upload.service';
import { FilesStorageService } from './files-storage.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { FILE_OBJECT_STORE, STAGING_BUCKET } from './file-object-store.port';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  scope,
  seedIntent,
  TENANT,
  ACTOR,
} from './file-lifecycle.spec-helper';

const PNG = Buffer.from('89504e470d0a1a0a0000000049454e44', 'hex');
const JPEG = Buffer.from('ffd8ff00010203', 'hex');
const HTML = Buffer.from('<!doctype html><script>alert(1)</script>');
const EXE = Buffer.from('4d5a90000300000004000000ffff0000', 'hex');

async function world() {
  const prisma = fakePrisma();
  const store = new InMemoryObjectStore();
  let bytes = PNG;
  const storage = {
    createSignedUploadUrl: jest.fn().mockResolvedValue({
      data: {
        signedUrl: 'https://storage.example.test/upload',
        token: 'opaque',
      },
      error: null,
    }),
    list: jest.fn(async () => ({
      data: [
        {
          name: 'object.png',
          metadata: { mimetype: 'image/png', size: bytes.length },
        },
      ],
      error: null,
    })),
    download: jest.fn(async () => ({
      data: { arrayBuffer: async () => Uint8Array.from(bytes).buffer },
      error: null,
    })),
    remove: jest.fn().mockResolvedValue({ error: null }),
  };
  const module = await Test.createTestingModule({
    providers: [
      FileReservationService,
      FileQuarantineConfirmService,
      FilesUploadService,
      FilesStorageService,
      { provide: PrismaService, useValue: prisma },
      { provide: FILE_OBJECT_STORE, useValue: store },
      {
        provide: SupabaseService,
        useValue: { getClient: () => ({ storage: { from: () => storage } }) },
      },
    ],
  }).compile();
  return {
    prisma,
    store,
    storage,
    bytes: (value: Buffer) => {
      bytes = value;
    },
    reservations: module.get(FileReservationService),
    confirmations: module.get(FileQuarantineConfirmService),
    legacyReservations: module.get(FilesUploadService),
    legacyConfirmations: module.get(FilesStorageService),
  };
}

describe('INV-STORAGE-031 upload content contract', () => {
  beforeEach(() => grantCapabilities('all'));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['HTML', HTML],
    ['executable', EXE],
    ['wrong raster type', JPEG],
  ])(
    'refuses %s declared as PNG before registration or promotion',
    async (_label, bytes) => {
      const w = await world();
      const intent = await seedIntent(w.prisma, {
        category: 'avatar',
        mime_type: 'image/png',
        size_bytes: BigInt(bytes.length),
      });
      w.store.put(STAGING_BUCKET, String(intent.path), bytes);
      await expect(
        w.confirmations.confirmIntoQuarantine(scope(), String(intent.id)),
      ).rejects.toMatchObject({ details: { reason: 'SIGNATURE_MISMATCH' } });
      expect(w.prisma.file_records.rows).toHaveLength(0);
      expect(intent.consumed_at).toBeNull();
      expect([...w.store.objects.keys()]).toEqual([
        `${STAGING_BUCKET}/${String(intent.path)}`,
      ]);
    },
  );

  it('accepts matching allowed PNG only into quarantine, never a read URL', async () => {
    const w = await world();
    const intent = await seedIntent(w.prisma, {
      category: 'avatar',
      mime_type: 'image/png',
      size_bytes: BigInt(PNG.length),
    });
    w.store.put(STAGING_BUCKET, String(intent.path), PNG);
    const result = await w.confirmations.confirmIntoQuarantine(
      scope(),
      String(intent.id),
    );
    expect(result).toMatchObject({ state: 'QUARANTINED', attached: false });
    expect(w.prisma.file_records.rows[0]).toMatchObject({
      url: '',
      promoted_object_ref: null,
    });
  });

  it('rechecks purpose at confirmation even when the byte signature matches', async () => {
    const w = await world();
    const bytes = Buffer.from('%PDF-1.7\nbody');
    const intent = await seedIntent(w.prisma, {
      category: 'avatar',
      mime_type: 'application/pdf',
      size_bytes: BigInt(bytes.length),
    });
    w.store.put(STAGING_BUCKET, String(intent.path), bytes);
    await expect(
      w.confirmations.confirmIntoQuarantine(scope(), String(intent.id)),
    ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
    expect(w.prisma.file_records.rows).toHaveLength(0);
  });

  it('rechecks the category size ceiling before reading bytes at confirmation', async () => {
    const w = await world();
    const intent = await seedIntent(w.prisma, {
      category: 'avatar',
      mime_type: 'image/png',
      size_bytes: BigInt(FILE_SIZE_LIMITS.avatar + 1),
    });
    const read = jest.spyOn(w.store, 'readObject');
    await expect(
      w.confirmations.confirmIntoQuarantine(scope(), String(intent.id)),
    ).rejects.toMatchObject({ code: 'FILE.SIZE_EXCEEDED' });
    expect(read).not.toHaveBeenCalled();
    expect(w.prisma.file_records.rows).toHaveLength(0);
  });

  it.each([
    PNG.subarray(0, PNG.length - 1),
    Buffer.concat([PNG, Buffer.from([0])]),
  ])('enforces exact reserved size at confirmation', async (bytes) => {
    const w = await world();
    const intent = await seedIntent(w.prisma, {
      category: 'avatar',
      mime_type: 'image/png',
      size_bytes: BigInt(PNG.length),
    });
    w.store.put(STAGING_BUCKET, String(intent.path), bytes);
    await expect(
      w.confirmations.confirmIntoQuarantine(scope(), String(intent.id)),
    ).rejects.toMatchObject({ details: { reason: 'SIZE_MISMATCH' } });
    expect(w.prisma.file_records.rows).toHaveLength(0);
  });

  it.each([
    ['  photo\r\n  .png  ', 'photo .png'],
    ['../folder\\photo.png', 'photo.png'],
    ['..photo\u202e.png', 'photo .png'],
    ['...\u0000', 'download'],
    ['e\u0301.png', 'é.png'],
    ['a'.repeat(260), 'a'.repeat(255)],
  ])(
    'normalises display name %j at both reservation boundaries',
    async (name, expected) => {
      const w = await world();
      await w.reservations.reserve(scope(), {
        category: FileCategory.AVATAR,
        fileName: name,
        mimeType: 'image/png',
        sizeBytes: PNG.length,
      });
      await w.legacyReservations.requestUploadUrl(
        {
          category: FileCategory.AVATAR,
          filename: name,
          mimeType: 'image/png',
          fileSize: PNG.length,
        },
        TENANT,
        ACTOR,
      );
      expect(w.prisma.file_upload_intents.rows.map((r) => r.file_name)).toEqual(
        [expected, expected],
      );
      expect(
        w.prisma.file_upload_intents.rows.every(
          (r) => !String(r.path).includes('photo'),
        ),
      ).toBe(true);
    },
  );

  it.each([
    ['HTML', HTML],
    ['executable', EXE],
    ['JPEG', JPEG],
    ['oversized PNG', Buffer.concat([PNG, PNG])],
  ])(
    'legacy confirm refuses %s despite image/png provider metadata',
    async (_label, bytes) => {
      const w = await world();
      w.bytes(bytes);
      const path = `${TENANT}/avatar/2026/object.png`;
      const intent = await seedIntent(w.prisma, {
        path,
        category: 'avatar',
        mime_type: 'image/png',
        size_bytes: BigInt(PNG.length),
      });
      // Metadata itself lies about size as well as type; inspect must check actual bytes.
      w.storage.list.mockResolvedValue({
        data: [
          {
            name: 'object.png',
            metadata: { mimetype: 'image/png', size: PNG.length },
          },
        ],
        error: null,
      });
      await expect(
        w.legacyConfirmations.confirmUpload(
          {
            intentId: String(intent.id),
            category: FileCategory.AVATAR,
            path,
            organizationId: null,
          },
          TENANT,
          ACTOR,
          'ignored.png',
          'image/png',
          PNG.length,
        ),
      ).rejects.toMatchObject({
        code: expect.stringMatching(/^FILE\./),
      });
      expect(w.prisma.file_records.rows).toHaveLength(0);
      expect(intent.consumed_at).toBeNull();
    },
  );

  it('legacy confirmation accepts matching reserved bytes into quarantine only', async () => {
    const w = await world();
    const path = `${TENANT}/avatar/2026/object.png`;
    const intent = await seedIntent(w.prisma, {
      path,
      category: 'avatar',
      mime_type: 'image/png',
      size_bytes: BigInt(PNG.length),
    });
    await expect(
      w.legacyConfirmations.confirmUpload(
        {
          intentId: String(intent.id),
          category: FileCategory.AVATAR,
          path,
          organizationId: null,
        },
        TENANT,
        ACTOR,
        'ignored.png',
        'image/png',
        PNG.length,
      ),
    ).resolves.toMatchObject({ url: '' });
    expect(w.prisma.file_records.rows).toHaveLength(1);
    expect(w.prisma.file_records.rows[0]).toMatchObject({
      lifecycle_state: 'QUARANTINED',
      url: '',
      mime_type: 'image/png',
      size_bytes: BigInt(PNG.length),
    });
    expect(intent.consumed_at).toBeInstanceOf(Date);
  });
});
