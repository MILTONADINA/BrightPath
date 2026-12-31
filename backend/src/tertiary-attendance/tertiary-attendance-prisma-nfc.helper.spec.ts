import { PrismaTertiaryAttendanceNfc } from './tertiary-attendance-prisma-nfc.helper';
import { PrismaTertiaryAttendanceSignals } from './tertiary-attendance-prisma-signals.helper';
import {
  database,
  scope,
  session,
} from './tertiary-attendance-prisma-components.spec-helper';

const batch = {
  readerId: 'reader-1',
  tenantId: scope.tenantId,
  schoolId: scope.organizationId,
  sessionId: session.id,
  tamperEvident: false,
  signals: [
    {
      sequence: 1,
      cardUid: 'c',
      claimedPrincipalId: 'pa',
      sessionId: session.id,
      challengeId: 't1',
    },
  ],
};
const provenance = {
  intentId: 'n1',
  idempotencyKey: 'key-00001',
  submittedBy: 'actor-1',
};
const card = {
  card_uid: 'c',
  principal_id: 'pa',
  revoked: true,
  shared: false,
};
const returns = (value: unknown) => jest.fn().mockResolvedValue(value);

function setup(receipt: object | null = null) {
  const db = database();
  jest
    .mocked(db.$queryRaw)
    .mockImplementation(
      jest
        .fn()
        .mockImplementation((query: { sql: string }) =>
          Promise.resolve(
            query.sql.includes('course_session_roster_entries')
              ? [{ profile_id: 'pa' }]
              : [{ id: 'row', offering_id: 'offering-1', principal_id: 'pa' }],
          ),
        ),
    );
  jest
    .spyOn(db.course_attendance_receipts, 'findFirst')
    .mockImplementation(returns(receipt));
  jest
    .spyOn(db.course_attendance_receipts, 'create')
    .mockImplementation(jest.fn());
  const reader = jest
    .spyOn(db.attendance_nfc_readers, 'findFirst')
    .mockImplementation(
      returns({
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        registered: true,
        attested: true,
        revoked: false,
        last_sequence: 0,
      }),
    );
  const advanced = jest
    .spyOn(db.attendance_nfc_readers, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest
    .spyOn(db.course_sessions, 'findFirst')
    .mockImplementation(returns(session));
  jest
    .spyOn(db.attendance_nfc_cards, 'findMany')
    .mockImplementation(returns([{ ...card, revoked: false }]));
  jest
    .spyOn(db.attendance_nfc_cards, 'findFirst')
    .mockImplementation(returns(card));
  const revoked = jest
    .spyOn(db.attendance_nfc_cards, 'updateMany')
    .mockResolvedValue({ count: 1 });
  jest
    .spyOn(db.attendance_nfc_batches, 'findMany')
    .mockImplementation(returns([]));
  const stored = jest
    .spyOn(db.attendance_nfc_batches, 'create')
    .mockImplementation(returns({ id: 'batch-1' }));
  const taps = jest
    .spyOn(db.attendance_nfc_batch_taps, 'createMany')
    .mockResolvedValue({ count: 1 });
  return {
    db,
    taps,
    reader,
    advanced,
    revoked,
    stored,
    store: new PrismaTertiaryAttendanceNfc(db),
  };
}

describe('reader batches (FR-012)', () => {
  it('retains a recomputed verdict under the reader lock', async () => {
    const t = setup();
    await expect(
      t.store.appendNfcReconciliation(scope, 'reader-1', {
        ...provenance,
        batch,
        verdict: { code: null, signals: [] },
      }),
    ).resolves.toEqual({ batchId: 'batch-1' });
    expect(t.stored).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        submitted_by: 'actor-1',
        tamper_evident: batch.tamperEvident,
        verdict_code: null,
      }),
    });
    expect(t.taps).toHaveBeenCalledWith({
      data: batch.signals.map((signal, position) =>
        expect.objectContaining({
          batch_id: 'batch-1',
          tap_position: position,
          sequence: signal.sequence,
          challenge_id: signal.challengeId,
          outcome: 'review',
        }),
      ),
    });
    expect(t.advanced).toHaveBeenCalledWith(
      expect.objectContaining({ data: { last_sequence: 1 } }),
    );
  });

  it('loads only the cards the batch tapped', async () => {
    const t = setup();
    await t.store.appendNfcReconciliation(scope, 'reader-1', {
      ...provenance,
      batch,
      verdict: { code: null, signals: [] },
    });
    expect(t.db.attendance_nfc_cards.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          card_uid: { in: batch.signals.map((s) => s.cardUid) },
        }),
      }),
    );
  });

  it('refuses a batch outside the scope, reader or identity', async () => {
    const t = setup();
    await expect(
      t.store.appendNfcBatch(scope, 'other', batch, provenance),
    ).rejects.toThrow('Not found');
    jest.mocked(t.db.$queryRaw).mockResolvedValueOnce([]);
    await expect(
      t.store.appendNfcBatch(scope, 'reader-1', batch, provenance),
    ).rejects.toThrow('Not found');
    t.reader.mockImplementation(returns(null));
    await expect(
      t.store.appendNfcBatch(scope, 'reader-1', batch, provenance),
    ).rejects.toThrow('Not found');
    const gone = setup();
    jest
      .mocked(gone.db.course_sessions.findFirst)
      .mockImplementation(returns(null));
    await expect(
      gone.store.appendNfcBatch(scope, 'reader-1', batch, provenance),
    ).rejects.toThrow('Not found');
    await expect(
      setup({ resource_id: 'x' }).store.appendNfcBatch(
        scope,
        'reader-1',
        batch,
        provenance,
      ),
    ).rejects.toThrow('Version conflict');
    expect(t.stored).not.toHaveBeenCalled();
  });

  it('replays the stored batch identity', async () => {
    const { canonicalJson } =
      await import('../attendance/attendance-intent.helper');
    const t = setup({
      resource_id: 'reader-1',
      actor_id: 'actor-1',
      intent_id: provenance.intentId,
      idempotency_key: provenance.idempotencyKey,
      payload_digest: canonicalJson(batch),
      result_id: 'batch-0',
    });
    await expect(
      t.store.appendNfcBatch(scope, 'reader-1', batch, provenance),
    ).resolves.toEqual({ batchId: 'batch-0' });
    expect(t.stored).not.toHaveBeenCalled();
  });
});

