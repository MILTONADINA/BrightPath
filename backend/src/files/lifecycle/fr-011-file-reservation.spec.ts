/**
 * FR-011 (BP-FILE-RESERVE-001) behaviour spec.
 * Gherkin: US-15.3 BP-FILE-RESERVE-AC-001, BP-BLUEPRINT-0062-R01-AC-001,
 * 0327-R01-AC-001, 0397-AC-001, 0480-R01-AC-001.
 * The profile switch and grants are opened ONLY inside this spec so the
 * enabled behaviour is provable; production keeps both closed.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import { FileReservationService } from './file-reservation.service';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  SCHOOL_A,
  SCHOOL_B,
  STAFF,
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

const CHECKSUM = 'a'.repeat(64);
const dto = (over: Partial<DurableProcessReserveFileDto> = {}) =>
  Object.assign(new DurableProcessReserveFileDto(), {
    purpose: 'document',
    scope_ref: SCHOOL_A,
    expected_bytes: 2048,
    content_type: 'application/pdf',
    checksum: CHECKSUM,
    intent_id: '66666666-6666-4666-8666-666666666666',
    ...over,
  });

describe('FR-011 reserve one bounded object transfer', () => {
  let db: FakeLifecycleDb;
  let store: FakeObjectStore;
  let service: FileReservationService;

  beforeEach(() => {
    db = new FakeLifecycleDb();
    store = new FakeObjectStore();
    seedSchoolAuthority(db);
    service = new FileReservationService(db.client, store);
  });

  it('reserves one RESERVED object at a server-assigned, school-namespaced path', async () => {
    const result = await service.reserve(dto(), callerFor());
    expect(result.reservation_ref).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.offset).toBe(0);
    expect(db.objects).toHaveLength(1);
    expect(db.objects[0].state).toBe('RESERVED');
    expect(db.objects[0].server_path).toBe(
      `${TENANT}/${SCHOOL_A}/document/${db.objects[0].id}`,
    );
    expect(db.lockCalls).toHaveLength(1);
  });

  it('never persists the issued capability anywhere in the database', async () => {
    const result = await service.reserve(dto(), callerFor());
    const persisted = JSON.stringify(
      { o: db.objects, r: db.reservations },
      (_k, v) => (typeof v === 'bigint' ? v.toString() : v),
    );
    expect(persisted).not.toContain(result.capability.url);
    expect(persisted).not.toContain('token=');
  });

  it('replays the same intent as the same reservation (one reservation, not two)', async () => {
    const first = await service.reserve(dto(), callerFor());
    const second = await service.reserve(dto(), callerFor());
    expect(second.reservation_ref).toBe(first.reservation_ref);
    expect(db.objects).toHaveLength(1);
    expect(db.reservations).toHaveLength(1);
  });

  it('refuses a replayed intent that carries a different contract', async () => {
    await service.reserve(dto(), callerFor());
    await expect(
      service.reserve(dto({ expected_bytes: 4096 }), callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_INTENT_CONFLICT });
  });

  it('refuses a replay after the reservation expired', async () => {
    await service.reserve(dto(), callerFor());
    db.reservations[0].expires_at = new Date(Date.now() - 1000);
    await expect(service.reserve(dto(), callerFor())).rejects.toMatchObject({
      code: ErrorCode.FILE_RESERVATION_INVALID,
    });
  });

  it.each([
    [
      'wrong purpose',
      { purpose: 'exports' },
      ErrorCode.FILE_PURPOSE_NOT_ALLOWED,
    ],
    [
      'oversize',
      { purpose: 'avatar', expected_bytes: 6 * 1024 * 1024 },
      ErrorCode.FILE_SIZE_EXCEEDED,
    ],
    [
      'wrong type',
      { content_type: 'image/svg+xml' },
      ErrorCode.FILE_TYPE_NOT_ALLOWED,
    ],
    [
      'caller path in purpose',
      { purpose: `${TENANT}/../x` },
      ErrorCode.FILE_PATH_REJECTED,
    ],
    [
      'public URL in scope',
      { scope_ref: 'https://evil.test/a' },
      ErrorCode.FILE_PATH_REJECTED,
    ],
  ])(
    'refuses %s before any upload authority is issued',
    async (_l, over, code) => {
      await expect(
        service.reserve(dto(over), callerFor()),
      ).rejects.toMatchObject({ code });
      expect(store.issued).toHaveLength(0);
      expect(db.objects).toHaveLength(0);
    },
  );

  it('refuses a school the caller holds no authority in (wrong scope)', async () => {
    await expect(
      service.reserve(
        dto({ scope_ref: SCHOOL_B }),
        callerFor(STAFF, [SCHOOL_A, SCHOOL_B]),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    await expect(
      service.reserve(dto({ scope_ref: SCHOOL_B }), callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(store.issued).toHaveLength(0);
  });

  it('refuses over the per-tenant open-reservation quota', async () => {
    for (let i = 0; i < 50; i += 1) {
      const id = `0000000${i}`.slice(-8);
      await service.reserve(
        dto({ intent_id: `${id}-6666-4666-8666-666666666666` }),
        callerFor(),
      );
    }
    await expect(
      service.reserve(
        dto({ intent_id: '99999999-6666-4666-8666-666666666666' }),
        callerFor(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_QUOTA_EXCEEDED });
    expect(db.objects).toHaveLength(50);
  });

  it('rejects a caller-chosen path, bucket or capability property at the DTO edge', async () => {
    for (const extra of [
      { path: 'a/b.pdf' },
      { bucket: 'uploads' },
      { url: 'https://x' },
    ]) {
      const instance = plainToInstance(DurableProcessReserveFileDto, {
        ...dto(),
        ...extra,
      });
      const errors = await validate(instance, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.length).toBeGreaterThan(0);
    }
  });
});
