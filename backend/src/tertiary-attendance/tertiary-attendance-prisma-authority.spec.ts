import { randomBytes } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryAttendanceCaptureRemarkDto } from './dto/capture-remark.dto';
import { TertiaryAttendanceNfcCardRevocationDto } from './dto/evidence-nfc.dto';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TertiaryAttendanceAdmissionService,
} from './tertiary-attendance-admission.service';
import { IDEMPOTENCY_REUSE_CODE } from './tertiary-attendance-batch.helper';
import { writeCaptureRemark } from './tertiary-attendance-capture-record.helper';
import { revokeNfcCardEvidence } from './tertiary-attendance-evidence-write.helper';
import { AttendanceNamedApprovers } from './tertiary-attendance-policy.helper';
import { pinnedPolicy } from './tertiary-attendance-prisma-access.helper';
import { PrismaTertiaryAttendanceDecisions } from './tertiary-attendance-prisma-decisions.helper';
import { PrismaTertiaryAttendanceNfc } from './tertiary-attendance-prisma-nfc.helper';
import { PrismaTertiaryAttendancePublication } from './tertiary-attendance-prisma-publication.helper';
import {
  PrismaTertiaryAttendanceEvidenceStore,
  PrismaTertiaryAttendanceStore,
} from './tertiary-attendance-prisma-store.helper';
import {
  batch,
  database,
  instant,
  scope,
  session,
} from './tertiary-attendance-prisma-components.spec-helper';

const returns = (value: unknown) => jest.fn().mockResolvedValue(value);
interface Sql {
  sql: string;
  values: unknown[];
}

// ---- AC3 / AC5: publication ----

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

interface Sources {
  linked: boolean;
  timetableVersion: number;
  assignmentEnded: Date | null;
}

/** `whileWaiting` runs when the offering lock is granted: what changed meanwhile. */
function publication(
  whileWaiting: (sources: Sources) => void = () => undefined,
  families: readonly string[] = ['attendance_unit'],
) {
  const db = database();
  const sources: Sources = {
    linked: true,
    timetableVersion: 1,
    assignmentEnded: null,
  };
  const statements: string[] = [];
  jest.mocked(db.$queryRaw).mockImplementation(
    jest.fn().mockImplementation((query: Sql) => {
      statements.push(query.sql);
      if (query.sql.includes('course_attendance_source_pins'))
        return Promise.resolve(
          sources.linked
            ? [
                {
                  starts_at: new Date('2027-01-01T00:00:00Z'),
                  ends_at: new Date('2027-07-01T00:00:00Z'),
                  timezone: 'Africa/Nairobi',
                  calendar_id: '1',
                  version_no: sources.timetableVersion,
                },
              ]
            : [],
        );
      // The publisher still holds the batch's assignment (locked recheck).
      if (query.sql.includes('st.user_id FROM'))
        return Promise.resolve([{ id: 'assignment-1', user_id: 'actor-1' }]);
      if (query.sql.includes('tertiary_lecturer_assignments'))
        return Promise.resolve([]);
      whileWaiting(sources);
      return Promise.resolve([{ offering_id: batch.offering_id }]);
    }),
  );
  jest.spyOn(db.tertiary_lecturer_assignments, 'findFirst').mockImplementation(
    jest.fn().mockImplementation(() =>
      Promise.resolve({
        staff_id: 'staff-1',
        offering_id: batch.offering_id,
        started_at: new Date('2027-01-01T00:00:00Z'),
        ended_at: sources.assignmentEnded,
      }),
    ),
  );
  jest
    .spyOn(db.course_session_batches, 'findFirst')
    .mockImplementation(
      jest
        .fn()
        .mockImplementation((args: { where: { id?: string } }) =>
          Promise.resolve(args.where.id ? batch : null),
        ),
    );
  const published = jest
    .spyOn(db.course_session_batches, 'updateMany')
    .mockResolvedValue({ count: 1 });
  const receipt = jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockImplementation(returns(null));
  jest
    .spyOn(db.course_sessions, 'findMany')
    .mockImplementation(returns([session]));
  jest
    .spyOn(db.course_session_batches, 'findMany')
    .mockImplementation(returns([]));
  const moved = jest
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
        .mockImplementation((args: { where: { policy_kind: string } }) =>
          Promise.resolve(
            families.includes(args.where.policy_kind)
              ? { id: args.where.policy_kind, version_no: 4 }
              : null,
          ),
        ),
    );
  jest
    .spyOn(db.attendance_policy_publications, 'findFirst')
    .mockImplementation(returns({}));
  const pins = jest
    .spyOn(db.course_session_policy_pins, 'create')
    .mockImplementation(jest.fn());
  jest
    .spyOn(db.course_attendance_receipts, 'create')
    .mockImplementation(jest.fn());
  const store = new PrismaTertiaryAttendancePublication(db);
  return {
    db,
    statements,
    published,
    receipt,
    moved,
    pins,
    run: () => store.commitPublication(scope, batch.id, commit),
  };
}

