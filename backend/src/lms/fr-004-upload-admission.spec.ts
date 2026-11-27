import { Logger } from '@nestjs/common';
import {
  storeMaterialObject,
  withStoredMaterialFile,
  type MaterialUploadClient,
} from './lms-material-upload.helper';
import { LmsMaterialsCreateService } from './lms-materials-create.service';

/**
 * Feature 79 FR-004 (BP-BLUEPRINT-0422-001) on the LMS material upload path
 * (`storeMaterialObject`, shared by POST /lms/materials/upload and the
 * academic course-materials write through `withStoredMaterialFile`).
 * Admission by DETECTED type runs before any byte reaches storage: a
 * PNG-labelled executable is refused (415) and nothing is stored or persisted;
 * a label that disagrees with the bytes and script-capable markup are stored
 * as octet-stream; the rejection log carries no filename, bytes or tenant.
 */

const TENANT = 'tenant-secret-7f3a';
const PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01,
]);
const PE = Buffer.concat([
  Buffer.from('MZ'),
  Buffer.from('SECRETBYTES-payload'),
]);
const MACHO = Buffer.concat([
  Buffer.from([0xcf, 0xfa, 0xed, 0xfe]),
  Buffer.from('SECRETBYTES'),
]);
const SHEBANG = Buffer.from('#!/bin/sh\necho SECRETBYTES');
const SVG = Buffer.from('<svg onload=alert(1)></svg>');
const PDF = Buffer.from('%PDF-1.7\n1 0 obj');

const file = (
  mimetype: string,
  buffer: Buffer,
  originalname = 'lesson-notes.png',
) => ({
  originalname,
  mimetype,
  buffer,
  size: buffer.length,
});

function clientDouble() {
  const upload = jest.fn().mockResolvedValue({ error: null });
  const getPublicUrl = jest
    .fn()
    .mockReturnValue({ data: { publicUrl: 'https://cdn/obj' } });
  const remove = jest.fn().mockResolvedValue({ data: [], error: null });
  const client = {
    storage: { from: () => ({ upload, getPublicUrl, remove }) },
  } as unknown as MaterialUploadClient;
  return { client, upload, getPublicUrl, remove };
}

const logger = new Logger('fr-004-lms');

describe('FR-004 LMS material upload admission by detected type', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it.each([
    ['image/png', PE],
    ['image/png', MACHO],
    ['text/plain', SHEBANG],
  ])(
    'refuses a %p-labelled executable with 415 before storage',
    async (label, bytes) => {
      const { client, upload } = clientDouble();
      await expect(
        storeMaterialObject({
          client,
          logger,
          tenantId: TENANT,
          file: file(label, bytes),
        }),
      ).rejects.toMatchObject({
        status: 415,
        response: { code: 'SECURITY.CONTENT_TYPE.UNSUPPORTED' },
      });
      expect(upload).not.toHaveBeenCalled();
    },
  );

  it('stores a matching label as the DETECTED type under a server-minted key', async () => {
    const { client, upload } = clientDouble();
    const key = await storeMaterialObject({
      client,
      logger,
      tenantId: TENANT,
      file: file('image/png', PNG),
    });
    expect(key.startsWith(`${TENANT}/lms-materials/`)).toBe(true);
    expect(upload.mock.calls[0][2]).toEqual({
      contentType: 'image/png',
      upsert: false,
    });
  });

  it.each([
    ['image/jpeg', PNG],
    ['image/png', PDF],
    ['application/msword', PNG],
  ])(
    'stores a %p label over mismatched bytes as octet-stream',
    async (label, bytes) => {
      const { client, upload } = clientDouble();
      await storeMaterialObject({
        client,
        logger,
        tenantId: TENANT,
        file: file(label, bytes),
      });
      expect(upload.mock.calls[0][2]).toEqual({
        contentType: 'application/octet-stream',
        upsert: false,
      });
    },
  );

  it('neutralizes SVG/HTML markup labelled as an image to octet-stream', async () => {
    const { client, upload } = clientDouble();
    await storeMaterialObject({
      client,
      logger,
      tenantId: TENANT,
      file: file('image/svg+xml', SVG),
    });
    expect(upload.mock.calls[0][2].contentType).toBe(
      'application/octet-stream',
    );
  });

  it('withStoredMaterialFile (academic course-materials write) persists nothing for a refused executable', async () => {
    const { client, upload, remove } = clientDouble();
    const persist = jest.fn();
    await expect(
      withStoredMaterialFile({
        client,
        logger,
        tenantId: TENANT,
        file: file('image/png', PE),
        persist,
      }),
    ).rejects.toMatchObject({ status: 415 });
    expect(upload).not.toHaveBeenCalled();
    expect(persist).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  // Feature 66 FR-008 / FR-009 / US-66.5: POST /lms/materials/upload is off
  // in release 1, so the service refuses with the registered disabled-operation
  // response before any read, admission or storage call; no URL is returned.
  it('LmsMaterialsCreateService.uploadFile refuses a PNG-labelled executable and returns no URL', async () => {
    const { client, upload, getPublicUrl } = clientDouble();
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
    };
    const service = new LmsMaterialsCreateService(
      prisma as never,
      { getClient: () => client } as never,
    );
    await expect(
      service.uploadFile('u1', file('image/png', PE)),
    ).rejects.toMatchObject({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expect(getPublicUrl).not.toHaveBeenCalled();
  });

  it('logs the rejection class only: no filename, bytes or tenant', async () => {
    const { client } = clientDouble();
    await expect(
      storeMaterialObject({
        client,
        logger,
        tenantId: TENANT,
        file: file('image/png', PE, 'term-plan-final.png'),
      }),
    ).rejects.toBeDefined();
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).toContain('file.rejected');
    expect(logged).not.toContain('term-plan-final');
    expect(logged).not.toContain('SECRETBYTES');
    expect(logged).not.toContain(TENANT);
  });
});
