import { randomBytes } from 'node:crypto';
import { ErrorCode } from '../common/errors/error-codes';
import { attendanceReceiptDigest } from './tertiary-attendance-receipt-digest.helper';
import { PrismaTertiaryAttendanceDecisions } from './tertiary-attendance-prisma-decisions.helper';
import {
  captureTime,
  captureTimeColumns,
} from './tertiary-attendance-prisma-capture-time.helper';
import {
  database,
  instant,
  scope,
  session,
} from './tertiary-attendance-prisma-components.spec-helper';

// A digest key generated for this run only.
const keyBefore = process.env.ENCRYPTION_KEY;
beforeAll(() => {
  process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
});
afterAll(() => {
  if (keyBefore === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = keyBefore;
});

const time = {
  capturedAtUtc: instant.toISOString(),
  receivedAtUtc: instant.toISOString(),
  localDate: '2027-02-01',
  localTime: '11:00:00',
  timezone: 'Africa/Nairobi',
  calendarVersion: '1',
  captureProvenance: { source: 'manual', authoritative: false as const },
  receiptProvenance: { authoritative: true as const },
};
const locked = {
  id: session.id,
  roster_version: 1,
  policy_version: 2,
  base_version: 0,
  state: 'published',
};
const record = {
  id: 'record-1',
  session_id: session.id,
  learner_id: 'l1',
  state: 'present',
  roster_version: 1,
  policy_version: 2,
  base_version: 1,
  intent_id: 'i1',
  decided_by: 'actor-1',
  ...captureTimeColumns(time),
  capture_source: 'manual',
};
const remarkPolicy = {
  purposes: ['welfare'],
  audiences: ['lecturer'],
  retentionDays: { welfare: 30 },
};
const write = {
  expectedBaseVersion: 0,
  nextBaseVersion: 1,
  learnerId: 'l1',
  state: 'present' as const,
  rosterVersion: 1,
  policyVersion: 2,
  intentId: 'i1',
  idempotencyKey: 'key-00001',
  decidedBy: 'actor-1',
  captureTime: time,
  audit: { action: 'a', actorId: 'actor-1', resourceType: 'r' },
};
const correction = {
  expectedVersion: 1,
  state: 'absent' as const,
  reason: 'Checked',
  intentId: 'c1',
  idempotencyKey: 'key-00002',
  correctedBy: 'actor-1',
  captureTime: time,
  audit: write.audit,
};
const next: Parameters<
  PrismaTertiaryAttendanceDecisions['commitRecordAggregate']
>[2] = {
  sessionId: session.id,
  rosterVersion: 1,
  policyVersion: 2,
  baseVersion: 1,
  decisions: { l1: 'present' as const },
  committedIntentIds: ['i1'],
};
const provenance = { actorId: 'actor-1', captureTime: time };
const remark = {
  purpose: 'welfare',
  audience: 'lecturer',
  authorId: 'actor-1',
  text: 'Note',
  priorVersion: null,
  intentId: 'remark-1',
  correctionReason: null,
};

interface State {
  locked?: typeof locked | null;
  assigned?: boolean;
  members?: string[];
  records?: (typeof record)[];
  receipt?: object | null;
  corrections?: object[];
  remark?: object | null;
}

/** Delegates answer from one in-memory state; SQL is routed by its text. */
function setup(state: State = {}) {
  const db = database();
  const {
    locked: row = locked,
    assigned = true,
    members = ['l1'],
    records = [],
    receipt = null,
    corrections = [],
    remark: stored = null,
  } = state;
  jest.mocked(db.$queryRaw).mockImplementation(
    jest.fn().mockImplementation((query: { sql: string }) => {
      if (query.sql.includes('FOR UPDATE OF s'))
        return Promise.resolve(row ? [row] : []);
      if (query.sql.includes('course_session_roster_entries'))
        return Promise.resolve(members.map((learner_id) => ({ learner_id })));
      return Promise.resolve(assigned ? [{ id: session.id }] : []);
    }),
  );
  const returns = (value: unknown) => jest.fn().mockResolvedValue(value);
  jest
    .spyOn(db.course_sessions, 'findFirst')
    .mockImplementation(returns(row ? { ...session, ...row } : null));
  jest
    .spyOn(db.course_session_versions, 'findFirst')
    .mockImplementation(returns({ state: row?.state }));
  const moved = jest
    .spyOn(db.course_sessions, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest
    .spyOn(db.course_attendance, 'findMany')
    .mockImplementation(returns(records));
  const sealed = jest
    .spyOn(db.course_attendance, 'findFirst')
    .mockImplementation(returns(records[0] ?? null));
  const create = jest
    .spyOn(db.course_attendance, 'create')
    .mockImplementation(returns(record));
  jest
    .spyOn(db.course_attendance_corrections, 'findMany')
    .mockImplementation(returns(corrections));
  jest
    .spyOn(db.course_attendance_corrections, 'findFirst')
    .mockImplementation(returns(corrections[0] ?? null));
  const corrected = jest
    .spyOn(db.course_attendance_corrections, 'create')
    .mockImplementation(jest.fn());
  jest
    .spyOn(db.attendance_remarks, 'findFirst')
    .mockImplementation(returns(stored));
  jest
    .spyOn(db.attendance_remarks, 'findMany')
    .mockImplementation(returns(stored ? [stored] : []));
  const remarked = jest
    .spyOn(db.attendance_remarks, 'create')
    .mockImplementation(returns({ id: 'm1', version: 1 }));
  jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockImplementation(returns(receipt));
  jest
    .spyOn(db.course_attendance_receipts, 'create')
    .mockImplementation(jest.fn());
  jest
    .spyOn(db.course_session_policy_pins, 'findFirst')
    .mockImplementation(returns({ policy_id: 'p', policy_version: 1 }));
  jest
    .spyOn(db.tertiary_policy_versions, 'findFirst')
    .mockImplementation(
      returns({ id: 'p', version_no: 1, body: remarkPolicy }),
    );
  return {
    db,
    moved,
    sealed,
    create,
    corrected,
    remarked,
    store: new PrismaTertiaryAttendanceDecisions(db),
  };
}

const commitAggregate = (
  t: ReturnType<typeof setup>,
  state: typeof next = next,
) => t.store.commitRecordAggregate(scope, session.id, state, 'i1', provenance);

describe('deliberate decisions (FR-006, FR-007)', () => {
  it('seals one new decision against the locked roster, policy and base', async () => {
    const t = setup();
    t.sealed.mockImplementation(jest.fn().mockResolvedValue(null));
    jest
      .mocked(t.db.course_attendance.findMany)
      .mockImplementationOnce(jest.fn().mockResolvedValue([]))
      .mockImplementationOnce(jest.fn().mockResolvedValue([record]));
    await expect(commitAggregate(t)).resolves.toEqual(next);
    expect(t.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        base_version: 1,
        decided_by: 'actor-1',
      }),
    });
  });

  it('replays an exact decision and refuses a changed one', async () => {
    const t = setup({ records: [record] });
    await expect(commitAggregate(t)).resolves.toEqual(next);
    expect(t.create).not.toHaveBeenCalled();
    await expect(
      commitAggregate(t, { ...next, decisions: { l1: 'late' } }),
    ).rejects.toThrow('Version conflict');
  });

  it('refuses a successor that does not add exactly one decision', async () => {
    const t = setup();
    await expect(
      commitAggregate(t, { ...next, baseVersion: 9 }),
    ).rejects.toThrow('Version conflict');
  });

  it.each([
    [
      'no published policy',
      { locked: { ...locked, policy_version: 0 } },
      ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
    ],
    ['an unassigned actor', { assigned: false }, ErrorCode.RESOURCE_NOT_FOUND],
    [
      'a learner off the roster',
      { members: [] },
      ErrorCode.TERTIARY_ATTENDANCE_ROSTER_STALE,
    ],
  ])('refuses %s', async (_name, state, code) => {
    const t = setup(state);
    const policyVersion =
      'locked' in state ? state.locked.policy_version : next.policyVersion;
    await expect(
      commitAggregate(t, { ...next, policyVersion }),
    ).rejects.toMatchObject({ code });
    expect(t.create).not.toHaveBeenCalled();
  });

  it('refuses a second decision and a lost base race', async () => {
    const sealed = setup();
    sealed.sealed.mockImplementation(jest.fn().mockResolvedValue(record));
    await expect(commitAggregate(sealed)).rejects.toThrow('Version conflict');
    const raced = setup();
    raced.moved.mockResolvedValue({ count: 0 });
    await expect(commitAggregate(raced)).rejects.toThrow('Version conflict');
  });
});