describe('AC3 publication rechecks its sources inside its transaction (FR-008)', () => {
  it('publishes unchanged sources and holds them until commit', async () => {
    const t = publication();
    await expect(t.run()).resolves.toEqual(lineage[0]);
    const held = t.statements.filter((s) => s.includes('FOR SHARE'));
    // Sources, assignments, and the publisher's own assignment.
    expect(held).toHaveLength(3);
  });

  it.each<[string, (sources: Sources) => void]>([
    ['the source linkage is revoked', (s) => (s.linked = false)],
    ['the timetable version is superseded', (s) => (s.timetableVersion = 2)],
    ['the staff assignment ends', (s) => (s.assignmentEnded = instant)],
  ])('refuses when %s while it waits', async (_name, change) => {
    const t = publication(change);
    await expect(t.run()).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    });
    expect(t.published).not.toHaveBeenCalled();
    expect(t.moved).not.toHaveBeenCalled();
    expect(t.pins).not.toHaveBeenCalled();
  });

  it('replays a committed publication without rechecking', async () => {
    const t = publication((s) => (s.linked = false));
    t.receipt.mockImplementation(
      returns({
        resource_id: batch.id,
        actor_id: 'actor-1',
        intent_id: commit.intentId,
        idempotency_key: commit.idempotencyKey,
        payload_digest: commit.payloadDigest,
        result_version: 1,
      }),
    );
    await expect(t.run()).resolves.toEqual(lineage[0]);
  });
});

describe('AC5 publication needs an in-force attendance policy (FR-002)', () => {
  it.each<[string, readonly string[]]>([
    ['nothing is published', []],
    ['only other families are published', ['attendance_session']],
  ])('refuses with a stable code when %s', async (_name, families) => {
    const t = publication(undefined, families);
    await expect(t.run()).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_POLICY_MISSING,
    });
    expect(t.published).not.toHaveBeenCalled();
    expect(t.moved).not.toHaveBeenCalled();
    expect(t.pins).not.toHaveBeenCalled();
  });

  it('refuses a published version whose effective window is not open', async () => {
    const t = publication();
    jest
      .mocked(t.db.attendance_policy_publications.findFirst)
      .mockImplementation(returns(null));
    await expect(t.run()).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_POLICY_MISSING,
    });
    expect(t.published).not.toHaveBeenCalled();
  });

  it('pins the version it was published with and reads that one later', async () => {
    const t = publication();
    await t.run();
    expect(t.pins).toHaveBeenCalledWith({
      data: expect.objectContaining({
        family: 'attendance_unit',
        policy_version: 4,
      }),
    });
    jest
      .spyOn(t.db.course_session_policy_pins, 'findFirst')
      .mockImplementation(
        returns({ policy_id: 'attendance_unit', policy_version: 4 }),
      );
    const read = jest.mocked(t.db.tertiary_policy_versions.findFirst);
    read.mockClear();
    await pinnedPolicy(t.db, scope, session.id, 'attendance_unit');
    expect(read).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: 'attendance_unit',
        version_no: 4,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      }),
    });
  });
});

