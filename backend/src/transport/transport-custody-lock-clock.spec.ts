// PENDING-MIGRATION-COVERAGE: transport_handover_authorities @ 20261020000100_bpa_transport.sql
// Clause: INV-CONC-001 - the custody decision is re-taken at the instant the
// authority lock is granted, not at the pre-lock instant.
import { HttpException } from '@nestjs/common';
import { alightOnce, boardOnce } from './transport-custody-boarding.helper';
import * as events from './transport-custody-events.helper';

jest.mock('./transport-custody-events.helper', () => ({
  ...jest.requireActual('./transport-custody-events.helper'),
  findEventReplay: jest.fn(),
  loadLearnerState: jest.fn(),
  appendCustodyEvent: jest.fn(),
}));

const mocked = events as jest.Mocked<typeof events>;

const T0 = new Date('2026-10-18T10:00:00.000Z');
// Valid at T0 (the pre-lock instant), expired two seconds later (the lock grant).
const AUTHORITY = {
  recipient_ref: 'guardian-1',
  valid_from: new Date('2026-10-01T00:00:00.000Z'),
  valid_to: new Date('2026-10-18T10:00:01.000Z'),
  revoked_at: null,
};
const ctx = { tenantId: 'tenant-1', userId: 'user-1' };
const access = { organizationId: 'org-1', trip: { id: 'trip-1' } } as never;
const row = {
  id: 'event-1',
  trip_id: 'trip-1',
  student_id: 'student-1',
  kind: 'boarded',
  captured_at: T0,
  resolves_event_id: null,
} as never;
const BOARD = {
  event_id: 'event-1',
  student_id: 'student-1',
  captured_at: T0.toISOString(),
};
const ALIGHT = {
  ...BOARD,
  outcome: 'confirmed' as const,
  recipient_ref: 'guardian-1',
  verification_ref: 'id-check-1',
};

/** Every authority read returns the row regardless of the instant it is asked
 * about, so the decision can only depend on the `now` the helper passes on. */
const authorityDb = () => ({
  transport_handover_authorities: {
    findMany: jest.fn(async () => [AUTHORITY]),
  },
});

/** A lock wait that outlasts the authority's validity (or not). */
const lockingTx = (waitMs: number) => ({
  ...authorityDb(),
  $queryRaw: jest.fn(async () => {
    jest.setSystemTime(new Date(T0.getTime() + waitMs));
    return [{ id: 'student-1', ok: true }];
  }),
});

function appendUnderLock(waitMs: number) {
  const tx = lockingTx(waitMs);
  mocked.appendCustodyEvent.mockImplementation(
    async (_prisma, _ctx, _access, _event, recheck) => {
      if (recheck) await recheck(tx as never);
      return row;
    },
  );
  return tx;
}

describe('custody decisions use the instant the authority lock is granted [PENDING MIGRATION — NOT DEPLOYED: transport_handover_authorities]', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(T0);
    jest.resetAllMocks();
    mocked.findEventReplay.mockResolvedValue(null as never);
  });
  afterEach(() => jest.useRealTimers());

  it('boardOnce refuses a pickup whose authority expired during the lock wait', async () => {
    mocked.loadLearnerState.mockResolvedValue({
      state: 'assigned',
      events: [],
    } as never);
    appendUnderLock(2_000);
    await expect(
      boardOnce(authorityDb() as never, ctx, access, BOARD),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('boardOnce records the pickup when the lock is granted inside the validity window', async () => {
    mocked.loadLearnerState.mockResolvedValue({
      state: 'assigned',
      events: [],
    } as never);
    appendUnderLock(500);
    const result = await boardOnce(authorityDb() as never, ctx, access, BOARD);
    expect(result).toMatchObject({ duplicate: false });
  });

  it('alightOnce refuses a release whose authority expired during the lock wait', async () => {
    mocked.loadLearnerState.mockResolvedValue({
      state: 'boarded',
      events: [],
    } as never);
    appendUnderLock(2_000);
    await expect(
      alightOnce(authorityDb() as never, ctx, access, ALIGHT),
    ).rejects.toBeInstanceOf(HttpException);
  });

  it('alightOnce records the release when the lock is granted inside the validity window', async () => {
    mocked.loadLearnerState.mockResolvedValue({
      state: 'boarded',
      events: [],
    } as never);
    appendUnderLock(500);
    const result = await alightOnce(
      authorityDb() as never,
      ctx,
      access,
      ALIGHT,
    );
    expect(result).toMatchObject({ duplicate: false });
  });
});
