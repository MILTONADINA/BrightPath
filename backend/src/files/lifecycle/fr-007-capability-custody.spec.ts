/**
 * FR-007 (BP-FILE-CAPABILITY-CUSTODY-001) behaviour spec, server half.
 * Gherkin: US-15.3 BP-FILE-CAPABILITY-CUSTODY-AC-001, 0064-R02-AC-001,
 * 0327-R06-AC-001, 0328-R02-AC-001. The client half is
 * apps/flutter/test/features/files/fr_007_capability_custody_test.dart.
 */
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { ErrorCode } from '../../common/errors/error-codes';
import { DurableProcessReserveFileDto } from '../dto/durable-process-file-reservation.dto';
import { FileReservationService } from './file-reservation.service';
import {
  FakeLifecycleDb,
  FakeObjectStore,
  OTHER_STAFF,
  SCHOOL_A,
  callerFor,
  seedSchoolAuthority,
} from './file-lifecycle-fakes.spec-helper';

jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_OPERATIONS_ENABLED: true,
  FILE_TENANT_BYTE_QUOTA: BigInt(1_000_000_000),
}));
jest.mock('../../common/capabilities/durable-process-files-intake.capabilities', () => ({
  ...jest.requireActual('../../common/capabilities/durable-process-files-intake.capabilities'),
  isDurableProcessFilesIntakeGranted: (_op: string, roles: string[]) =>
    roles.includes('teacher'),
}));

const reserveDto = () =>
  Object.assign(new DurableProcessReserveFileDto(), {
    purpose: 'document',
    scope_ref: SCHOOL_A,
    expected_bytes: 4096,
    content_type: 'application/pdf',
    checksum: 'b'.repeat(64),
    intent_id: '77777777-7777-4777-8777-777777777777',
  });

describe('FR-007 capability custody and reacquisition', () => {
  let db: FakeLifecycleDb;
  let store: FakeObjectStore;
  let service: FileReservationService;

  beforeEach(() => {
    db = new FakeLifecycleDb();
    store = new FakeObjectStore();
    seedSchoolAuthority(db);
    service = new FileReservationService(db.client, store);
  });

  it('restart from only the opaque ref yields a FRESH capability and the acknowledged offset', async () => {
    const first = await service.reserve(reserveDto(), callerFor());
    // Process death: everything except the opaque ref is gone.
    const ref = first.reservation_ref;
    const again = await service.reacquire(ref, { offset: 1024 }, callerFor());
    expect(again.reservation_ref).toBe(ref);
    expect(again.capability.url).not.toBe(first.capability.url);
    expect(again.offset).toBe(1024);
    expect(db.reservations[0].acknowledged_offset).toBe(BigInt(1024));
  });

  it('no issued capability is ever written to a durable row', async () => {
    const first = await service.reserve(reserveDto(), callerFor());
    const again = await service.reacquire(first.reservation_ref, { offset: 0 }, callerFor());
    const rows = JSON.stringify([db.objects, db.reservations], (_k, v) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    for (const { capability } of store.issued) expect(rows).not.toContain(capability.url);
    expect(rows).not.toContain(again.capability.url);
  });

  it('a principal switch cannot use another caller\'s ref (typed not-found, no leak)', async () => {
    const first = await service.reserve(reserveDto(), callerFor());
    seedSchoolAuthority(db, OTHER_STAFF);
    await expect(
      service.reacquire(first.reservation_ref, { offset: 0 }, callerFor(OTHER_STAFF)),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
  });

  it('revoked authority answers a typed denial and issues nothing', async () => {
    const first = await service.reserve(reserveDto(), callerFor());
    db.roles.length = 0;
    const issuedBefore = store.issued.length;
    await expect(
      service.reacquire(first.reservation_ref, { offset: 0 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(store.issued).toHaveLength(issuedBefore);
  });

  it('expiry and revocation of the reservation answer FILE.RESERVATION.INVALID', async () => {
    const first = await service.reserve(reserveDto(), callerFor());
    db.reservations[0].expires_at = new Date(Date.now() - 1);
    await expect(
      service.reacquire(first.reservation_ref, { offset: 0 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_RESERVATION_INVALID });
    db.reservations[0].expires_at = new Date(Date.now() + 60_000);
    db.objects[0].state = 'REJECTED';
    await expect(
      service.reacquire(first.reservation_ref, { offset: 0 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_RESERVATION_INVALID });
  });

  it('a stale or concurrent offset loses the CAS instead of widening access', async () => {
    const first = await service.reserve(reserveDto(), callerFor());
    await service.reacquire(first.reservation_ref, { offset: 2048 }, callerFor());
    await expect(
      service.reacquire(first.reservation_ref, { offset: 1024 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_STATE_CONFLICT });
    await expect(
      service.reacquire(first.reservation_ref, { offset: 8192 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.VALIDATION_FIELD_INVALID });
  });

  it('a malformed or unknown ref reveals nothing', async () => {
    await expect(
      service.reacquire('../../etc', { offset: 0 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
    await expect(
      service.reacquire('A'.repeat(43), { offset: 0 }, callerFor()),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
  });

  it('the schema has no column that could hold a capability', () => {
    const dir = join(__dirname, '../../../../supabase/migrations');
    // The table ships in the feature-15 durable-process migration; locate it
    // by the exact CREATE statement so a rename cannot make this vacuous.
    const creators = readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .filter((f) =>
        readFileSync(join(dir, f), 'utf8').includes(
          'CREATE TABLE IF NOT EXISTS public.file_reservations',
        ),
      );
    expect(creators).toEqual(['20261110124525_15_durable_process.sql']);
    const sql = readFileSync(join(dir, creators[0]), 'utf8');
    const table = sql.slice(
      sql.indexOf('CREATE TABLE IF NOT EXISTS public.file_reservations'),
      sql.indexOf('CREATE INDEX IF NOT EXISTS idx_file_reservations_tenant_expiry'),
    );
    expect(table).not.toMatch(/\b(url|token|signed|capability|header)\w*\s+(text|jsonb)/i);
  });
});