describe('card revocation (FR-012)', () => {
  const revocation = {
    intentId: 'r1',
    idempotencyKey: 'key-00002',
    reason: 'shared' as const,
    revokedBy: 'actor-1',
    sessionId: session.id,
    card: { cardUid: 'c', principalId: 'pa', revoked: true, shared: true },
  };

  it('revokes immediately with an attributable receipt', async () => {
    const t = setup();
    await expect(
      t.store.revokeNfcCard(scope, 'card-1', revocation),
    ).resolves.toMatchObject({ revoked: true });
    expect(t.revoked).toHaveBeenCalledWith(
      expect.objectContaining({ data: { revoked: true, shared: true } }),
    );
    const lost = setup();
    await lost.store.revokeNfcCard(scope, 'card-1', {
      ...revocation,
      reason: 'lost',
    });
    expect(lost.revoked).toHaveBeenCalledWith(
      expect.objectContaining({ data: { revoked: true } }),
    );
  });

  it('refuses hidden cards, reused identities and a vanished row', async () => {
    const hidden = setup();
    jest.mocked(hidden.db.$queryRaw).mockResolvedValueOnce([]);
    await expect(
      hidden.store.revokeNfcCard(scope, 'card-1', revocation),
    ).rejects.toThrow('Not found');
    await expect(
      setup({ resource_id: 'x' }).store.revokeNfcCard(
        scope,
        'card-1',
        revocation,
      ),
    ).rejects.toThrow('Version conflict');
    const gone = setup();
    jest
      .mocked(gone.db.attendance_nfc_cards.findFirst)
      .mockImplementation(returns(null));
    await expect(
      gone.store.revokeNfcCard(scope, 'card-1', revocation),
    ).rejects.toThrow('Not found');
  });
});

