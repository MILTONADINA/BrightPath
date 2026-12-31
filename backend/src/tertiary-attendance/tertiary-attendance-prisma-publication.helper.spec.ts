import { ErrorCode } from '../common/errors/error-codes';
import { PrismaTertiaryAttendancePublication } from './tertiary-attendance-prisma-publication.helper';
import {
  batch,
  database,
  scope,
  session,
  version,
} from './tertiary-attendance-prisma-components.spec-helper';

const lineage = [
  {
    batchId: batch.id,
    version: 1,
    status: 'published' as const,
    deliveryByRecipient: {},
  },
];
const commit = {
  idempotencyKey: 'publish-0001',
  intentId: 'publish-1',
  payloadDigest: 'digest',
  publisherId: 'actor-1',
  versions: lineage,
  expectedLiveVersion: null,
};
const receipt = {
  resource_id: batch.id,
  actor_id: 'actor-1',
  intent_id: commit.intentId,
  idempotency_key: commit.idempotencyKey,
  payload_digest: commit.payloadDigest,
  result_version: 1,
};

function setup(policies: 'effective' | 'lapsed' | 'none' = 'effective') {
  const db = database();
  // The transaction rechecks current sources: they match the stored draft.
  jest.mocked(db.$queryRaw).mockImplementation(
    jest.fn().mockImplementation((query: { sql: string }) =>
      Promise.resolve(
        // The publisher still holds the batch's assignment (locked recheck).
        query.sql.includes('st.user_id FROM')
          ? [{ id: 'assignment-1', user_id: 'actor-1' }]
          : query.sql.includes('course_attendance_source_pins')
            ? [
                {
                  starts_at: new Date('2027-01-01T00:00:00Z'),
                  ends_at: new Date('2027-07-01T00:00:00Z'),
                  timezone: version.timezone,
                  calendar_id: version.calendarVersion,
                  version_no: version.timetableVersion,
                },
              ]
            : [{ offering_id: version.offeringId }],
      ),
    ),
  );
  jest.spyOn(db.tertiary_lecturer_assignments, 'findFirst').mockImplementation(
    jest.fn().mockResolvedValue({
      staff_id: version.staffId,
      offering_id: version.offeringId,
      started_at: new Date('2027-01-01T00:00:00Z'),
      ended_at: null,
    }),
  );
  const find = jest.fn(async (args: { where: { id?: string } }) =>
    args.where.id ? { ...batch, publication_version: null } : null,
  );
  jest
    .spyOn(db.course_session_batches, 'findFirst')
    .mockImplementation(jest.fn().mockImplementation(find));
  const batches = jest
    .spyOn(db.course_session_batches, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockImplementation(jest.fn().mockResolvedValue(null));
  jest
    .spyOn(db.course_sessions, 'findMany')
    .mockImplementation(jest.fn().mockResolvedValue([session]));
  const published = jest
    .spyOn(db.course_session_batches, 'findMany')
    .mockImplementation(jest.fn().mockResolvedValue([]));
  const sessions = jest
    .spyOn(db.course_sessions, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest
    .spyOn(db.course_session_versions, 'create')
    .mockImplementation(jest.fn());
  jest
    .spyOn(db.tertiary_policy_versions, 'findFirst')
    .mockImplementation(
      jest
        .fn()
        .mockResolvedValue(
          policies === 'none' ? null : { id: 'policy-1', version_no: 4 },
        ),
    );
  jest
    .spyOn(db.attendance_policy_publications, 'findFirst')
    .mockImplementation(
      jest.fn().mockResolvedValue(policies === 'effective' ? {} : null),
    );
  const pins = jest
    .spyOn(db.course_session_policy_pins, 'create')
    .mockImplementation(jest.fn());
  const receipts = jest
    .spyOn(db.course_attendance_receipts, 'create')
    .mockImplementation(jest.fn());
  return {
    db,
    batches,
    published,
    sessions,
    pins,
    receipts,
    store: new PrismaTertiaryAttendancePublication(db),
  };
}

describe('batch publication (FR-004, FR-008)', () => {
  it('publishes once with scoped writes, policy pins and the request digest', async () => {
    const t = setup();
    await expect(
      t.store.commitPublication(scope, batch.id, commit),
    ).resolves.toEqual(lineage[0]);
    expect(t.batches).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          publication_version: null,
        }),
      }),
    );
    expect(t.pins).toHaveBeenCalledTimes(5);
    expect(t.sessions).toHaveBeenLastCalledWith(
      expect.objectContaining({ data: { policy_version: 4 } }),
    );
    expect(t.receipts).toHaveBeenCalledWith({
      data: expect.objectContaining({ payload_digest: 'digest' }),
    });
  });

  it.each(['lapsed', 'none'] as const)(
    'refuses and pins nothing when the institution policy is %s',
    async (policies) => {
      const t = setup(policies);
      await expect(
        t.store.commitPublication(scope, batch.id, commit),
      ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_POLICY_MISSING });
      expect(t.pins).not.toHaveBeenCalled();
      expect(t.batches).not.toHaveBeenCalled();
    },
  );

  it('replays the stored publication without writing again', async () => {
    const t = setup();
    jest
      .mocked(t.db.course_attendance_receipts.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(receipt));
    await expect(
      t.store.commitPublication(scope, batch.id, commit),
    ).resolves.toEqual(lineage[0]);
    expect(t.batches).not.toHaveBeenCalled();
    await expect(
      t.store.commitPublication(scope, batch.id, {
        ...commit,
        publisherId: 'someone-else',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
    });
    await expect(
      t.store.commitPublication(scope, batch.id, {
        ...commit,
        intentId: 'another-intent',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    });
  });

  it('refuses a foreign batch, a stale live version and lost races', async () => {
    const foreign = setup();
    jest.mocked(foreign.db.$queryRaw).mockResolvedValueOnce([]);
    await expect(
      foreign.store.commitPublication(scope, batch.id, commit),
    ).rejects.toThrow('Not found');

    const gone = setup();
    jest
      .mocked(gone.db.course_session_batches.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(
      gone.store.commitPublication(scope, batch.id, commit),
    ).rejects.toThrow('Not found');

    const stale = setup();
    await expect(
      stale.store.commitPublication(scope, batch.id, {
        ...commit,
        expectedLiveVersion: 3,
      }),
    ).rejects.toThrow('Version conflict');

    const lineageMismatch = setup();
    await expect(
      lineageMismatch.store.commitPublication(scope, batch.id, {
        ...commit,
        versions: [],
      }),
    ).rejects.toThrow('Version conflict');

    const raced = setup();
    raced.batches.mockResolvedValue({ count: 0 });
    await expect(
      raced.store.commitPublication(scope, batch.id, commit),
    ).rejects.toThrow('Version conflict');

    const moved = setup();
    moved.sessions.mockResolvedValue({ count: 0 });
    await expect(
      moved.store.commitPublication(scope, batch.id, commit),
    ).rejects.toThrow('Version conflict');
    expect(moved.receipts).not.toHaveBeenCalled();
  });

  it('continues an existing lineage', async () => {
    const t = setup();
    const prior = [{ ...lineage[0], batchId: 'batch-0' }];
    jest
      .mocked(t.db.course_session_batches.findFirst)
      .mockImplementation(
        jest
          .fn()
          .mockImplementation((args: { where: { id?: string } }) =>
            Promise.resolve(
              args.where.id
                ? { ...batch, publication_version: null }
                : { ...batch, id: 'batch-0', publication_version: 1 },
            ),
          ),
      );
    t.published.mockImplementation(
      jest.fn().mockResolvedValue([{ id: 'batch-0', publication_version: 1 }]),
    );
    await expect(
      t.store.commitPublication(scope, batch.id, {
        ...commit,
        expectedLiveVersion: 1,
        versions: [
          { ...prior[0], status: 'superseded' },
          { ...lineage[0], version: 2 },
        ],
      }),
    ).resolves.toMatchObject({ version: 2 });
  });
});

describe('published-session listing (FR-008)', () => {
  const row = (id: string) => ({
    session_id: id,
    batch_id: batch.id,
    publication_version: 1,
    state: 'published',
    offering_id: session.offering_id,
    period_id: session.period_id,
    starts_at: session.starts_at,
    ends_at: session.ends_at,
    timezone: session.timezone,
    calendar_version: session.calendar_version,
    room_id: session.room_id,
    staff_id: session.staff_id,
    timetable_version: session.timetable_version,
  });

  it('returns a keyset page bound to scope and actor', async () => {
    const t = setup();
    jest.mocked(t.db.$queryRaw).mockResolvedValueOnce([row('a'), row('b')]);
    const page = await t.store.listPublishedSessions(scope, 'actor-1', {
      limit: 1,
      after: 'cursor',
      offeringId: version.offeringId,
    });
    expect(page.items.map((i) => i.sessionId)).toEqual(['a']);
    expect(page.items[0]).toMatchObject({ version, publications: lineage });
    expect(page.nextCursor).toBe('a');
    expect(jest.mocked(t.db.$queryRaw).mock.calls[0][0]).toEqual(
      expect.objectContaining({
        values: expect.arrayContaining([
          scope.tenantId,
          scope.organizationId,
          'actor-1',
          'cursor',
          version.offeringId,
          2,
        ]),
      }),
    );
  });

  it('has no next cursor on the last page', async () => {
    const t = setup();
    jest.mocked(t.db.$queryRaw).mockResolvedValueOnce([row('a')]);
    await expect(
      t.store.listPublishedSessions(scope, 'actor-1', { limit: 500 }),
    ).resolves.toMatchObject({ nextCursor: null });
  });
});

// A read that must be complete to be correct refuses over its ceiling; it never truncates.
const over = (row: object, ceiling: number) =>
  Array.from({ length: ceiling + 1 }, () => row);
describe('publication session ceiling', () => {
  it('refuses a batch with more sessions than a batch may hold', async () => {
    const t = setup();
    const read = jest
      .mocked(t.db.course_sessions.findMany)
      .mockImplementation(
        jest.fn().mockResolvedValue(over({ id: 'session-1' }, 100)),
      );
    await expect(
      t.store.commitPublication(scope, batch.id, commit),
    ).rejects.toMatchObject({ code: 'VALIDATION.COLLECTION.TOO_LARGE' });
    expect(read).toHaveBeenCalledWith(expect.objectContaining({ take: 101 }));
    expect(t.batches).not.toHaveBeenCalled();
    expect(t.sessions).not.toHaveBeenCalled();
  });
});
