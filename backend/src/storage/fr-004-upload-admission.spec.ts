import { Logger } from '@nestjs/common';
import { StorageFilesService } from './storage-files.service';
import { admitStorageUpload } from './storage-upload-admission.helper';
import { StorageTransferErrorCode } from './storage-transfer.errors';

/**
 * Feature 79 FR-004 (BP-BLUEPRINT-0422-001) on the generic storage proxy
 * (`shared-resources`, `student-photos`): admission by DETECTED type before any
 * byte reaches storage. A PNG-labelled executable is refused (415) and nothing
 * is stored; a label that disagrees with the bytes and script-capable markup
 * are stored as octet-stream; the rejection log carries no filename, bytes or
 * tenant.
 *
 * Since feature 26 FR-012 (BP-FILE-TRANSFER-001) the caller-chosen
 * bucket/path proxy upload accepts NO bytes: it is refused before any byte,
 * tenant lookup or provider call, and uploads go through a server-issued
 * reservation. FR-004 ("reservation ... detected type ... on every upload
 * path") therefore holds on that route by refusal; the detected-type rules
 * are pinned on `admitStorageUpload`, the proxy's admission function.
 */

const TENANT = 'tenant-secret-7f3a';
const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01,
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PE = Buffer.concat([
  Buffer.from('MZ'),
  Buffer.from('SECRETBYTES-payload'),
]);
const WASM = Buffer.concat([
  Buffer.from([0x00, 0x61, 0x73, 0x6d]),
  Buffer.from('SECRETBYTES'),
]);
const HTML = Buffer.from('<!doctype html><script>alert(1)</script>');

const file = (
  mimetype: string,
  buffer: Buffer,
  originalname = 'student-portrait.png',
) => ({
  originalname,
  mimetype,
  buffer,
  size: buffer.length,
});

function setup() {
  const upload = jest.fn().mockResolvedValue({ error: null });
  const getPublicUrl = jest
    .fn()
    .mockReturnValue({ data: { publicUrl: 'https://cdn/x' } });
  const from = jest.fn(() => ({ upload, getPublicUrl }));
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
  };
  const supabase = { getClient: () => ({ storage: { from } }) };
  const service = new StorageFilesService(prisma as never, supabase as never);
  return { service, upload, getPublicUrl, prisma };
}

describe('FR-004 storage proxy upload admission by detected type', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it.each([
    ['student-photos', 'image/png', PE],
    ['shared-resources', 'image/jpeg', PE],
    ['shared-resources', 'application/pdf', WASM],
  ])(
    'the proxy refuses an executable labelled for %s as %p before storage',
    (bucket, label, bytes) => {
      const { service, upload, getPublicUrl, prisma } = setup();
      // FR-012: whatever bucket, path and bytes a client sends are ignored.
      const legacyProxy = service.upload as (...clientArgs: unknown[]) => never;
      expect(() =>
        legacyProxy.call(service, 'u1', bucket, 'photos', file(label, bytes)),
      ).toThrow(
        expect.objectContaining({
          code: StorageTransferErrorCode.LEGACY_UPLOAD_DISABLED,
        }),
      );
      expect(upload).not.toHaveBeenCalled();
      expect(getPublicUrl).not.toHaveBeenCalled();
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['image/png', PE],
    ['image/jpeg', PE],
    ['application/pdf', WASM],
  ])(
    'admission refuses an executable labelled %p with 415 SECURITY.CONTENT_TYPE.UNSUPPORTED',
    (label, bytes) => {
      let thrown: unknown;
      try {
        admitStorageUpload(file(label, bytes));
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({
        status: 415,
        response: { code: 'SECURITY.CONTENT_TYPE.UNSUPPORTED' },
      });
    },
  );

  it('admits a matching label as the DETECTED type', () => {
    expect(admitStorageUpload(file('image/jpg', JPEG))).toBe('image/jpeg');
  });

  it.each([
    ['image/jpeg', PNG],
    ['application/pdf', JPEG],
    ['', PNG],
  ])(
    'admits a %p label over mismatched bytes as octet-stream',
    (label, bytes) => {
      expect(admitStorageUpload(file(label, bytes))).toBe(
        'application/octet-stream',
      );
    },
  );

  it('neutralizes HTML labelled as an image to octet-stream (never rendered inline)', () => {
    expect(admitStorageUpload(file('image/png', HTML, 'evil.html'))).toBe(
      'application/octet-stream',
    );
  });

  it('admitStorageUpload never returns the client label', () => {
    expect(
      admitStorageUpload(file('text/html', Buffer.from('plain words'))),
    ).toBe('application/octet-stream');
    expect(admitStorageUpload(file('image/png', PNG))).toBe('image/png');
  });

  it('logs the rejection class only: no filename, bytes or tenant', () => {
    expect(() =>
      admitStorageUpload(file('image/png', PE, 'kwame-passport.png')),
    ).toThrow(expect.objectContaining({ status: 415 }));
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('file.rejected');
    expect(logged).not.toContain('kwame-passport');
    expect(logged).not.toContain('SECRETBYTES');
    expect(logged).not.toContain(TENANT);
  });
});
