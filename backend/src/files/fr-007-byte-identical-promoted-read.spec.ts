import {
  FilePromotedReadService,
  resolvePromotedReadTarget,
} from './file-promoted-read.service';
import {
  FilePromotionService,
  promotedAddress,
} from './file-promotion.service';
import { FileScanAttachService } from './file-scan-attach.service';
import { PROMOTED_BUCKET, STAGING_BUCKET } from './file-object-store.port';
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

const cleanScanner: FileScannerPort = {
  policyVersion: 'test-policy-1',
  scan: async () => 'CLEAN',
};

describe('FR-007 the read version is byte-identical to the verified bytes', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let reader: FilePromotedReadService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    reader = new FilePromotedReadService(
      prisma as unknown as PrismaService,
      store,
    );
  });
  afterEach(() => jest.restoreAllMocks());

  async function usable() {
    const p = prisma as unknown as PrismaService;
    const row = await seedQuarantined(prisma, store);
    await new FilePromotionService(p, store).promote(scope(), row.id as string);
    await new FileScanAttachService(p, store, cleanScanner).scan(
      scope(),
      row.id as string,
    );
    return row;
  }

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-007 replaying and overwriting the staging capability after scan never changes the bytes read', async () => {
    const row = await usable();
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);
    const content = await reader.readContent(scope(), row.id as string);
    expect(content.bytes.equals(PDF_BYTES)).toBe(true);
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-007 a changed promoted object is refused as a conflict instead of being served', async () => {
    const row = await usable();
    store.put(PROMOTED_BUCKET, promotedAddress(row as never), OVERWRITE_BYTES);
    await expect(
      reader.readContent(scope(), row.id as string),
    ).rejects.toMatchObject({
      code: 'FILE.DIGEST.CONFLICT',
    });
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('CONFLICT');
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-007 a quarantined object is not readable and the metadata read signs only the promoted address', async () => {
    const row = await seedQuarantined(prisma, store);
    await expect(
      reader.readContent(scope(), row.id as string),
    ).rejects.toMatchObject({
      code: 'FILE.QUARANTINED',
    });
    expect(resolvePromotedReadTarget(row as never)).toBeUndefined();
    const ready = await usable();
    const stored = prisma.file_records.rows.find((r) => r.id === ready.id)!;
    expect(resolvePromotedReadTarget(stored as never)).toEqual({
      bucket: PROMOTED_BUCKET,
      path: promotedAddress(ready as never),
    });
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-007 read is its own capability', async () => {
    const row = await usable();
    jest.restoreAllMocks();
    grantCapabilities(['file.scan', 'file.attach']);
    await expect(
      reader.readContent(scope(), row.id as string),
    ).rejects.toMatchObject({
      code: 'OPERATION.NOT_PERMITTED',
    });
  });
});
