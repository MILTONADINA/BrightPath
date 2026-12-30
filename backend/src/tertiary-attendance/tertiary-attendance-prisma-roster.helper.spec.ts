import {
  database,
  qrRow,
  scope,
  session,
} from './tertiary-attendance-prisma-components.spec-helper';
import {
  isAssignedLecturer,
  lockSession,
  pinnedPolicy,
  findReceipt,
  receiptText,
} from './tertiary-attendance-prisma-access.helper';
import {
  qrLifetimeSeconds,
  remarkApprovalBody,
  unitPolicy,
} from './tertiary-attendance-prisma-bodies.helper';
import { PrismaTertiaryAttendanceRoster } from './tertiary-attendance-prisma-roster.helper';

const member = (learner: string, profile: string | null) => ({
  learner_id: learner,
  profile_id: profile,
  unit_key: 'offering',
  registered_kinds: ['kind-1'],
  exempt_item_ids: [],
  accommodated_item_ids: [],
});
const rules = {
  rules: {
    offering: { unit: 'offering', sessionKinds: ['kind-1'], threshold: 0.5 },
  },
};
const remarkBody = {
  purposes: ['welfare'],
  audiences: ['lecturer'],
  retentionDays: { welfare: 30 },
};

function withPolicy(db: ReturnType<typeof database>, body: unknown) {
  jest
    .spyOn(db.course_session_policy_pins, 'findFirst')
    .mockImplementation(
      jest.fn().mockResolvedValue({ policy_id: 'p', policy_version: 2 }),
    );
  jest
    .spyOn(db.tertiary_policy_versions, 'findFirst')
    .mockImplementation(
      jest.fn().mockResolvedValue({ id: 'p', version_no: 2, body }),
    );
}

function setup() {
  const db = database();
  jest
    .spyOn(db.course_sessions, 'findFirst')
    .mockImplementation(jest.fn().mockResolvedValue(session));
  return { db, store: new PrismaTertiaryAttendanceRoster(db) };
}

