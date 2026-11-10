import { FilePromotionService, promotedAddress } from './file-promotion.service';
import { PROMOTED_BUCKET, STAGING_BUCKET } from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  OVERWRITE_BYTES,
  PDF_BYTES,
  scope,
  SCHOOL,
  TENANT,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

export async function seedQuarantined(
  prisma: ReturnType<typeof fakePrisma>,
  store: InMemoryObjectStore,
  overrides: Record<string, unknown> = {},
) {
  const row = await prisma.file_records.create({
    data: {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      path: 'opaque/staging-key',
      file_name: 'r.pdf',
      mime_type: 'application/pdf',
      verified_digest: sha256Hex(PDF_BYTES),
      ...overrides,
    },
  });
  store.put(STAGING_BUCKET, row.path as string, PDF_BYTES);
  return row;
}

describe('FR-005 promotion to an immutable destination the staging capability cannot write', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let service: FilePromotionService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    service = new FilePromotionService(prisma as unknown as PrismaService, store);
  });
  afterEach(() => jest.restoreAllMocks());

  it('copies the verified bytes to a distinct promoted bucket and moves to SCAN_PENDING', async () => {
    const row = await seedQuarantined(prisma, store);
    const view = await service.promote(scope(), row.id as string);
    expect(view.state).toBe('SCAN_PENDING');
    const address = promotedAddress(row as never);
    expect(PROMOTED_BUCKET).not.toBe(STAGING_BUCKET);
    expect((await store.readObject(PROMOTED_BUCKET, address))?.bytes.equals(PDF_BYTES)).toBe(true);
    expect(prisma.file_records.rows[0].promoted_digest).toBe(sha256Hex(PDF_BYTES));
  });

  it('a staging overwrite before promotion leaves the object quarantined in CONFLICT', async () => {
    const row = await seedQuarantined(prisma, store);
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);
    await expect(service.promote(scope(), row.id as string)).rejects.toMatchObject({
      code: 'FILE.DIGEST.CONFLICT',
    });
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('CONFLICT');
    expect(prisma.file_records.rows[0].conflict_id).toEqual(expect.any(String));
    expect(prisma.file_records.rows[0].promoted_object_ref).toBeNull();
  });

  it('a lost-response retry observes the same promoted version and makes no second copy', async () => {
    const row = await seedQuarantined(prisma, store);
    await service.promote(scope(), row.id as string);
    const before = store.objects.size;
    const again = await service.promote(scope(), row.id as string);
    expect(again.state).toBe('SCAN_PENDING');
    expect(store.objects.size).toBe(before);
  });

  it('never promotes an unverified (legacy) row', async () => {
    const row = await seedQuarantined(prisma, store, { verified_digest: null });
    await expect(service.promote(scope(), row.id as string)).rejects.toMatchObject({
      code: 'FILE.LIFECYCLE.REQUIRED',
    });
  });

  it('a pre-existing different object at the promoted address is a conflict, not a success', async () => {
    const row = await seedQuarantined(prisma, store);
    store.put(PROMOTED_BUCKET, promotedAddress(row as never), OVERWRITE_BYTES);
    await expect(service.promote(scope(), row.id as string)).rejects.toMatchObject({
      code: 'FILE.DIGEST.CONFLICT',
    });
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('CONFLICT');
  });
});
