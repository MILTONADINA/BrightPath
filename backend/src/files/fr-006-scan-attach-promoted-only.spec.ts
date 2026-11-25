import { FileScanAttachService } from './file-scan-attach.service';
import {
  FilePromotionService,
  promotedAddress,
} from './file-promotion.service';
import { PROMOTED_BUCKET, STAGING_BUCKET } from './file-object-store.port';
import type { FileScannerPort, ScanVerdict } from './file-scanner.port';
import { UnconfiguredFileScanner } from './file-scanner.port';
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

class RecordingScanner implements FileScannerPort {
  readonly policyVersion = 'test-policy-1';
  seen: Buffer[] = [];
  constructor(private readonly verdict: ScanVerdict = 'CLEAN') {}
  async scan(bytes: Buffer): Promise<ScanVerdict> {
    this.seen.push(bytes);
    return this.verdict;
  }
}

const TARGET = {
  entityType: 'assignment_submission',
  entityId: '66666666-6666-4666-8666-666666666666',
};

describe('FR-006 scan and attach read only the promoted exact version and digest', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let scanner: RecordingScanner;
  let promote: FilePromotionService;
  let service: FileScanAttachService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    scanner = new RecordingScanner();
    const p = prisma as unknown as PrismaService;
    promote = new FilePromotionService(p, store);
    service = new FileScanAttachService(p, store, scanner);
  });
  afterEach(() => jest.restoreAllMocks());

  async function promoted() {
    const row = await seedQuarantined(prisma, store);
    await promote.promote(scope(), row.id as string);
    return row;
  }

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-006 scans the promoted bytes, not the (overwritten) staging bytes', async () => {
    const row = await promoted();
    store.put(STAGING_BUCKET, row.path as string, OVERWRITE_BYTES);
    const view = await service.scan(scope(), row.id as string);
    expect(view.state).toBe('USABLE');
    expect(scanner.seen).toHaveLength(1);
    expect(scanner.seen[0].equals(PDF_BYTES)).toBe(true);
    expect(prisma.file_records.rows[0].scan_policy_version).toBe(
      'test-policy-1',
    );
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-006 promoted bytes that differ from the verified digest stay quarantined with a conflict identity', async () => {
    const row = await promoted();
    store.put(PROMOTED_BUCKET, promotedAddress(row as never), OVERWRITE_BYTES);
    await expect(service.scan(scope(), row.id as string)).rejects.toMatchObject(
      {
        code: 'FILE.DIGEST.CONFLICT',
        details: { conflictId: expect.any(String) },
      },
    );
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('CONFLICT');
    expect(scanner.seen).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-006 refuses to scan or attach a quarantined, unpromoted object', async () => {
    const row = await seedQuarantined(prisma, store);
    await expect(service.scan(scope(), row.id as string)).rejects.toMatchObject(
      {
        code: 'FILE.QUARANTINED',
      },
    );
    await expect(
      service.attach(scope(), row.id as string, TARGET),
    ).rejects.toMatchObject({
      code: 'FILE.QUARANTINED',
    });
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-006 a scanner outage leaves the object SCAN_PENDING; it never defaults to usable', async () => {
    const row = await promoted();
    const outage = new FileScanAttachService(
      prisma as unknown as PrismaService,
      store,
      new UnconfiguredFileScanner(),
    );
    await expect(outage.scan(scope(), row.id as string)).rejects.toMatchObject({
      code: 'FILE.QUARANTINED',
    });
    expect(prisma.file_records.rows[0].lifecycle_state).toBe('SCAN_PENDING');
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-006 attaches exactly one USABLE object to exactly one record, idempotently', async () => {
    const row = await promoted();
    await service.scan(scope(), row.id as string);
    const view = await service.attach(scope(), row.id as string, TARGET);
    expect(view.attached).toBe(true);
    await expect(
      service.attach(scope(), row.id as string, TARGET),
    ).resolves.toMatchObject({ attached: true });
    await expect(
      service.attach(scope(), row.id as string, {
        ...TARGET,
        entityId: '77777777-7777-4777-8777-777777777777',
      }),
    ).rejects.toMatchObject({ code: 'FILE.STATE.INVALID' });
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-006 a scan capability does not imply attach and vice versa', async () => {
    const row = await promoted();
    jest.restoreAllMocks();
    grantCapabilities(['file.scan']);
    await service.scan(scope(), row.id as string);
    await expect(
      service.attach(scope(), row.id as string, TARGET),
    ).rejects.toMatchObject({
      code: 'OPERATION.NOT_PERMITTED',
    });
  });
});