describe('capture decisions', () => {
  it('reports session facts, or nothing for a foreign session', async () => {
    const t = setup();
    await expect(
      t.store.captureSessionFacts(scope, session.id, 'actor-1', 'l1'),
    ).resolves.toMatchObject({ learnerOnRoster: true, actorMayCapture: true });
    await expect(
      setup({
        locked: { ...locked, state: 'draft' },
      }).store.captureSessionFacts(scope, session.id, 'actor-1', 'other'),
    ).resolves.toMatchObject({
      learnerOnRoster: false,
      actorMayCapture: false,
    });
    await expect(
      setup({ locked: null }).store.captureSessionFacts(
        scope,
        session.id,
        'actor-1',
        'l1',
      ),
    ).resolves.toBeNull();
  });

  it('commits a record and returns its projection', async () => {
    const t = setup({
      remark: {
        purpose: 'welfare',
        audience: 'lecturer',
        text: 'Note',
        version: 1,
        retention_days: 30,
        author_id: 'actor-1',
      },
    });
    t.sealed
      .mockImplementationOnce(jest.fn().mockResolvedValue(null))
      .mockImplementation(jest.fn().mockResolvedValue(record));
    await expect(
      t.store.commitCaptureRecord(scope, session.id, write),
    ).resolves.toMatchObject({
      status: 'committed',
      row: {
        recordId: record.id,
        version: 1,
        supersedesVersion: null,
        correctionReason: null,
        remark: { retentionDays: 30 },
        actorMayCorrect: true,
      },
    });
  });

  it('replays a committed record from its receipt without a second write', async () => {
    const { canonicalJson } =
      await import('../attendance/attendance-intent.helper');
    const t = setup({
      records: [record],
      corrections: [
        {
          ...record,
          record_id: record.id,
          version: 2,
          prior_version: 1,
          state: 'late',
          intent_id: 'c1',
          corrected_by: 'actor-1',
          reason: 'Late',
        },
      ],
      receipt: {
        resource_id: session.id,
        actor_id: 'actor-1',
        intent_id: write.intentId,
        idempotency_key: write.idempotencyKey,
        payload_digest: canonicalJson({
          learnerId: 'l1',
          state: 'present',
          rosterVersion: 1,
          policyVersion: 2,
        }),
        result_id: record.id,
      },
    });
    await expect(
      t.store.commitCaptureRecord(scope, session.id, write),
    ).resolves.toMatchObject({
      status: 'committed',
      row: { state: 'late', version: 2, intentId: 'c1' },
    });
    expect(t.create).not.toHaveBeenCalled();
    await expect(
      commitAggregate(t, { ...next, decisions: { l1: 'late' } }),
    ).rejects.toThrow('Version conflict');
  });

  it('distinguishes a version conflict from a reused intent', async () => {
    await expect(
      setup().store.commitCaptureRecord(scope, session.id, {
        ...write,
        expectedBaseVersion: 7,
      }),
    ).resolves.toEqual({ status: 'version_conflict' });
    await expect(
      setup({ receipt: { resource_id: 'x' } }).store.commitCaptureRecord(
        scope,
        session.id,
        write,
      ),
    ).resolves.toEqual({ status: 'intent_conflict' });
  });

  it('is opaque for a foreign or vanished record', async () => {
    await expect(
      setup().store.captureRecord(scope, 'r', 'actor-1'),
    ).resolves.toBeNull();
    const orphan = setup({ records: [record] });
    jest
      .mocked(orphan.db.course_sessions.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(
      orphan.store.captureRecord(scope, 'r', 'actor-1'),
    ).resolves.toBeNull();
  });
});

describe('reasoned corrections', () => {
  const run = (t: ReturnType<typeof setup>) =>
    t.store.appendCaptureCorrection(scope, record.id, correction);

  it('keeps a keyed digest, not the correction reason, in the receipt', async () => {
    const t = setup({ records: [record] });
    await run(t);
    const [[args]] = jest.mocked(t.db.course_attendance_receipts.create).mock
      .calls;
    expect(JSON.stringify(args.data)).not.toContain(correction.reason);
    expect(args.data.payload_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('appends a successor and keeps the sealed original', async () => {
    const t = setup({ records: [record] });
    await expect(run(t)).resolves.toMatchObject({ status: 'committed' });
    expect(t.corrected).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 2,
        prior_version: 1,
        reason: 'Checked',
        organization_id: scope.organizationId,
      }),
    });
  });

  it('answers a stale head, a reused intent and hidden records', async () => {
    const stale = setup({
      records: [record],
      corrections: [{ ...record, version: 3, prior_version: 2, reason: 'r' }],
    });
    await expect(run(stale)).resolves.toEqual({ status: 'version_conflict' });
    await expect(
      run(setup({ records: [record], receipt: { resource_id: 'x' } })),
    ).resolves.toEqual({ status: 'intent_conflict' });
    await expect(run(setup())).rejects.toThrow('Not found');
    await expect(
      run(setup({ records: [record], assigned: false })),
    ).rejects.toThrow('Not found');
    await expect(
      setup().store.appendCaptureCorrection(scope, record.id, {
        ...correction,
        reason: ' ',
      }),
    ).rejects.toThrow('Version conflict');
  });
});

