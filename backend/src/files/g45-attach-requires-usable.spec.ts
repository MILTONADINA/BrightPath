import { FileScanAttachService } from './file-scan-attach.service';
import { FilePromotionService } from './file-promotion.service';
import { FilePromotedReadService } from './file-promoted-read.service';
import type { FileScannerPort, ScanVerdict } from './file-scanner.port';
import { UnconfiguredFileScanner } from './file-scanner.port';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  scope,
  seedQuarantined,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * PREFLIGHT G4.5 (API_DESIGN_SPEC section 3, "business references require
 * USABLE and a separate authorized attach"; API-FILE-AC-003): an object that
 * was promoted but never scanned, was rejected by the scanner, or met a
 * scanner outage is never attached and never served. The quarantined,
 * unpromoted case is pinned by fr-006-scan-attach-promoted-only.spec.ts; these
 * are the post-promotion states that test does not reach.
 */

const TARGET = {
  entityType: 'assignment_submission',
  entityId: '66666666-6666-4666-8666-666666666666',
};

class FixedScanner implements FileScannerPort {
  readonly policyVersion = 'test-policy-1';
  constructor(private readonly verdict: ScanVerdict) {}
  async scan(): Promise<ScanVerdict> {
    return this.verdict;
  }
}

describe('G4.5 only a USABLE object is attached or served', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let p: PrismaService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    p = prisma as unknown as PrismaService;
  });
  afterEach(() => jest.restoreAllMocks());

  async function promotedId(): Promise<string> {
    const row = await seedQuarantined(prisma, store);
    await new FilePromotionService(p, store).promote(scope(), row.id as string);
    return row.id as string;
  }

  async function expectNeitherAttachedNorServed(
    service: FileScanAttachService,
    id: string,
  ) {
    await expect(service.attach(scope(), id, TARGET)).rejects.toMatchObject({
      code: 'FILE.QUARANTINED',
    });
    expect(prisma.file_records.rows[0].attached_entity_id).toBeNull();
    await expect(
      new FilePromotedReadService(p, store).readContent(scope(), id),
    ).rejects.toMatchObject({ code: 'FILE.QUARANTINED' });
  }

  it('a promoted but unscanned (SCAN_PENDING) object is neither attached nor served', async () => {
    const id = await promotedId();
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('SCAN_PENDING');
    await expectNeitherAttachedNorServed(
      new FileScanAttachService(p, store, new FixedScanner('CLEAN')),
      id,
    );
  });

  it('a scanner-REJECTED object is neither attached nor served', async () => {
    const id = await promotedId();
    const service = new FileScanAttachService(
      p,
      store,
      new FixedScanner('REJECTED'),
    );
    await expect(service.scan(scope(), id)).resolves.toMatchObject({
      state: 'REJECTED',
    });
    await expectNeitherAttachedNorServed(service, id);
  });

  it('after a scanner outage the object is neither attached nor served', async () => {
    const id = await promotedId();
    const service = new FileScanAttachService(
      p,
      store,
      new UnconfiguredFileScanner(),
    );
    await expect(service.scan(scope(), id)).rejects.toMatchObject({
      code: 'FILE.QUARANTINED',
    });
    await expectNeitherAttachedNorServed(service, id);
  });
});
