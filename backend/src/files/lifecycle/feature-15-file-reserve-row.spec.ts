/**
 * Feature 15 row proof: FR-011 (BP-FILE-RESERVE-001), US-15.3.
 *
 * The clause list is: wrong scope, purpose, type, size, quota, replay,
 * concurrency and expiry yield one reservation or a refusal; paths are
 * server-assigned; a public URL or caller bucket path is refused before any
 * upload authority is issued. Scope, purpose, type, size, quota, replay,
 * expiry and path refusal are proven in fr-011-file-reservation.spec.ts; this
 * file adds the concurrency clause and one end-to-end refusal table under the
 * row title.
 *
 * The fake serializes transactions the way the per-tenant advisory lock does
 * for one tenant. Postgres's own lock semantics are not exercised here; the
 * proof is that the service relies on that lock for replay and quota.
 *
 * The profile switch and grant are opened only inside this spec; production
 * keeps file operations closed (FR-018).
 */
import { ErrorCode } from '../../common/errors/error-codes';
import { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import { FileReservationService } from './file-reservation.service';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  SCHOOL_A,
  SCHOOL_B,
  TENANT,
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

const dto = (over: Partial<DurableProcessReserveFileDto> = {}) =>
  Object.assign(new DurableProcessReserveFileDto(), {
    purpose: 'document',
    scope_ref: SCHOOL_A,
    expected_bytes: 2048,
    content_type: 'application/pdf',
    checksum: 'b'.repeat(64),
    intent_id: '77777777-7777-4777-8777-777777777777',
    ...over,
  });

/** Serialize every transaction, as one tenant's advisory lock does. */
function serializeTransactions(db: FakeLifecycleDb): void {
  let tail: Promise<unknown> = Promise.resolve();
  db.client.$transaction = (work: (tx: unknown) => Promise<unknown>) => {
    const run = tail.then(() => work(db.client));
    tail = run.catch(() => undefined);
    return run;
  };
}

describe('feature 15 file reservation row (US-15.3)', () => {
  let db: FakeLifecycleDb;
  let store: FakeObjectStore;
  let service: FileReservationService;

  beforeEach(() => {
    db = new FakeLifecycleDb();
    store = new FakeObjectStore();
    seedSchoolAuthority(db);
    serializeTransactions(db);
    service = new FileReservationService(db.client, store);
  });

  it('feature 15 BP-FILE-RESERVE-001 FR-011 NOT_PROVEN (server clauses proven here; the client custody criteria 0064, 0325 and 0327 need the Flutter and portal runs): concurrent replays and a quota race yield one reservation or a refusal, at a server path, before any upload authority', async () => {
    // Concurrency on one intent: one reservation, the same ref twice.
    const [a, b] = await Promise.all([
      service.reserve(dto(), callerFor()),
      service.reserve(dto(), callerFor()),
    ]);
    expect(b.reservation_ref).toBe(a.reservation_ref);
    expect(db.objects).toHaveLength(1);
    expect(db.reservations).toHaveLength(1);
    expect(db.objects[0].server_path).toBe(
      `${TENANT}/${SCHOOL_A}/document/${db.objects[0].id}`,
    );

    // Quota race: fill to one below the open-reservation cap, then race two
    // new intents for the last slot. Exactly one wins; the other is refused.
    for (let i = 1; i < 49; i += 1) {
      const id = `0000000${i}`.slice(-8);
      await service.reserve(
        dto({ intent_id: `${id}-7777-4777-8777-777777777777` }),
        callerFor(),
      );
    }
    expect(db.objects).toHaveLength(49);
    const raced = await Promise.allSettled([
      service.reserve(
        dto({ intent_id: 'aaaaaaaa-7777-4777-8777-777777777777' }),
        callerFor(),
      ),
      service.reserve(
        dto({ intent_id: 'bbbbbbbb-7777-4777-8777-777777777777' }),
        callerFor(),
      ),
    ]);
    const won = raced.filter((r) => r.status === 'fulfilled');
    const lost = raced.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toMatchObject({
      code: ErrorCode.FILE_QUOTA_EXCEEDED,
    });
    expect(db.objects).toHaveLength(50);

    // Each refusal class issues no upload authority and creates nothing.
    const issuedBefore = store.issued.length;
    const objectsBefore = db.objects.length;
    const refusals: Array<[Partial<DurableProcessReserveFileDto>, string]> = [
      [{ scope_ref: SCHOOL_B }, ErrorCode.OPERATION_NOT_PERMITTED],
      [{ purpose: 'exports' }, ErrorCode.FILE_PURPOSE_NOT_ALLOWED],
      [{ content_type: 'image/svg+xml' }, ErrorCode.FILE_TYPE_NOT_ALLOWED],
      [
        { purpose: 'avatar', expected_bytes: 6 * 1024 * 1024 },
        ErrorCode.FILE_SIZE_EXCEEDED,
      ],
      [{ scope_ref: 'https://evil.test/a' }, ErrorCode.FILE_PATH_REJECTED],
      [{ purpose: `${TENANT}/../x` }, ErrorCode.FILE_PATH_REJECTED],
    ];
    for (const [over, code] of refusals) {
      await expect(
        service.reserve(
          dto({ ...over, intent_id: 'cccccccc-7777-4777-8777-777777777777' }),
          callerFor(),
        ),
      ).rejects.toMatchObject({ code });
    }
    expect(store.issued).toHaveLength(issuedBefore);
    expect(db.objects).toHaveLength(objectsBefore);

    // Expiry: a replay after the reservation expired is refused.
    db.reservations[0].expires_at = new Date(Date.now() - 1000);
    await expect(service.reserve(dto(), callerFor())).rejects.toMatchObject({
      code: ErrorCode.FILE_RESERVATION_INVALID,
    });
  });
});
