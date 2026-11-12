import { Logger } from '@nestjs/common';
import { StorageFilesService } from './storage-files.service';
import { admitStorageUpload } from './storage-upload-admission.helper';

/**
 * Feature 79 FR-004 (BP-BLUEPRINT-0422-001) on the generic storage proxy
 * upload (`shared-resources`, `student-photos`): admission by DETECTED type
 * before any byte reaches storage. A PNG-labelled executable is refused (415)
 * and nothing is stored; a label that disagrees with the bytes and
 * script-capable markup are stored as octet-stream; the rejection log carries
 * no filename, bytes or tenant.
 */

const TENANT = 'tenant-secret-7f3a';
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PE = Buffer.concat([Buffer.from('MZ'), Buffer.from('SECRETBYTES-payload')]);
const WASM = Buffer.concat([Buffer.from([0x00, 0x61, 0x73, 0x6d]), Buffer.from('SECRETBYTES')]);
const HTML = Buffer.from('<!doctype html><script>alert(1)</script>');

const file = (mimetype: string, buffer: Buffer, originalname = 'student-portrait.png') => ({
  originalname,
  mimetype,
  buffer,
  size: buffer.length,
});

function setup() {
  const upload = jest.fn().mockResolvedValue({ error: null });
  const getPublicUrl = jest.fn().mockReturnValue({ data: { publicUrl: 'https://cdn/x' } });
  const from = jest.fn(() => ({ upload, getPublicUrl }));
  const prisma = { profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }) } };
  const supabase = { getClient: () => ({ storage: { from } }) };
  const service = new StorageFilesService(prisma as never, supabase as never);
  return { service, upload, getPublicUrl, prisma };
}

describe('FR-004 storage proxy upload admission by detected type', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it.each([
    ['student-photos', 'image/png', PE],
    ['shared-resources', 'image/jpeg', PE],
    ['shared-resources', 'application/pdf', WASM],
  ])('refuses an executable labelled for %s as %p with 415 before storage', async (bucket, label, bytes) => {
    const { service, upload, getPublicUrl } = setup();
    await expect(service.upload('u1', bucket, 'photos', file(label, bytes))).rejects.toMatchObject({
      status: 415,
      response: { code: 'SECURITY.CONTENT_TYPE.UNSUPPORTED' },
    });
    expect(upload).not.toHaveBeenCalled();
    expect(getPublicUrl).not.toHaveBeenCalled();
  });

  it('refuses the executable before resolving the tenant (no DB work for hostile bytes)', async () => {
    const { service, prisma } = setup();
    await expect(service.upload('u1', 'student-photos', 'p', file('image/png', PE))).rejects.toBeDefined();
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('stores a matching label as the DETECTED type', async () => {
    const { service, upload } = setup();
    const res = await service.upload('u1', 'student-photos', 'photos', file('image/jpg', JPEG));
    expect(upload.mock.calls[0][2]).toEqual({ contentType: 'image/jpeg', upsert: false });
    expect(res.path.startsWith(`${TENANT}/photos/`)).toBe(true);
  });

  it.each([
    ['image/jpeg', PNG],
    ['application/pdf', JPEG],
    ['', PNG],
  ])('stores a %p label over mismatched bytes as octet-stream', async (label, bytes) => {
    const { service, upload } = setup();
    await service.upload('u1', 'shared-resources', 'docs', file(label, bytes));
    expect(upload.mock.calls[0][2]).toEqual({ contentType: 'application/octet-stream', upsert: false });
  });

  it('neutralizes HTML labelled as an image to octet-stream (never rendered inline)', async () => {
    const { service, upload } = setup();
    await service.upload('u1', 'shared-resources', 'docs', file('image/png', HTML, 'evil.html'));
    expect(upload.mock.calls[0][2].contentType).toBe('application/octet-stream');
  });

  it('admitStorageUpload never returns the client label', () => {
    expect(admitStorageUpload(file('text/html', Buffer.from('plain words')))).toBe('application/octet-stream');
    expect(admitStorageUpload(file('image/png', PNG))).toBe('image/png');
  });

  it('logs the rejection class only: no filename, bytes or tenant', async () => {
    const { service } = setup();
    await expect(
      service.upload('u1', 'student-photos', 'p', file('image/png', PE, 'kwame-passport.png')),
    ).rejects.toBeDefined();
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('file.rejected');
    expect(logged).not.toContain('kwame-passport');
    expect(logged).not.toContain('SECRETBYTES');
    expect(logged).not.toContain(TENANT);
  });
});
