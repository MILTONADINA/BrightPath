import { InternalServerErrorException, Logger } from '@nestjs/common';
import {
  LMS_MATERIAL_STORAGE_BUCKET,
  MATERIAL_PURGE_FAILED_MARKER,
  materialStorageKey,
  removeMaterialStorageObject,
} from './lms-material-object-delete.helper';

const TENANT = '11111111-1111-1111-1111-111111111111';
const KEY = `${TENANT}/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-abc-notes.pdf`;
const PUBLIC_URL = `https://proj.supabase.co/storage/v1/object/public/uploads/${KEY}`;

function makeClient(error: { message: string } | null = null) {
  const remove = jest.fn().mockResolvedValue({ error });
  const from = jest.fn().mockReturnValue({ remove });
  return { client: { storage: { from } }, from, remove };
}

function makeLogger() {
  const logger = new Logger('spec');
  jest.spyOn(logger, 'log').mockImplementation(() => undefined);
  jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
  jest.spyOn(logger, 'error').mockImplementation(() => undefined);
  return logger;
}

describe('materialStorageKey', () => {
  it('recovers the key from a legacy getPublicUrl link (rows stored before files went off in release 1)', () => {
    expect(materialStorageKey(PUBLIC_URL)).toBe(KEY);
  });

  it('recovers the key from a signed-url link', () => {
    const signed = `https://proj.supabase.co/storage/v1/object/sign/uploads/${KEY}?token=xyz`;
    expect(materialStorageKey(signed)).toBe(KEY);
  });

  it('recovers the key from the authenticated object link', () => {
    const auth = `https://proj.supabase.co/storage/v1/object/uploads/${KEY}#frag`;
    expect(materialStorageKey(auth)).toBe(KEY);
  });

  it('accepts a bare storage key (the shape the download route assumes)', () => {
    expect(materialStorageKey(KEY)).toBe(KEY);
  });

  it('percent-decodes before the caller validates (no traversal smuggling)', () => {
    const smuggled = `https://proj.supabase.co/storage/v1/object/public/uploads/${TENANT}/%2e%2e/other/x.pdf`;
    expect(materialStorageKey(smuggled)).toBe(`${TENANT}/../other/x.pdf`);
  });

  it('returns the raw slice when the encoding is malformed (never silently null)', () => {
    const bad = `https://proj.supabase.co/storage/v1/object/public/uploads/${TENANT}/100%.pdf`;
    expect(materialStorageKey(bad)).toBe(`${TENANT}/100%.pdf`);
  });

  it('returns null for an external link (nothing of ours to purge)', () => {
    expect(materialStorageKey('https://youtube.com/watch?v=abc')).toBeNull();
  });

  it.each([null, undefined, '', '   '])('returns null for %p', (value) => {
    expect(materialStorageKey(value as string | null)).toBeNull();
  });
});

describe('removeMaterialStorageObject', () => {
  afterEach(() => jest.restoreAllMocks());

  it('removes the object behind a public file_url from the uploads bucket', async () => {
    const { client, from, remove } = makeClient();
    await removeMaterialStorageObject({
      client,
      logger: makeLogger(),
      fileUrl: PUBLIC_URL,
      tenantId: TENANT,
      materialId: 'm1',
    });
    // Literal, not the constant: this pins agreement with the upload path's
    // own literal assertion so renaming the bucket cannot pass both specs.
    expect(from).toHaveBeenCalledWith('uploads');
    expect(remove).toHaveBeenCalledWith([KEY]);
  });

  it('exports the bucket the uploader writes into', () => {
    expect(LMS_MATERIAL_STORAGE_BUCKET).toBe('uploads');
  });

  it('does not call remove when there is no object of ours', async () => {
    const { client, remove } = makeClient();
    const logger = makeLogger();
    await removeMaterialStorageObject({
      client,
      logger,
      fileUrl: null,
      tenantId: TENANT,
      materialId: 'm1',
    });
    expect(remove).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalled();
  });

  it('THROWS on a storage error — supabase-js resolves with { error }', async () => {
    const { client, remove } = makeClient({ message: 'network down' });
    const logger = makeLogger();
    await expect(
      removeMaterialStorageObject({
        client,
        logger,
        fileUrl: PUBLIC_URL,
        tenantId: TENANT,
        materialId: 'm1',
      }),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(remove).toHaveBeenCalledWith([KEY]);
    expect(String((logger.error as jest.Mock).mock.calls[0][0])).toContain(
      MATERIAL_PURGE_FAILED_MARKER,
    );
  });

  it("never removes another tenant's key and makes no storage call", async () => {
    const { client, remove } = makeClient();
    const logger = makeLogger();
    const foreign = `https://proj.supabase.co/storage/v1/object/public/uploads/22222222-2222-2222-2222-222222222222/lms-materials/secret.pdf`;
    await expect(
      removeMaterialStorageObject({
        client,
        logger,
        fileUrl: foreign,
        tenantId: TENANT,
        materialId: 'm1',
      }),
    ).resolves.toBeUndefined();
    expect(remove).not.toHaveBeenCalled();
    expect(String((logger.warn as jest.Mock).mock.calls[0][0])).not.toContain(
      'secret.pdf',
    );
  });

  it('never removes a same-tenant key the server did not mint', async () => {
    const { client, remove } = makeClient();
    await removeMaterialStorageObject({
      client,
      logger: makeLogger(),
      fileUrl: `${TENANT}/lms-materials/victim-uuid-syllabus.pdf`,
      tenantId: TENANT,
      materialId: 'm1',
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it('never removes a traversal key that starts with the tenant prefix', async () => {
    const { client, remove } = makeClient();
    await removeMaterialStorageObject({
      client,
      logger: makeLogger(),
      fileUrl: `${TENANT}/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-../../x.pdf`,
      tenantId: TENANT,
      materialId: 'm1',
    });
    expect(remove).not.toHaveBeenCalled();
  });
});