describe('remarks (FR-007)', () => {
  const run = (t: ReturnType<typeof setup>, input = remark) =>
    t.store.writeRemark(scope, record.id, input);

  it('stores an approved remark with its retention, once per intent', async () => {
    const t = setup({ records: [record] });
    await expect(run(t)).resolves.toEqual({ version: 1 });
    expect(t.remarked).toHaveBeenCalledWith({
      data: expect.objectContaining({ retention_days: 30, version: 1 }),
    });
    // Same content under no recorded intent is a stale write, not a replay.
    const stale = setup({ records: [record], remark: { version: 1 } });
    await expect(run(stale)).rejects.toThrow('Version conflict');
    expect(stale.remarked).not.toHaveBeenCalled();
  });

  it('refuses unapproved audiences and hidden records', async () => {
    await expect(
      run(setup({ records: [record] }), { ...remark, audience: 'guardian' }),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
    });
    await expect(run(setup())).rejects.toThrow('Not found');
    await expect(
      run(setup({ records: [record], assigned: false })),
    ).rejects.toThrow('Not found');
  });
});

describe('a successor cannot rewrite history or answer for a lost row', () => {
  it('refuses a successor that changes a sealed decision', async () => {
    const t = setup({ records: [record] });
    await expect(
      t.store.commitRecordAggregate(
        scope,
        session.id,
        {
          ...next,
          decisions: { l1: 'late', l2: 'present' },
          committedIntentIds: ['i1', 'i2'],
        },
        'i2',
        provenance,
      ),
    ).rejects.toThrow('Version conflict');
    expect(t.create).not.toHaveBeenCalled();
  });

  it('answers not found when the replayed record is gone', async () => {
    const { canonicalJson } =
      await import('../attendance/attendance-intent.helper');
    const receipt = (
      resource_id: string,
      content: object,
      key: string,
      digest = canonicalJson(content),
    ) => ({
      resource_id,
      actor_id: 'actor-1',
      intent_id: key === write.idempotencyKey ? 'i1' : 'c1',
      idempotency_key: key,
      payload_digest: digest,
      result_id: 'gone',
    });
    await expect(
      setup({
        receipt: receipt(
          session.id,
          {
            learnerId: 'l1',
            state: 'present',
            rosterVersion: 1,
            policyVersion: 2,
          },
          write.idempotencyKey,
        ),
      }).store.commitCaptureRecord(scope, session.id, write),
    ).rejects.toThrow('Not found');
    const t = setup({
      records: [record],
      receipt: receipt(
        record.id,
        { state: 'absent', reason: 'Checked', expectedVersion: 1 },
        correction.idempotencyKey,
        attendanceReceiptDigest(
          canonicalJson({
            state: 'absent',
            reason: 'Checked',
            expectedVersion: 1,
          }),
        ),
      ),
    });
    t.sealed
      .mockImplementationOnce(jest.fn().mockResolvedValue(record))
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(
      t.store.appendCaptureCorrection(scope, record.id, correction),
    ).rejects.toThrow('Not found');
  });
});