describe('QR issue context and one-use responses (FR-011)', () => {
  const write = {
    intentId: 'q1',
    idempotencyKey: 'key-00003',
    learnerId: 'pa',
    challengeId: 'ch',
    responseNonce: 'n',
    outcome: 'accepted_as_evidence' as const,
    reason: null,
    riskFlags: [],
    correctionPreserved: false,
    claimedCapturedAtIso: '2027-02-01T08:00:00.000Z',
  };
  const signals = (
    receipt: object | null = null,
    used: object | null = null,
  ) => {
    const db = database();
    jest.mocked(db.$queryRaw).mockResolvedValue([{ id: session.id }]);
    jest
      .spyOn(db.course_attendance_receipts, 'findFirst')
      .mockImplementation(returns(receipt));
    jest
      .spyOn(db.course_attendance_receipts, 'create')
      .mockImplementation(jest.fn());
    jest
      .spyOn(db.attendance_capture_signals, 'findFirst')
      .mockImplementation(returns(used));
    jest.spyOn(db.students, 'findFirst').mockImplementation(returns(null));
    const create = jest
      .spyOn(db.attendance_capture_signals, 'create')
      .mockImplementation(returns({ id: 's1' }));
    return { db, create, store: new PrismaTertiaryAttendanceSignals(db) };
  };

  it('retains one accepted response, and a refused one with its reason', async () => {
    const t = signals();
    await expect(
      t.store.appendQrResponse(scope, session.id, write),
    ).resolves.toMatchObject({ signalId: 's1' });
    await t.store.appendQrResponse(scope, session.id, {
      ...write,
      outcome: 'rejected',
      reason: 'expired',
    });
    expect(t.create).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        learner_id: 'pa',
        submitted_by: 'pa',
        refusal_reason: 'expired',
      }),
    });
  });

  it('refuses a spent code and a reused identity', async () => {
    await expect(
      signals(null, {}).store.appendQrResponse(scope, session.id, write),
    ).rejects.toThrow('Version conflict');
    await expect(
      signals({ resource_id: 'x' }).store.appendQrResponse(
        scope,
        session.id,
        write,
      ),
    ).rejects.toThrow('Version conflict');
  });

  it('replays the first receipt of a response', async () => {
    const { canonicalJson } =
      await import('../attendance/attendance-intent.helper');
    const t = signals({
      resource_id: session.id,
      actor_id: 'pa',
      intent_id: write.intentId,
      idempotency_key: write.idempotencyKey,
      payload_digest: canonicalJson({ challengeId: 'ch', responseNonce: 'n' }),
      result_id: 's0',
      result_received_at: new Date('2027-02-01T08:00:00.000Z'),
    });
    await expect(
      t.store.appendQrResponse(scope, session.id, write),
    ).resolves.toEqual({
      signalId: 's0',
      receivedAtIso: '2027-02-01T08:00:00.000Z',
    });
    expect(t.create).not.toHaveBeenCalled();
  });

  it('takes the lifetime only from the pinned policy', async () => {
    const t = signals();
    jest
      .spyOn(t.db.course_sessions, 'findFirst')
      .mockImplementation(returns(session));
    jest
      .spyOn(t.db.course_session_versions, 'findFirst')
      .mockImplementation(returns({ state: 'published' }));
    jest
      .spyOn(t.db.course_session_policy_pins, 'findFirst')
      .mockImplementation(returns(null));
    await expect(
      t.store.qrIssueContext(scope, session.id, 'actor-1'),
    ).resolves.toMatchObject({
      issuerAssigned: true,
      challengeTtlSeconds: null,
    });
    jest
      .mocked(t.db.course_session_policy_pins.findFirst)
      .mockImplementation(returns({ policy_id: 'p', policy_version: 1 }));
    jest
      .spyOn(t.db.tertiary_policy_versions, 'findFirst')
      .mockImplementation(
        returns({ id: 'p', version_no: 1, body: { challengeTtlSeconds: 30 } }),
      );
    await expect(
      t.store.qrIssueContext(scope, session.id, 'actor-1'),
    ).resolves.toMatchObject({ challengeTtlSeconds: 30 });
    jest
      .mocked(t.db.course_sessions.findFirst)
      .mockImplementation(returns(null));
    await expect(
      t.store.qrIssueContext(scope, session.id, 'actor-1'),
    ).resolves.toBeNull();
  });
});