describe('roster source (FR-002)', () => {
  it('pages the registered learners with the pinned unit policy', async () => {
    const t = setup();
    withPolicy(t.db, rules);
    jest
      .mocked(t.db.$queryRaw)
      .mockResolvedValueOnce([{ id: 'session-1' }])
      .mockResolvedValueOnce([member('a', 'pa'), member('b', null)])
      .mockResolvedValueOnce([{ id: 'session-1', kind: 'kind-1' }]);
    await expect(
      t.store.sessionRoster(scope, session.id, 'actor-1', { limit: 1 }),
    ).resolves.toMatchObject({
      rosterVersion: 1,
      policy: { policyId: 'p', version: 2, approved: true },
      registrations: [{ learnerId: 'a' }],
      nextCursor: 'a',
    });
  });

  it('continues after a cursor and reports a missing policy as pending', async () => {
    const t = setup();
    jest
      .spyOn(t.db.course_session_policy_pins, 'findFirst')
      .mockImplementation(jest.fn().mockResolvedValue(null));
    jest
      .mocked(t.db.$queryRaw)
      .mockResolvedValueOnce([{ id: 'session-1' }])
      .mockResolvedValueOnce([member('a', 'pa'), member('b', 'pb')])
      .mockResolvedValueOnce([]);
    await expect(
      t.store.sessionRoster(scope, session.id, 'actor-1', {
        limit: 10,
        after: 'a',
      }),
    ).resolves.toMatchObject({
      policy: null,
      registrations: [{ learnerId: 'b' }],
      nextCursor: null,
    });
  });

  it('is opaque for a foreign session or an unassigned actor', async () => {
    const t = setup();
    jest.mocked(t.db.$queryRaw).mockResolvedValueOnce([]);
    await expect(
      t.store.sessionRoster(scope, session.id, 'other', { limit: 5 }),
    ).resolves.toBeNull();
    jest
      .mocked(t.db.course_sessions.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(
      t.store.sessionRoster(scope, session.id, 'other', { limit: 5 }),
    ).resolves.toBeNull();
    await expect(t.store.nfcContext(scope, session.id)).resolves.toBeNull();
  });
});

describe('evidence contexts (FR-011, FR-012)', () => {
  it('projects one challenge: nonces, accepted answers and corrections', async () => {
    const t = setup();
    jest
      .spyOn(t.db.attendance_qr_challenges, 'findFirst')
      .mockImplementation(jest.fn().mockResolvedValue(qrRow));
    const signal = (outcome: string, data: unknown) => ({
      outcome,
      signal_data: data,
    });
    jest.spyOn(t.db.attendance_capture_signals, 'findMany').mockImplementation(
      jest.fn().mockResolvedValue([
        signal('accepted_as_evidence', {
          challengeId: qrRow.id,
          responseNonce: 'n1',
          principalId: 'pa',
        }),
        signal('rejected', { challengeId: qrRow.id }),
        signal('accepted_as_evidence', { challengeId: 'other' }),
        signal('accepted_as_evidence', null),
      ]),
    );
    jest
      .mocked(t.db.$queryRaw)
      .mockResolvedValueOnce([member('a', 'pa'), member('b', null)])
      .mockResolvedValueOnce([{ profile_id: 'pa' }]);
    await expect(t.store.qrLearnerContext(scope, qrRow.id)).resolves.toEqual({
      enrolledLearnerIds: ['pa'],
      usedNonces: ['n1'],
      answeredLearnerIds: ['pa'],
      correctedLearnerIds: ['pa'],
      riskFlag: true,
    });
  });

  it('returns null for a foreign challenge', async () => {
    const t = setup();
    jest
      .spyOn(t.db.attendance_qr_challenges, 'findFirst')
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(t.store.qrLearnerContext(scope, 'x')).resolves.toBeNull();
  });

  it('spends only the challenges whose tap reached review', async () => {
    const t = setup();
    jest.spyOn(t.db.attendance_nfc_cards, 'findMany').mockImplementation(
      jest.fn().mockResolvedValue([
        {
          card_uid: 'c',
          principal_id: 'pa',
          revoked: false,
          shared: false,
        },
      ]),
    );
    const data = (batch: unknown, verdict: unknown) => ({
      batch_data: { batch, verdict },
    });
    jest.spyOn(t.db.attendance_nfc_batches, 'findMany').mockImplementation(
      jest.fn().mockResolvedValue([
        data(
          {
            signals: [
              { sequence: 1, challengeId: 'tap-1' },
              { sequence: 2, challengeId: 'tap-2' },
              null,
            ],
          },
          {
            signals: [
              { sequence: 1, outcome: 'review' },
              { sequence: 2, outcome: 'rejected' },
              null,
            ],
          },
        ),
        data(null, null),
        data({ signals: 1 }, { signals: 1 }),
        { batch_data: null },
      ]),
    );
    jest.mocked(t.db.$queryRaw).mockResolvedValueOnce([member('a', 'pa')]);
    await expect(t.store.nfcContext(scope, session.id)).resolves.toEqual({
      cards: {
        c: { cardUid: 'c', principalId: 'pa', revoked: false, shared: false },
      },
      enrolledPrincipalIds: ['pa'],
      usedChallengeIds: ['tap-1'],
    });
  });

  it('reads the remark approval from the pinned version only', async () => {
    const t = setup();
    jest
      .spyOn(t.db.course_attendance, 'findFirst')
      .mockImplementation(
        jest.fn().mockResolvedValue({ session_id: session.id }),
      );
    withPolicy(t.db, remarkBody);
    await expect(t.store.remarkApproval(scope, 'r')).resolves.toEqual(
      remarkBody,
    );
    jest
      .mocked(t.db.tertiary_policy_versions.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(t.store.remarkApproval(scope, 'r')).resolves.toBeNull();
    jest
      .mocked(t.db.course_attendance.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(t.store.remarkApproval(scope, 'r')).resolves.toBeNull();
  });
});

describe('published policy bodies supply every value', () => {
  it.each([
    null,
    [],
    {},
    { rules: { a: null } },
    { rules: { a: { unit: 'nope', sessionKinds: [], threshold: 1 } } },
    { rules: { a: { unit: 'offering', sessionKinds: [1], threshold: 1 } } },
    { rules: { a: { unit: 'offering', sessionKinds: 'x', threshold: 1 } } },
    { rules: { a: { unit: 'offering', sessionKinds: [] } } },
  ])('reads a malformed unit policy %j as no policy', (body) => {
    expect(unitPolicy('p', 1, body)).toBeNull();
  });

  it.each([
    null,
    { purposes: [], audiences: [] },
    { ...remarkBody, retentionDays: { welfare: 0 } },
    { ...remarkBody, retentionDays: { welfare: '1' } },
    { ...remarkBody, purposes: 'welfare' },
  ])('reads a malformed remark policy %j as no approval', (body) => {
    expect(remarkApprovalBody(body)).toBeNull();
  });

  it('accepts only a positive whole QR lifetime', () => {
    expect(qrLifetimeSeconds({ challengeTtlSeconds: 45 })).toBe(45);
    for (const body of [null, {}, { challengeTtlSeconds: 0 }])
      expect(qrLifetimeSeconds(body)).toBeNull();
  });
});

describe('shared scoped access', () => {
  it('refuses an unlocked session and an unassigned actor', async () => {
    const db = database();
    jest.mocked(db.$queryRaw).mockResolvedValue([]);
    await expect(lockSession(db, scope, 's')).rejects.toThrow('Not found');
    await expect(isAssignedLecturer(db, scope, 's', 'a')).resolves.toBe(false);
  });

  it('returns no policy without a pin', async () => {
    const db = database();
    jest
      .spyOn(db.course_session_policy_pins, 'findFirst')
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(
      pinnedPolicy(db, scope, 's', 'attendance_qr'),
    ).resolves.toBeNull();
  });

  it('tells a new operation from a reused identity', async () => {
    const db = database();
    const find = jest.fn().mockResolvedValue(null);
    jest
      .spyOn(db.course_attendance_receipts, 'findFirst')
      .mockImplementation(find);
    const op = {
      operation: 'x',
      resourceId: 'r',
      actorId: 'a',
      intentId: 'i',
      idempotencyKey: 'k',
      content: {},
    };
    await expect(findReceipt(db, scope, op)).resolves.toEqual({
      status: 'none',
    });
    find.mockResolvedValue({ resource_id: 'other' });
    await expect(findReceipt(db, scope, op)).resolves.toEqual({
      status: 'different',
    });
  });

  it('refuses a corrupt receipt result', () => {
    expect(receiptText({ a: 'b' }, 'a')).toBe('b');
    for (const value of [null, [], 'x', { a: 1 }])
      expect(() => receiptText(value, 'a')).toThrow('Not found');
  });
});

// A read that must be complete to be correct refuses over its ceiling; it never truncates.
const over = (row: object, ceiling: number) =>
  Array.from({ length: ceiling + 1 }, () => row);
describe('evidence context ceilings', () => {
  const card = {
    card_uid: 'c',
    principal_id: 'pa',
    revoked: false,
    shared: false,
  };
  function contexts() {
    const t = setup();
    const cards = jest
      .spyOn(t.db.attendance_nfc_cards, 'findMany')
      .mockImplementation(jest.fn().mockResolvedValue([card]));
    const batches = jest
      .spyOn(t.db.attendance_nfc_batches, 'findMany')
      .mockImplementation(jest.fn().mockResolvedValue([]));
    jest.mocked(t.db.$queryRaw).mockResolvedValue([member('a', 'pa')]);
    return { ...t, cards, batches };
  }

  it('loads only the tapped cards', async () => {
    const t = contexts();
    await t.store.nfcContext(scope, session.id, ['c', 'c', 'd']);
    expect(t.cards).toHaveBeenCalledWith({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        card_uid: { in: ['c', 'd'] },
      },
      take: 10_001,
    });
  });

  it('refuses the context with cards over the ceiling', async () => {
    const t = contexts();
    t.cards.mockImplementation(jest.fn().mockResolvedValue(over(card, 10_000)));
    await expect(t.store.nfcContext(scope, session.id)).rejects.toMatchObject({
      code: 'VALIDATION.COLLECTION.TOO_LARGE',
    });
  });

  it('refuses the context with reader batches over the ceiling', async () => {
    const t = contexts();
    t.batches.mockImplementation(
      jest.fn().mockResolvedValue(over({ batch_data: null }, 1000)),
    );
    await expect(t.store.nfcContext(scope, session.id)).rejects.toMatchObject({
      code: 'VALIDATION.COLLECTION.TOO_LARGE',
    });
    expect(t.batches).toHaveBeenCalledWith(
      expect.objectContaining({ take: 1001 }),
    );
  });

  it('refuses a QR context with signals over the ceiling', async () => {
    const t = contexts();
    jest
      .spyOn(t.db.attendance_qr_challenges, 'findFirst')
      .mockResolvedValue(qrRow);
    const signals = jest
      .spyOn(t.db.attendance_capture_signals, 'findMany')
      .mockImplementation(
        jest
          .fn()
          .mockResolvedValue(
            over({ outcome: 'rejected', signal_data: null }, 10_000),
          ),
      );
    await expect(
      t.store.qrLearnerContext(scope, qrRow.id),
    ).rejects.toMatchObject({ code: 'VALIDATION.COLLECTION.TOO_LARGE' });
    expect(signals).toHaveBeenCalledWith(
      expect.objectContaining({ take: 10_001 }),
    );
  });
});