describe('stored values are read strictly', () => {
  it('reads a capture time back from its columns and refuses an unknown state', async () => {
    // NOT NULL typed columns cannot hold a partial capture time.
    expect(
      captureTime({ ...captureTimeColumns(time), capture_source: 'manual' }),
    ).toEqual(time);
    await expect(
      commitAggregate(setup({ records: [{ ...record, state: 'bad' }] })),
    ).rejects.toThrow('Version conflict');
  });
});

// A read that must be complete to be correct refuses over its ceiling; it never truncates.
const over = (row: object, ceiling: number) =>
  Array.from({ length: ceiling + 1 }, () => row);
describe('decision read ceilings', () => {
  it.each([
    ['course_attendance', 10_000],
    ['course_attendance_corrections', 10_000],
  ] as const)(
    'refuses to decide with %s over the ceiling and writes nothing',
    async (table, ceiling) => {
      const t = setup();
      const read = jest
        .mocked(t.db[table].findMany)
        .mockImplementation(jest.fn().mockResolvedValue(over(record, ceiling)));
      await expect(commitAggregate(t)).rejects.toMatchObject({
        code: 'VALIDATION.COLLECTION.TOO_LARGE',
      });
      expect(read).toHaveBeenCalledWith(
        expect.objectContaining({ take: ceiling + 1 }),
      );
      expect(t.create).not.toHaveBeenCalled();
    },
  );

  it('refuses a record with remarks over the ceiling', async () => {
    const t = setup({ records: [record] });
    const read = jest
      .mocked(t.db.attendance_remarks.findMany)
      .mockImplementation(
        jest.fn().mockResolvedValue(over({ intent_id: null }, 1000)),
      );
    await expect(
      t.store.captureRecord(scope, record.id, 'actor-1'),
    ).rejects.toMatchObject({ code: 'VALIDATION.COLLECTION.TOO_LARGE' });
    expect(read).toHaveBeenCalledWith(expect.objectContaining({ take: 1001 }));
  });
});
