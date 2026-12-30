import { FilePromotionService } from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import { FilePromotedReadService } from './file-promoted-read.service';
import { STAGING_BUCKET } from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import type { FileScannerPort } from './file-scanner.port';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  OVERWRITE_BYTES,
  PDF_BYTES,
  scope,
  seedQuarantined,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

const TARGET = {
  entityType: 'assignment_submission',
  entityId: '66666666-6666-4666-8666-666666666666',
};

/**
 * US-54.2 / SC-002: replay and overwrite the still-live staging capability
 * before promotion, during promotion and after scan. In every case the
 * attached bytes equal the verified digest, or the object stays quarantined
 * with a conflict identity; no mutable staging version ever becomes usable.
 */
describe('US-54.2 a verified upload cannot be swapped by a live staging capability', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let promote: FilePromotionService;
  let scanAttach: FileScanAttachService;
  let reader: FilePromotedReadService;
  let scanned: Buffer[];

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    scanned = [];
    const scanner: FileScannerPort = {
      policyVersion: 'test-policy-1',
      scan: async (bytes) => {
        scanned.push(bytes);
        return 'CLEAN';
      },
    };
    const p = prisma as unknown as PrismaService;
    promote = new FilePromotionService(p, store);
    scanAttach = new FileScanAttachService(p, store, scanner);
    reader = new FilePromotedReadService(p, store);
  });
  afterEach(() => jest.restoreAllMocks());

  const verified = sha256Hex(PDF_BYTES);
  const row0 = () => prisma.file_records.rows[0];

  it('replay/overwrite BEFORE promotion: stays quarantined with a conflict identity, never usable', async () => {
    const row = await seedQuarantined(prisma, store);
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);

    await expect(
      promote.promote(scope(), row.id as string),
    ).rejects.toMatchObject({
      code: 'FILE.DIGEST.CONFLICT',
    });
    expect(row0()).toMatchObject({
      lifecycle_state: 'CONFLICT',
      verified_digest: verified,
    });
    expect(row0().conflict_id).toEqual(expect.any(String));
    await expect(
      scanAttach.scan(scope(), row.id as string),
    ).rejects.toBeDefined();
    await expect(
      scanAttach.attach(scope(), row.id as string, TARGET),
    ).rejects.toBeDefined();
    await expect(
      reader.readContent(scope(), row.id as string),
    ).rejects.toBeDefined();
    expect(scanned).toHaveLength(0);
  });

  it('replay/overwrite DURING promotion: the exact verified digest is promoted, scanned and attached', async () => {
    const row = await seedQuarantined(prisma, store);
    store.onBeforeWrite = () =>
      store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);

    await promote.promote(scope(), row.id as string);
    store.onBeforeWrite = undefined;
    await scanAttach.scan(scope(), row.id as string);
    await scanAttach.attach(scope(), row.id as string, TARGET);

    expect(row0()).toMatchObject({
      lifecycle_state: 'USABLE',
      promoted_digest: verified,
    });
    expect(sha256Hex(scanned[0])).toBe(verified);
    expect(
      sha256Hex((await reader.readContent(scope(), row.id as string)).bytes),
    ).toBe(verified);
  });

  it('replay/overwrite AFTER scan: the attached and read bytes stay byte-identical to the verified bytes', async () => {
    const row = await seedQuarantined(prisma, store);
    await promote.promote(scope(), row.id as string);
    await scanAttach.scan(scope(), row.id as string);
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);

    await scanAttach.attach(scope(), row.id as string, TARGET);
    const content = await reader.readContent(scope(), row.id as string);
    expect(content.bytes.equals(PDF_BYTES)).toBe(true);
    expect(row0().lifecycle_state).toBe('USABLE');
  });

  it('no object reaches scan or attach from the mutable staging path (static + runtime agree)', async () => {
    const row = await seedQuarantined(prisma, store);
    const read = jest.spyOn(store, 'readObject');
    await promote.promote(scope(), row.id as string);
    read.mockClear();
    await scanAttach.scan(scope(), row.id as string);
    await scanAttach.attach(scope(), row.id as string, TARGET);
    await reader.readContent(scope(), row.id as string);
    const buckets = read.mock.calls.map(([bucket]) => bucket);
    expect(buckets.length).toBeGreaterThan(0);
    expect(buckets).not.toContain(STAGING_BUCKET);
  });
});
