import { FileQuarantineConfirmService } from './file-quarantine-confirm.service';
import { STAGING_BUCKET } from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import {
  ACTOR,
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  OTHER_SCHOOL,
  PDF_BYTES,
  scope,
  seedIntent,
} from './file-lifecycle.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

describe('FR-004 confirmation verifies, consumes atomically and only quarantines', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let service: FileQuarantineConfirmService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    service = new FileQuarantineConfirmService(
      prisma as unknown as PrismaService,
      store,
    );
  });
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-004 records version, byte count, signature and digest and lands in QUARANTINED only', async () => {
    const intent = await seedIntent(prisma);
    store.put(STAGING_BUCKET, intent.path as string, PDF_BYTES);

    const view = await service.confirmIntoQuarantine(
      scope(),
      intent.id as string,
    );

    expect(view.state).toBe('QUARANTINED');
    expect(view.attached).toBe(false);
    const row = prisma.file_records.rows[0];
    expect(row.verified_digest).toBe(sha256Hex(PDF_BYTES));
    expect(row.verified_bytes).toBe(BigInt(PDF_BYTES.length));
    expect(row.verified_signature).toBe('sig-v1:application/pdf');
    expect(row.staging_version).toBe('v1');
    expect(row.scan_result).toBeUndefined();
    expect(row.promoted_object_ref).toBeNull();
    expect(prisma.file_upload_intents.rows[0].consumed_at).toBeInstanceOf(Date);
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-004 refuses a byte-count mismatch and a signature mismatch without consuming', async () => {
    const intent = await seedIntent(prisma);
    store.put(
      STAGING_BUCKET,
      intent.path as string,
      Buffer.from('not a pdf at all, wrong'),
    );
    await expect(
      service.confirmIntoQuarantine(scope(), intent.id as string),
    ).rejects.toMatchObject({ code: 'FILE.RESERVATION.INVALID' });

    store.put(
      STAGING_BUCKET,
      intent.path as string,
      Buffer.alloc(PDF_BYTES.length, 0x41),
    );
    await expect(
      service.confirmIntoQuarantine(scope(), intent.id as string),
    ).rejects.toMatchObject({ details: { reason: 'SIGNATURE_MISMATCH' } });
    expect(prisma.file_records.rows).toHaveLength(0);
    expect(prisma.file_upload_intents.rows[0].consumed_at).toBeNull();
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-004 refuses expired, foreign-caller and other-school reservations uniformly', async () => {
    const expired = await seedIntent(prisma, {
      expires_at: new Date(Date.now() - 1),
    });
    const foreign = await seedIntent(prisma, {
      requested_by: '55555555-5555-4555-8555-555555555555',
    });
    for (const id of [expired.id, foreign.id, 'absent-id']) {
      await expect(
        service.confirmIntoQuarantine(scope(), id as string),
      ).rejects.toMatchObject({ code: 'FILE.RESERVATION.INVALID' });
    }
    const other = await seedIntent(prisma);
    await expect(
      service.confirmIntoQuarantine(
        scope({ organizationId: OTHER_SCHOOL }),
        other.id as string,
      ),
    ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-004 a repeated confirm returns the same row; a tombstoned path is never resurrected', async () => {
    const intent = await seedIntent(prisma);
    store.put(STAGING_BUCKET, intent.path as string, PDF_BYTES);
    const first = await service.confirmIntoQuarantine(
      scope(),
      intent.id as string,
    );
    const again = await service.confirmIntoQuarantine(
      scope(),
      intent.id as string,
    );
    expect(again.id).toBe(first.id);
    expect(prisma.file_records.rows).toHaveLength(1);

    prisma.file_records.rows[0].deleted_at = new Date();
    await expect(
      service.confirmIntoQuarantine(scope(), intent.id as string),
    ).rejects.toMatchObject({ code: 'FILE.RESERVATION.INVALID' });
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-004 loses the atomic consume race without creating a row', async () => {
    const intent = await seedIntent(prisma);
    store.put(STAGING_BUCKET, intent.path as string, PDF_BYTES);
    const original = prisma.file_upload_intents.updateMany.bind(
      prisma.file_upload_intents,
    );
    jest
      .spyOn(prisma.file_upload_intents, 'updateMany')
      .mockImplementationOnce(async (args) => {
        prisma.file_upload_intents.rows[0].consumed_at = new Date();
        return original(args);
      });
    await expect(
      service.confirmIntoQuarantine(scope(), intent.id as string),
    ).rejects.toMatchObject({ code: 'FILE.RESERVATION.INVALID' });
    expect(prisma.file_records.rows).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0402-IMMUTABLE-001 FR-004 is deny-by-default: no capability, no confirmation', async () => {
    jest.restoreAllMocks();
    const intent = await seedIntent(prisma);
    await expect(
      service.confirmIntoQuarantine(
        scope({ actorId: ACTOR }),
        intent.id as string,
      ),
    ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
  });
});