// ---- AC4: card revocation ----

class Named extends AttendanceNamedApprovers {
  readonly asked: unknown[][] = [];
  constructor(private readonly person: string) {
    super();
  }
  isNamedApprover(
    ...args: [string, string, string, unknown?]
  ): Promise<boolean> {
    this.asked.push(args);
    return Promise.resolve(args[2] === this.person);
  }
}

const revocation = {
  intentId: 'revoke-1',
  idempotencyKey: 'revoke-0001',
  reason: 'lost' as const,
  revokedBy: 'lecturer-1',
  sessionId: session.id,
  card: { cardUid: 'c', principalId: 'holder', revoked: true, shared: false },
};

/** One lecturer teaches the session; its roster holds `rostered`. */
function cards(rostered = 'holder', approver = 'approver-1') {
  const db = database();
  jest.mocked(db.$queryRaw).mockImplementation(
    jest.fn().mockImplementation((query: Sql) => {
      const own =
        query.values.includes(scope.tenantId) &&
        query.values.includes(scope.organizationId);
      if (!own) return Promise.resolve([]);
      if (query.sql.includes('attendance_nfc_cards'))
        return Promise.resolve([{ id: 'card-1', principal_id: 'holder' }]);
      if (query.sql.includes('course_session_roster_entries'))
        return Promise.resolve([{ profile_id: rostered }]);
      return Promise.resolve(
        query.values.includes('lecturer-1') && query.values.includes(session.id)
          ? [{ id: session.id }]
          : [],
      );
    }),
  );
  jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockImplementation(returns(null));
  jest
    .spyOn(db.course_attendance_receipts, 'create')
    .mockImplementation(jest.fn());
  const revoked = jest
    .spyOn(db.attendance_nfc_cards, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest.spyOn(db.attendance_nfc_cards, 'findFirst').mockImplementation(
    returns({
      card_uid: 'c',
      principal_id: 'holder',
      revoked: true,
      shared: false,
    }),
  );
  const approvers = new Named(approver);
  return {
    revoked,
    approvers,
    store: new PrismaTertiaryAttendanceNfc(db, approvers),
  };
}

const refused = { code: ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED };

describe('AC4 card revocation is authorised explicitly (FR-012)', () => {
  it('admits the assigned lecturer of the session that holds the card', async () => {
    const t = cards();
    await expect(
      t.store.revokeNfcCard(scope, 'card-1', revocation),
    ).resolves.toMatchObject({ revoked: true });
    expect(t.revoked).toHaveBeenCalledTimes(1);
  });

  it('admits a person the school named as approver', async () => {
    const t = cards();
    await expect(
      t.store.revokeNfcCard(scope, 'card-1', {
        ...revocation,
        revokedBy: 'approver-1',
        sessionId: null,
      }),
    ).resolves.toMatchObject({ revoked: true });
    // FR-026: the question carries the revoking transaction.
    expect(t.approvers.asked).toEqual([
      [
        scope.organizationId,
        'attendance_card_revocation',
        'approver-1',
        expect.anything(),
      ],
    ]);
  });

  it.each<[string, string, Partial<typeof revocation>, string]>([
    ['another lecturer', 'holder', { revokedBy: 'lecturer-2' }, 'approver-1'],
    ['a session without the card holder', 'someone', {}, 'approver-1'],
    ['another session', 'holder', { sessionId: 'session-2' }, 'approver-1'],
    [
      'the holder named as approver',
      'holder',
      { revokedBy: 'holder' },
      'holder',
    ],
  ])('refuses %s', async (_name, rostered, change, approver) => {
    const t = cards(rostered, approver);
    await expect(
      t.store.revokeNfcCard(scope, 'card-1', { ...revocation, ...change }),
    ).rejects.toMatchObject(refused);
    expect(t.revoked).not.toHaveBeenCalled();
  });

  it('refuses by default when no approver binding exists', async () => {
    const db = database();
    jest
      .mocked(db.$queryRaw)
      .mockResolvedValue([{ id: 'card-1', principal_id: 'holder' }]);
    await expect(
      new PrismaTertiaryAttendanceNfc(db).revokeNfcCard(scope, 'card-1', {
        ...revocation,
        revokedBy: 'approver-1',
        sessionId: null,
      }),
    ).rejects.toMatchObject(refused);
  });

  it.each([
    ['school', { ...scope, organizationId: 'school-2' }],
    ['tenant', { ...scope, tenantId: 'tenant-2' }],
  ])('refuses another %s as not found', async (_name, foreign) => {
    const t = cards();
    await expect(
      t.store.revokeNfcCard(foreign, 'card-1', revocation),
    ).rejects.toThrow('Not found');
    expect(t.revoked).not.toHaveBeenCalled();
  });

  it('carries the named session from the request to the store', async () => {
    const admission = new TertiaryAttendanceAdmissionService(
      new DenyAllTertiaryAttendanceFlagSource(),
    );
    jest.spyOn(admission, 'assertAdmitted').mockImplementation(() => undefined);
    const evidence = new PrismaTertiaryAttendanceEvidenceStore(database());
    jest.spyOn(evidence, 'nfcCard').mockResolvedValue(revocation.card);
    const write = jest
      .spyOn(evidence, 'revokeNfcCard')
      .mockResolvedValue(revocation.card);
    const actor = {
      actorId: 'lecturer-1',
      tenantId: scope.tenantId,
      roles: [],
      roleScope: {
        tenantWide: false,
        organizationIds: [scope.organizationId],
      },
    };
    const body = {
      intent_id: 'r1',
      organization_id: scope.organizationId,
      reason: 'lost' as const,
    };
    for (const session_id of ['session-9', undefined])
      await revokeNfcCardEvidence(
        admission,
        evidence,
        actor,
        'card-1',
        { ...body, session_id },
        'revoke-0001',
      );
    expect(write.mock.calls.map((c) => c[2].sessionId)).toEqual([
      'session-9',
      null,
    ]);
  });

  it('validates the named session', () => {
    const dto = (session_id?: string) =>
      validateSync(
        plainToInstance(TertiaryAttendanceNfcCardRevocationDto, {
          intent_id: '11111111-1111-4111-8111-111111111111',
          organization_id: '22222222-2222-4222-8222-222222222222',
          reason: 'lost',
          session_id,
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      ).map((e) => e.property);
    expect(dto()).toEqual([]);
    expect(dto('33333333-3333-4333-8333-333333333333')).toEqual([]);
    expect(dto('nope')).toEqual(['session_id']);
  });
});

// ---- AC6: remark intent and correction reason ----

const note = {
  purpose: 'welfare',
  audience: 'lecturer',
  authorId: 'actor-1',
  text: 'Corrected note',
  priorVersion: 1,
  intentId: 'remark-2',
  correctionReason: 'Wrong learner detail',
};
function remarks(receipt: object | null = null, headVersion = 1) {
  const db = database();
  // The session lock and the assigned-lecturer read both find the session.
  jest.mocked(db.$queryRaw).mockResolvedValue([{ id: session.id }]);
  jest
    .spyOn(db.course_attendance, 'findFirst')
    .mockImplementation(returns({ id: 'record-1', session_id: session.id }));
  jest
    .spyOn(db.course_session_policy_pins, 'findFirst')
    .mockImplementation(returns({ policy_id: 'p', policy_version: 1 }));
  jest.spyOn(db.tertiary_policy_versions, 'findFirst').mockImplementation(
    returns({
      id: 'p',
      version_no: 1,
      body: {
        purposes: ['welfare'],
        audiences: ['lecturer'],
        retentionDays: { welfare: 30 },
      },
    }),
  );
  jest
    .spyOn(db.attendance_remarks, 'findFirst')
    .mockImplementation(returns({ version: headVersion }));
  const created = jest
    .spyOn(db.attendance_remarks, 'create')
    .mockImplementation(returns({ id: 'remark-row', version: 2 }));
  jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockImplementation(returns(receipt));
  const receipts = jest
    .spyOn(db.course_attendance_receipts, 'create')
    .mockImplementation(jest.fn());
  return {
    created,
    receipts,
    store: new PrismaTertiaryAttendanceDecisions(db),
  };
}

// A digest key generated for this run only.
const keyBefore = process.env.ENCRYPTION_KEY;
beforeAll(() => {
  process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
});
afterAll(() => {
  if (keyBefore === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = keyBefore;
});

/** The receipt a first write of `note` leaves behind. */
async function receiptRow() {
  const t = remarks();
  await t.store.writeRemark(scope, 'record-1', note);
  return { ...t.receipts.mock.calls[0][0].data, result_version: 2 };
}

describe('AC7 a replay receipt keeps no copy of the remark (FR-007)', () => {
  it('stores a keyed digest instead of the text and reason', async () => {
    const row = await receiptRow();
    const kept = JSON.stringify(row);
    expect(kept).not.toContain(note.text);
    expect(kept).not.toContain(note.correctionReason);
    expect(row.payload_digest).toMatch(/^[0-9a-f]{64}$/);
    process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
    expect((await receiptRow()).payload_digest).not.toBe(row.payload_digest);
  });

  it('refuses the write and stores nothing without a configured key', async () => {
    const key = process.env.ENCRYPTION_KEY;
    delete process.env.ENCRYPTION_KEY;
    const t = remarks();
    await expect(
      t.store.writeRemark(scope, 'record-1', note),
    ).rejects.toMatchObject({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED });
    process.env.ENCRYPTION_KEY = key;
    expect(t.created).not.toHaveBeenCalled();
    expect(t.receipts).not.toHaveBeenCalled();
  });
});

describe('AC6 a remark is applied once and keeps intent and reason (FR-007)', () => {
  it('stores the intent id and reason with a receipt', async () => {
    const t = remarks();
    await expect(t.store.writeRemark(scope, 'record-1', note)).resolves.toEqual(
      { version: 2 },
    );
    expect(t.created).toHaveBeenCalledWith({
      data: expect.objectContaining({
        intent_id: 'remark-2',
        correction_reason: 'Wrong learner detail',
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      }),
    });
    expect(t.receipts).toHaveBeenCalledWith({
      data: expect.objectContaining({
        operation: 'remark.write',
        intent_id: 'remark-2',
      }),
    });
  });

  it('answers a replay with the original version and appends nothing', async () => {
    const t = remarks(await receiptRow(), 5);
    await expect(t.store.writeRemark(scope, 'record-1', note)).resolves.toEqual(
      { version: 2 },
    );
    expect(t.created).not.toHaveBeenCalled();
  });

  it('answers not found for a receipt that lost its version', async () => {
    const t = remarks({ ...(await receiptRow()), result_version: null });
    await expect(t.store.writeRemark(scope, 'record-1', note)).rejects.toThrow(
      'Not found',
    );
    expect(t.created).not.toHaveBeenCalled();
  });

  it('refuses a reused intent with different content', async () => {
    const t = remarks(await receiptRow());
    await expect(
      t.store.writeRemark(scope, 'record-1', { ...note, text: 'Other' }),
    ).rejects.toMatchObject({ response: { code: IDEMPOTENCY_REUSE_CODE } });
    expect(t.created).not.toHaveBeenCalled();
  });

  it.each([null, '  '])(
    'refuses a correction with reason %p',
    async (reason) => {
      const t = remarks();
      await expect(
        t.store.writeRemark(scope, 'record-1', {
          ...note,
          correctionReason: reason,
        }),
      ).rejects.toThrow('Version conflict');
      expect(t.created).not.toHaveBeenCalled();
    },
  );

  it('requires the reason at the API for a correction only', () => {
    const errors = (prior_version: number | null, correction_reason?: string) =>
      validateSync(
        plainToInstance(TertiaryAttendanceCaptureRemarkDto, {
          organization_id: '22222222-2222-4222-8222-222222222222',
          purpose: 'welfare',
          audience: 'lecturer',
          text: 'Note',
          prior_version,
          intent_id: 'remark-0001',
          correction_reason,
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      ).map((e) => e.property);
    expect(errors(null)).toEqual([]);
    expect(errors(1, 'Typing error')).toEqual([]);
    expect(errors(1)).toEqual(['correction_reason']);
    expect(errors(1, ' ')).toEqual(['correction_reason']);
  });

  it('hands the intent and reason to the store, and lets a replay through', async () => {
    const admission = new TertiaryAttendanceAdmissionService(
      new DenyAllTertiaryAttendanceFlagSource(),
    );
    jest.spyOn(admission, 'assertAdmitted').mockImplementation(() => undefined);
    const store = new PrismaTertiaryAttendanceStore(database());
    const record = jest.spyOn(store, 'captureRecord').mockResolvedValue({
      recordId: 'record-1',
      sessionId: session.id,
      learnerId: 'l1',
      state: 'present',
      version: 1,
      aggregateBaseVersion: 1,
      rosterVersion: 1,
      policyVersion: 1,
      intentId: 'i1',
      decidedBy: 'actor-1',
      supersedesVersion: null,
      correctionReason: null,
      timezone: 'UTC',
      calendarVersion: '1',
      captureTime: {
        capturedAtUtc: instant.toISOString(),
        receivedAtUtc: instant.toISOString(),
        localDate: '2027-02-01',
        localTime: '08:00:00',
        timezone: 'UTC',
        calendarVersion: '1',
        captureProvenance: { source: 'manual', authoritative: false },
        receiptProvenance: { authoritative: true },
      },
      remark: {
        purpose: 'welfare',
        audience: 'lecturer',
        text: 'Corrected note',
        version: 2,
        retentionDays: 30,
        authorId: 'actor-1',
      },
      remarkIntentIds: ['remark-2', 'remark-1'],
      actorMayCorrect: true,
      actorMayWriteRemark: true,
    });
    jest.spyOn(store, 'remarkApproval').mockResolvedValue({
      purposes: ['welfare'],
      audiences: ['lecturer'],
      retentionDays: { welfare: 30 },
    });
    const write = jest
      .spyOn(store, 'writeRemark')
      .mockResolvedValue({ version: 2 });
    const actor = {
      tenantId: scope.tenantId,
      actorId: 'actor-1',
      scope: { tenantWide: false, organizationIds: [scope.organizationId] },
      roleRows: [],
      idempotencyKey: 'key-00001',
    };
    const dto = {
      organization_id: scope.organizationId,
      purpose: 'welfare',
      audience: 'lecturer',
      text: 'Corrected note',
      prior_version: 1,
      intent_id: 'remark-2',
      correction_reason: 'Wrong learner detail',
    };
    const logger = new Logger('test');
    await expect(
      writeCaptureRemark(admission, store, logger, actor, 'record-1', dto),
    ).resolves.toMatchObject({ remark: { version: 2 } });
    expect(write).toHaveBeenCalledWith(scope, 'record-1', note);
    await expect(
      writeCaptureRemark(admission, store, logger, actor, 'record-1', {
        ...dto,
        intent_id: 'remark-3',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    });
    expect(write).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalled();
  });
});
