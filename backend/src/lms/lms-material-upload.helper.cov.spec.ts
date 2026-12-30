import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  MAX_MATERIAL_FILE_BYTES,
  assertMaterialUploadFile,
  safeMaterialFileName,
  storeMaterialObject,
  withStoredMaterialFile,
} from './lms-material-upload.helper';

jest.mock('./lms-material-object-delete.helper', () => ({
  LMS_MATERIAL_STORAGE_BUCKET: 'uploads',
  removeMaterialStorageObject: jest.fn(),
}));
jest.mock('../common/security-content/upload-disposition.helper', () => ({
  admitUploadOrThrow: jest.fn(() => 'application/pdf'),
}));
import { removeMaterialStorageObject } from './lms-material-object-delete.helper';

const file = (over: Record<string, unknown> = {}) => ({
  originalname: 'a b.pdf',
  mimetype: 'application/pdf',
  buffer: Buffer.from('x'),
  size: 1,
  ...over,
});
const logger = { warn: jest.fn() } as never;
const clientWith = (error: unknown = null) => {
  const upload = jest.fn().mockResolvedValue({ error });
  const from = jest.fn(() => ({ upload }));
  return { client: { storage: { from } } as never, upload, from };
};

describe('lms-material-upload.helper', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rejects a missing file or buffer', () => {
    expect(() => assertMaterialUploadFile(undefined)).toThrow(
      BadRequestException,
    );
    expect(() =>
      assertMaterialUploadFile({ ...file(), buffer: undefined } as never),
    ).toThrow('No file provided');
  });

  it('rejects oversize by declared size or buffer length, accepts valid', () => {
    expect(() =>
      assertMaterialUploadFile(file({ size: MAX_MATERIAL_FILE_BYTES + 1 })),
    ).toThrow('50MB');
    expect(() =>
      assertMaterialUploadFile(
        file({ buffer: { length: MAX_MATERIAL_FILE_BYTES + 1 } }),
      ),
    ).toThrow('50MB');
    expect(() => assertMaterialUploadFile(file())).not.toThrow();
  });

  it('sanitises file names', () => {
    expect(safeMaterialFileName('a b/../c.pdf')).toBe('a_b_.._c.pdf');
    expect(safeMaterialFileName('')).toBe('file');
    expect(safeMaterialFileName('x'.repeat(300))).toHaveLength(200);
  });

  it('stores under a server-minted tenant-scoped key with the detected type', async () => {
    const { client, upload, from } = clientWith();
    const key = await storeMaterialObject({
      client,
      logger,
      tenantId: 't1',
      file: file() as never,
    });
    expect(key).toMatch(/^t1\/lms-materials\/[0-9a-f-]{36}-a_b\.pdf$/);
    expect(from).toHaveBeenCalledWith('uploads');
    expect(upload).toHaveBeenCalledWith(key, expect.any(Buffer), {
      contentType: 'application/pdf',
      upsert: false,
    });
  });

  it('maps a storage failure to a 500 without leaking the cause', async () => {
    const { client } = clientWith({ message: 'boom' });
    await expect(
      storeMaterialObject({
        client,
        logger,
        tenantId: 't1',
        file: file() as never,
      }),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('persists with null key when there is no file', async () => {
    const persist = jest.fn().mockResolvedValue('row');
    const { client } = clientWith();
    await expect(
      withStoredMaterialFile({ client, logger, tenantId: 't1', persist }),
    ).resolves.toBe('row');
    expect(persist).toHaveBeenCalledWith(null);
  });

  it('purges the stored object and rethrows the original error when persist fails', async () => {
    const { client } = clientWith();
    const err = new Error('db down');
    (removeMaterialStorageObject as jest.Mock).mockRejectedValueOnce(
      new Error('purge failed'),
    );
    const persist = jest.fn().mockRejectedValue(err);
    await expect(
      withStoredMaterialFile({
        client,
        logger,
        tenantId: 't1',
        file: file() as never,
        persist,
      }),
    ).rejects.toBe(err);
    expect(removeMaterialStorageObject).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        materialId: 'uncommitted',
        fileUrl: persist.mock.calls[0][0],
      }),
    );
  });

  it('rethrows without purging when nothing was stored', async () => {
    const { client } = clientWith();
    const err = new Error('db down');
    await expect(
      withStoredMaterialFile({
        client,
        logger,
        tenantId: 't1',
        persist: jest.fn().mockRejectedValue(err),
      }),
    ).rejects.toBe(err);
    expect(removeMaterialStorageObject).not.toHaveBeenCalled();
  });
});
