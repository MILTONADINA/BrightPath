/**
 * FR-009 (BP-FILE-CONFIRM-001) behaviour spec.
 * Gherkin: US-15.3 BP-FILE-CONFIRM-AC-001, 0063-R01-AC-001, 0400-AC-001,
 * 0480-R03-AC-001: every path yields one QUARANTINED object or a refusal.
 */
import { createHash } from 'crypto';
import { ErrorCode } from '../../common/errors/error-codes';
import { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import { FileReservationService } from './file-reservation.service';
import { FileConfirmationService } from './file-confirmation.service';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  OTHER_STAFF,
  PDF_HEAD,
  SCHOOL_A,
  callerFor,
  seedSchoolAuthority,
} from './file-lifecycle-fakes.spec-helper';

jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_OPERATIONS_ENABLED: true,
  FILE_TENANT_BYTE_QUOTA: BigInt(1_000_000_000),
}));
jest.mock(
  '../../common/capabilities/durable-process-files-intake.capabilities',
  () => ({
    ...jest.requireActual(
      '../../common/capabilities/durable-process-files-intake.capabilities',
    ),
    isDurableProcessFilesIntakeGranted: (_op: string, roles: string[]) =>
      roles.includes('teacher'),
  }),
);

const BYTES = Buffer.concat([Buffer.from(PDF_HEAD), Buffer.alloc(1016, 7)]);
const SHA = createHash('sha256').update(BYTES).digest('hex');

describe('feature 15 BP-FILE-CONFIRM-001 FR-009 NOT_PROVEN (server clauses proven here; the client custody criteria 0064, 0325 and 0327 need the Flutter and portal runs): confirm into quarantine only', () => {
  let db: FakeLifecycleDb;
  let store: FakeObjectStore;
  let confirmations: FileConfirmationService;
  let ref: string;

  const storeBytes = (
    over: Partial<{ bytes: number; sha256: string; head: Uint8Array }> = {},
  ) =>
    store.stored.set(db.objects[0].server_path, {
      bytes: BYTES.byteLength,
      sha256: SHA,
      head: new Uint8Array(BYTES.subarray(0, 16)),
      ...over,
    });

  beforeEach(async () => {
    db = new FakeLifecycleDb();
    store = new FakeObjectStore();
    seedSchoolAuthority(db);
    const reservations = new FileReservationService(db.client, store);
    confirmations = new FileConfirmationService(db.client, store);
    const reserved = await reservations.reserve(
      Object.assign(new DurableProcessReserveFileDto(), {
        purpose: 'document',
        scope_ref: SCHOOL_A,
        expected_bytes: BYTES.byteLength,
        content_type: 'application/pdf',
        checksum: SHA,
        intent_id: '88888888-8888-4888-8888-888888888888',
      }),
      callerFor(),
    );
    ref = reserved.reservation_ref;
  });

  const confirm = (
    over: Partial<{ bytes: number; checksum: string }> = {},
    caller = callerFor(),
  ) =>
    confirmations.confirm(
      ref,
      { bytes: BYTES.byteLength, checksum: SHA, ...over },
      caller,
    );

  it('confirms valid bytes and the ONLY resulting state is QUARANTINED', async () => {
    storeBytes();
    const result = await confirm();
    expect(result).toEqual({
      file_id: db.objects[0].id,
      state: 'QUARANTINED',
      replayed: false,
    });
    expect(db.objects[0].state).toBe('QUARANTINED');
    expect(db.objects[0].policy_version).toBeNull();
  });

  it('a duplicate (lost-response retry) replays the same quarantined object', async () => {
    storeBytes();
    await confirm();
    await expect(confirm()).resolves.toMatchObject({
      state: 'QUARANTINED',
      replayed: true,
    });
    expect(db.objects).toHaveLength(1);
  });

  it('concurrent confirmations produce one quarantined object', async () => {
    storeBytes();
    const results = await Promise.all([confirm(), confirm()]);
    expect(results.map((r) => r.state)).toEqual(['QUARANTINED', 'QUARANTINED']);
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
  });

  it.each([
    ['claimed size', () => confirm({ bytes: BYTES.byteLength + 1 })],
    ['claimed checksum', () => confirm({ checksum: 'c'.repeat(64) })],
  ])('refuses a wrong %s without moving the object', async (_l, run) => {
    storeBytes();
    await expect(run()).rejects.toMatchObject({
      code: ErrorCode.FILE_DIGEST_CONFLICT,
    });
    expect(db.objects[0].state).toBe('RESERVED');
  });

  it.each([
    ['stored size', { bytes: BYTES.byteLength - 1 }],
    ['stored checksum', { sha256: 'd'.repeat(64) }],
    [
      'signature (PNG bytes reserved as PDF)',
      {
        head: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      },
    ],
  ])('refuses a mismatched %s', async (_l, over) => {
    storeBytes(over);
    await expect(confirm()).rejects.toMatchObject({
      code: ErrorCode.FILE_DIGEST_CONFLICT,
    });
    expect(db.objects[0].state).toBe('RESERVED');
  });

  it('refuses when no bytes arrived (wrong object)', async () => {
    await expect(confirm()).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
  });

  it('refuses an expired or revoked reservation', async () => {
    storeBytes();
    db.reservations[0].expires_at = new Date(Date.now() - 1);
    await expect(confirm()).rejects.toMatchObject({
      code: ErrorCode.FILE_RESERVATION_INVALID,
    });
    db.reservations[0].expires_at = new Date(Date.now() + 60_000);
    db.objects[0].state = 'REJECTED';
    await expect(confirm()).rejects.toMatchObject({
      code: ErrorCode.FILE_RESERVATION_INVALID,
    });
  });

  it('another caller cannot confirm the reservation', async () => {
    storeBytes();
    seedSchoolAuthority(db, OTHER_STAFF);
    await expect(confirm({}, callerFor(OTHER_STAFF))).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
  });

  it('confirmation never yields USABLE, even replayed after a scan', async () => {
    storeBytes();
    await confirm();
    db.objects[0].state = 'USABLE';
    await expect(confirm()).rejects.toMatchObject({
      code: ErrorCode.FILE_RESERVATION_INVALID,
    });
  });
});
