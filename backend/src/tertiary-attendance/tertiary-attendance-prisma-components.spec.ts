import { PrismaTertiaryAttendanceBatches } from './tertiary-attendance-prisma-batches.helper';
import { PrismaTertiaryAttendanceEvidence } from './tertiary-attendance-prisma-evidence.helper';
import { PrismaTertiaryAttendanceReads } from './tertiary-attendance-prisma-reads.helper';
import {
  batchSessions,
  storedForm,
} from './tertiary-attendance-prisma-session-rows.helper';
import * as values from './tertiary-attendance-prisma-values.helper';
import {
  database,
  batch,
  draft,
  instant,
  qr,
  qrRow,
  scope,
  session,
  version,
} from './tertiary-attendance-prisma-components.spec-helper';

const captureColumns = {
  captured_at: instant,
  capture_local_date: '2027-02-01',
  capture_local_time: '11:00:00',
  capture_timezone: 'Africa/Nairobi',
  capture_calendar_version: '1',
  capture_source: 'manual',
  received_at: instant,
};

describe('Prisma attendance components (unbound internal persistence)', () => {
  it('projects batches, missing keys, and nullable or ended assignments with exact predicates', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceBatches(db);
    const batches = jest
      .spyOn(db.course_session_batches, 'findFirst')
      .mockResolvedValue(null);
    expect(
      await store.findBatchByKey(scope, 'offering-1', 'idem-0001'),
    ).toBeNull();
    expect(await store.findBatch(scope, 'batch-1')).toBeNull();
    batches.mockResolvedValue(batch);
    jest.spyOn(db.course_sessions, 'findMany').mockResolvedValue([session]);
    expect(
      await store.findBatchByKey(scope, 'offering-1', 'idem-0001'),
    ).toMatchObject({ batchId: batch.id });
    expect(await store.findBatch(scope, batch.id)).toMatchObject({
      status: 'draft',
      sessions: draft.sessions,
    });
    batches.mockResolvedValue({ ...batch, publication_version: 1 });
    expect(await store.findBatch(scope, batch.id)).toMatchObject({
      status: 'published',
    });
    expect(batches).toHaveBeenLastCalledWith({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: batch.id,
      },
    });
    const assignments = jest
      .spyOn(db.tertiary_lecturer_assignments, 'findFirst')
      .mockResolvedValue(null);
    expect(await store.staffAssignment(scope, 'assignment-1')).toBeNull();
    const assignment = {
      id: 'assignment-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      staff_id: version.staffId,
      offering_id: version.offeringId,
      credit_hundredths: 100,
      contact_hundredths: 100,
      rule_version: 1,
      override_rule_version: null,
      publication_id: null,
      intent_id: null,
      actor_id: 'actor-1',
      started_at: instant,
      ended_at: null,
      created_at: instant,
    };
    assignments.mockResolvedValue(assignment);
    expect(await store.staffAssignment(scope, assignment.id)).toMatchObject({
      active: true,
      effectiveToIso: null,
    });
    assignments.mockResolvedValue({ ...assignment, ended_at: instant });
    expect(await store.staffAssignment(scope, assignment.id)).toMatchObject({
      active: false,
      effectiveToIso: instant.toISOString(),
    });
  });

  it('creates one draft and lifecycle root atomically with attributable audit; replays only the exact actor-bound request', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceBatches(db);
    const lookup = jest
      .spyOn(db.course_session_batches, 'findFirst')
      .mockResolvedValue(null);
    jest
      .spyOn(db.tertiary_academic_period_versions, 'findFirst')
      .mockImplementation(
        jest.fn().mockResolvedValue({ id: version.periodId }),
      );
    jest
      .spyOn(db.tertiary_lecturer_assignments, 'findFirst')
      .mockImplementation(jest.fn().mockResolvedValue({ id: 'assignment-1' }));
    const create = jest
      .spyOn(db.course_session_batches, 'create')
      .mockResolvedValue(batch);
    const sessions = jest
      .spyOn(db.course_sessions, 'create')
      .mockResolvedValue(session);
    const versions = jest
      .spyOn(db.course_session_versions, 'create')
      .mockImplementation(jest.fn());
    jest.spyOn(db.course_sessions, 'findMany').mockResolvedValue([session]);
    expect(
      await store.createDraftBatch(scope, version.offeringId, draft),
    ).toMatchObject({ batchId: batch.id });
    expect(create).toHaveBeenCalledTimes(1);
    expect(sessions).toHaveBeenCalledTimes(1);
    expect(versions).toHaveBeenCalledWith({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        session_id: session.id,
        version: 1,
        state: 'draft',
        changed_by: draft.createdBy,
      },
    });
    expect(db.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: draft.createdBy,
        tenant_id: scope.tenantId,
        school_id: scope.organizationId,
        changes: { batch_id: batch.id },
      }),
    });
    lookup.mockResolvedValue(batch);
    expect(
      await store.createDraftBatch(scope, version.offeringId, draft),
    ).toMatchObject({ batchId: batch.id });
    expect(create).toHaveBeenCalledTimes(1);
    for (const changed of [
      { ...draft, createdBy: 'actor-2' },
      { ...draft, intentId: 'draft-2' },
      { ...draft, periodId: 'period-2' },
      { ...draft, timetableVersion: 2 },
      { ...draft, payloadDigest: 'changed' },
      { ...draft, sessions: [{ ...draft.sessions[0], sessionKind: 'other' }] },
    ]) {
      await expect(
        store.createDraftBatch(scope, version.offeringId, changed),
      ).rejects.toThrow('Version conflict');
    }
  });

  it('refuses absent scoped roots, invalid identity and invalid session lineage before success', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceBatches(db);
    await expect(store.createDraftBatch(scope, 'other', draft)).rejects.toThrow(
      'Version conflict',
    );
    await expect(
      store.createDraftBatch(scope, version.offeringId, {
        ...draft,
        sessions: [],
      }),
    ).rejects.toThrow('Version conflict');
    jest.spyOn(db, '$queryRaw').mockResolvedValue([]);
    await expect(
      store.createDraftBatch(scope, version.offeringId, draft),
    ).rejects.toThrow('Not found');
    jest.spyOn(db, '$queryRaw').mockResolvedValue([{ id: version.offeringId }]);
    jest.spyOn(db.course_session_batches, 'findFirst').mockResolvedValue(null);
    const period = jest
      .spyOn(db.tertiary_academic_period_versions, 'findFirst')
      .mockResolvedValue(null);
    await expect(
      store.createDraftBatch(scope, version.offeringId, draft),
    ).rejects.toThrow('Not found');
    period.mockImplementation(
      jest.fn().mockResolvedValue({ id: version.periodId }),
    );
    jest.spyOn(db.course_session_batches, 'create').mockResolvedValue(batch);
    const assignment = jest
      .spyOn(db.tertiary_lecturer_assignments, 'findFirst')
      .mockResolvedValue(null);
    await expect(
      store.createDraftBatch(scope, version.offeringId, draft),
    ).rejects.toThrow('Not found');
    assignment.mockImplementation(
      jest.fn().mockResolvedValue({ id: 'assignment-1' }),
    );
    for (const changed of [
      { ...version, offeringId: 'other' },
      { ...version, periodId: 'other' },
      { ...version, timetableVersion: 2 },
    ]) {
      await expect(
        store.createDraftBatch(scope, version.offeringId, {
          ...draft,
          sessions: [{ ...draft.sessions[0], version: changed }],
        }),
      ).rejects.toThrow('Version conflict');
    }
  });

  it('round-trips the immutable challenge, exactly replays it and refuses changed identity or scope', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceEvidence(db);
    const lookup = jest
      .spyOn(db.attendance_qr_challenges, 'findFirst')
      .mockResolvedValue(null);
    const create = jest
      .spyOn(db.attendance_qr_challenges, 'create')
      .mockResolvedValue(qrRow);
    expect(await store.qrChallenge(scope, qr.challengeId)).toBeNull();
    expect(await store.issueQrChallenge(scope, session.id, qr)).toEqual(qr);
    expect(db.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: qr.issuerId,
        changes: { challenge_id: qr.challengeId, session_id: session.id },
      }),
    });
    lookup.mockResolvedValue(qrRow);
    expect(await store.qrChallenge(scope, qr.challengeId)).toEqual(qr);
    expect(await store.issueQrChallenge(scope, session.id, qr)).toEqual(qr);
    expect(create).toHaveBeenCalledTimes(1);
    await expect(
      store.issueQrChallenge(scope, session.id, {
        ...qr,
        expiresAtIso: version.endsAtIso,
      }),
    ).resolves.toEqual(qr);
    await expect(
      store.issueQrChallenge(scope, session.id, { ...qr, issuerId: 'actor-2' }),
    ).rejects.toThrow('Version conflict');
    for (const changed of [
      { ...qr, tenantId: 'other' },
      { ...qr, schoolId: 'other' },
      { ...qr, sessionId: 'other' },
      { ...qr, issuerAuthorised: false },
      { ...qr, expiresAtIso: 'invalid' },
      { ...qr, offeringId: 'other' },
    ]) {
      await expect(
        store.issueQrChallenge(scope, session.id, changed),
      ).rejects.toThrow('Version conflict');
    }
    jest.spyOn(db, '$queryRaw').mockResolvedValue([]);
    await expect(store.issueQrChallenge(scope, session.id, qr)).rejects.toThrow(
      'Not found',
    );
    lookup.mockResolvedValue({ ...qrRow, issuer_authorised: false });
    await expect(
      store.qrChallenge(scope, qr.challengeId),
    ).resolves.toMatchObject({ issuerAuthorised: false });
  });

  it('returns exact reader and card custody state or an opaque missing value', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceEvidence(db);
    const readers = jest
      .spyOn(db.attendance_nfc_readers, 'findFirst')
      .mockResolvedValue(null);
    const cards = jest
      .spyOn(db.attendance_nfc_cards, 'findFirst')
      .mockResolvedValue(null);
    expect(await store.nfcReader(scope, 'reader-1')).toBeNull();
    expect(await store.nfcCard(scope, 'card-1')).toBeNull();
    readers.mockResolvedValue({
      id: 'reader-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      registered: true,
      attested: false,
      revoked: true,
      last_sequence: 7,
      created_at: instant,
    });
    expect(await store.nfcReader(scope, 'reader-1')).toEqual({
      readerId: 'reader-1',
      tenantId: scope.tenantId,
      schoolId: scope.organizationId,
      registered: true,
      attested: false,
      revoked: true,
      lastSequence: 7,
    });
    cards.mockResolvedValue({
      id: 'card-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      card_uid: 'uid-1',
      principal_id: 'learner-1',
      revoked: true,
      shared: true,
      created_at: instant,
    });
    expect(await store.nfcCard(scope, 'card-1')).toEqual({
      cardUid: 'uid-1',
      principalId: 'learner-1',
      revoked: true,
      shared: true,
    });
    expect(cards).toHaveBeenCalledWith({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: 'card-1',
      },
    });
  });

  it('projects publication replay and lineage without changing prior delivery facts', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceReads(db);
    const receipt = jest
      .spyOn(db.course_attendance_receipts, 'findFirst')
      .mockResolvedValue(null);
    const batches = jest
      .spyOn(db.course_session_batches, 'findFirst')
      .mockResolvedValue(null);
    expect(
      await store.findPublicationByKey(scope, batch.id, 'idem-0002'),
    ).toBeNull();
    receipt.mockResolvedValue({
      id: 'receipt-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      operation: 'batch.publish',
      resource_id: batch.id,
      actor_id: 'actor-1',
      intent_id: 'publish-1',
      idempotency_key: 'idem-0002',
      payload_digest: 'published',
      result_id: null,
      result_version: 1,
      result_received_at: null,
      created_at: instant,
    });
    expect(
      await store.findPublicationByKey(scope, batch.id, 'idem-0002'),
    ).toBeNull();
    batches.mockResolvedValue(batch);
    expect(
      await store.findPublicationByKey(scope, batch.id, 'idem-0002'),
    ).toMatchObject({
      batchId: batch.id,
      idempotencyKey: 'idem-0002',
      payloadDigest: 'published',
    });
    const published = jest
      .spyOn(db.course_session_batches, 'findMany')
      .mockResolvedValue([]);
    expect(
      await store.publicationVersions(
        scope,
        version.offeringId,
        version.periodId,
      ),
    ).toEqual([]);
    // The lineage is the published batches in version order; the last is live.
    published.mockResolvedValue([
      { ...batch, id: 'batch-0', publication_version: 1 },
      { ...batch, publication_version: 2 },
    ]);
    expect(
      await store.publicationVersions(
        scope,
        version.offeringId,
        version.periodId,
      ),
    ).toEqual([
      {
        batchId: 'batch-0',
        version: 1,
        status: 'superseded',
        deliveryByRecipient: {},
      },
      {
        batchId: batch.id,
        version: 2,
        status: 'published',
        deliveryByRecipient: {},
      },
    ]);
    expect(published).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          offering_id: version.offeringId,
          period_id: version.periodId,
        }),
        take: 1001,
      }),
    );
    published.mockResolvedValue(
      Array.from({ length: 1001 }, () => ({
        ...batch,
        publication_version: 1,
      })),
    );
    await expect(
      store.publicationVersions(scope, version.offeringId, version.periodId),
    ).rejects.toMatchObject({ code: 'VALIDATION.COLLECTION.TOO_LARGE' });
  });

  it('reads the root and append-only corrected decisions in one repeatable snapshot', async () => {
    const db = database();
    const store = new PrismaTertiaryAttendanceReads(db);
    const sessions = jest
      .spyOn(db.course_sessions, 'findFirst')
      .mockResolvedValue(null);
    expect(await store.recordAggregate(scope, session.id)).toBeNull();
    sessions.mockResolvedValue(session);
    const records = jest
      .spyOn(db.course_attendance, 'findMany')
      .mockResolvedValue([]);
    jest
      .spyOn(db.course_attendance_corrections, 'findMany')
      .mockResolvedValue([]);
    expect(await store.recordAggregate(scope, session.id)).toEqual({
      sessionId: session.id,
      rosterVersion: 1,
      policyVersion: 2,
      baseVersion: 3,
      decisions: {},
      committedIntentIds: [],
    });
    const record = {
      id: 'record-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      session_id: session.id,
      learner_id: 'learner-1',
      state: 'absent',
      roster_version: 1,
      policy_version: 2,
      base_version: 1,
      intent_id: 'record-1',
      decided_by: 'actor-1',
      ...captureColumns,
      created_at: instant,
    };
    records.mockResolvedValue([record]);
    jest.spyOn(db.course_attendance_corrections, 'findMany').mockResolvedValue([
      {
        id: 'correction-1',
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        record_id: record.id,
        version: 2,
        prior_version: 1,
        state: 'present',
        reason: 'Verified',
        intent_id: 'correct-1',
        corrected_by: 'actor-2',
        ...captureColumns,
        created_at: instant,
      },
    ]);
    expect(await store.recordAggregate(scope, session.id)).toMatchObject({
      decisions: { 'learner-1': 'present' },
      committedIntentIds: ['record-1', 'correct-1'],
    });
    expect(db.$transaction).toHaveBeenLastCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    records.mockResolvedValue([{ ...record, state: 'unknown' }]);
    await expect(store.recordAggregate(scope, session.id)).rejects.toThrow(
      'Version conflict',
    );
  });

  it('reads drafted sessions from their columns and preserves canonical request equality', async () => {
    const db = database();
    const read = jest
      .spyOn(db.course_sessions, 'findMany')
      .mockResolvedValue([{ ...session, room_id: 'room-1' }]);
    await expect(batchSessions(db, scope, batch.id)).resolves.toEqual([
      { ...draft.sessions[0], version: { ...version, roomId: 'room-1' } },
    ]);
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          batch_id: batch.id,
        },
        orderBy: { batch_position: 'asc' },
      }),
    );
    // A submitted offset and upper-case id compare equal to the stored form.
    expect(
      storedForm({
        ...draft.sessions[0],
        version: {
          ...version,
          startsAtIso: '2027-02-01T11:00:00+03:00',
          staffId: 'STAFF-1',
        },
      }),
    ).toEqual(draft.sessions[0]);
    read.mockResolvedValue([{ ...session, staff_assignment_id: null }]);
    await expect(batchSessions(db, scope, batch.id)).rejects.toThrow(
      'Version conflict',
    );
    expect(values.same({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(values.same({ a: 1 }, { a: 2 })).toBe(false);
  });
});

// A read that must be complete to be correct refuses over its ceiling; it never truncates.
const over = (row: object, ceiling: number) =>
  Array.from({ length: ceiling + 1 }, () => row);
describe('record aggregate ceiling', () => {
  it.each(['course_attendance', 'course_attendance_corrections'] as const)(
    'refuses an aggregate with %s over the ceiling',
    async (table) => {
      const db = database();
      jest.spyOn(db.course_sessions, 'findFirst').mockResolvedValue(session);
      jest.spyOn(db.course_attendance, 'findMany').mockResolvedValue([]);
      jest
        .spyOn(db.course_attendance_corrections, 'findMany')
        .mockResolvedValue([]);
      const read = jest
        .spyOn(db[table], 'findMany')
        .mockImplementation(
          jest.fn().mockResolvedValue(over({ state: 'present' }, 10_000)),
        );
      await expect(
        new PrismaTertiaryAttendanceReads(db).recordAggregate(
          scope,
          session.id,
        ),
      ).rejects.toMatchObject({ code: 'VALIDATION.COLLECTION.TOO_LARGE' });
      expect(read).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10_001 }),
      );
    },
  );
});
