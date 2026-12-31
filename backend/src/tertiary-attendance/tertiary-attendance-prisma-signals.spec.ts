import { PrismaTertiaryAttendanceSignals } from './tertiary-attendance-prisma-signals.helper';
import {
  database,
  scope,
  session,
} from './tertiary-attendance-prisma-components.spec-helper';

const signal = {
  intentId: 'signal-1',
  idempotencyKey: 'idem-0001',
  submittedBy: 'actor-1',
  method: 'manual' as const,
  learnerId: 'learner-1',
  outcome: 'accepted_as_evidence' as const,
  riskFlags: [],
  claimedCapturedAtIso: '2027-02-01T08:00:00.000Z',
  sourceId: null,
};

describe('attendance signal persistence (FR-006, FR-007)', () => {
  function setup() {
    const db = database();
    jest.spyOn(db.course_sessions, 'findFirst').mockResolvedValue(session);
    jest
      .spyOn(db.course_attendance_receipts, 'findFirst')
      .mockResolvedValue(null);
    jest.spyOn(db.attendance_capture_signals, 'create').mockResolvedValue({
      id: 'signal-row-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      session_id: session.id,
      intent_id: signal.intentId,
      method: signal.method,
      learner_id: signal.learnerId,
      outcome: signal.outcome,
      submitted_by: signal.submittedBy,
      risk_flags: [],
      source_id: null,
      challenge_id: null,
      response_nonce: null,
      correction_preserved: null,
      claimed_captured_at: null,
      refusal_reason: null,
      captured_at: new Date('2027-02-01T08:00:00Z'),
      capture_local_date: '2027-02-01',
      capture_local_time: '11:00:00',
      capture_timezone: session.timezone,
      capture_calendar_version: session.calendar_version,
      received_at: new Date('2027-02-01T08:00:01Z'),
      created_at: new Date('2027-02-01T08:00:01Z'),
    });
    jest
      .spyOn(db.course_attendance_receipts, 'create')
      .mockImplementation(jest.fn());
    return { db, store: new PrismaTertiaryAttendanceSignals(db) };
  }

  it('appendSignal retains attributable evidence and atomic audit without writing a decision', async () => {
    const { db, store } = setup();
    await expect(
      store.appendSignal(scope, session.id, signal),
    ).resolves.toEqual({ signalId: 'signal-row-1' });
    expect(db.attendance_capture_signals.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        session_id: session.id,
        submitted_by: 'actor-1',
        method: 'manual',
        capture_timezone: session.timezone,
        capture_calendar_version: session.calendar_version,
        received_at: expect.any(Date),
      }),
    });
    expect(db.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: 'actor-1',
        changes: { signal_id: 'signal-row-1' },
      }),
    });
    expect(db.course_attendance_receipts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actor_id: 'actor-1',
        result_id: 'signal-row-1',
      }),
    });
  });

  it.each([
    { ...scope, tenantId: 'foreign' },
    { ...scope, organizationId: 'foreign' },
  ])(
    'appendSignal refuses hidden scope without writes: %p',
    async (foreign) => {
      const { db, store } = setup();
      jest.mocked(db.$queryRaw).mockResolvedValue([]);
      await expect(
        store.appendSignal(foreign, session.id, signal),
      ).rejects.toThrow('Not found');
      expect(db.attendance_capture_signals.create).not.toHaveBeenCalled();
      expect(db.audit_logs.create).not.toHaveBeenCalled();
      const query = jest.mocked(db.$queryRaw).mock.calls[0][0];
      expect(query).toEqual(
        expect.objectContaining({
          values: expect.arrayContaining([
            foreign.tenantId,
            foreign.organizationId,
            session.id,
            signal.submittedBy,
          ]),
        }),
      );
    },
  );

  it('refuses a session that vanished and an unreadable capture time', async () => {
    const gone = setup();
    jest
      .mocked(gone.db.course_sessions.findFirst)
      .mockImplementation(jest.fn().mockResolvedValue(null));
    await expect(
      gone.store.appendSignal(scope, session.id, signal),
    ).rejects.toThrow('Not found');
    const bad = setup();
    await expect(
      bad.store.appendSignal(scope, session.id, {
        ...signal,
        claimedCapturedAtIso: 'not-a-time',
      }),
    ).rejects.toThrow('Version conflict');
    expect(bad.db.attendance_capture_signals.create).not.toHaveBeenCalled();
  });

  it('replays only identical actor-bound operation identity before rechecking clocks', async () => {
    const { db, store } = setup();
    jest.mocked(db.course_attendance_receipts.findFirst).mockResolvedValue({
      id: 'receipt-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      operation: 'signal.append',
      resource_id: session.id,
      actor_id: signal.submittedBy,
      intent_id: signal.intentId,
      idempotency_key: signal.idempotencyKey,
      payload_digest: JSON.stringify(signal),
      result_id: 'signal-row-1',
      result_version: null,
      result_received_at: null,
      created_at: new Date(),
    });
    // Use the production canonical representation, not property insertion order.
    const { canonicalJson } =
      await import('../attendance/attendance-intent.helper');
    jest.mocked(db.course_attendance_receipts.findFirst).mockResolvedValueOnce({
      id: 'receipt-1',
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      operation: 'signal.append',
      resource_id: session.id,
      actor_id: signal.submittedBy,
      intent_id: signal.intentId,
      idempotency_key: signal.idempotencyKey,
      payload_digest: canonicalJson(signal),
      result_id: 'signal-row-1',
      result_version: null,
      result_received_at: null,
      created_at: new Date(),
    });
    await expect(
      store.appendSignal(scope, session.id, signal),
    ).resolves.toEqual({ signalId: 'signal-row-1' });
    expect(db.attendance_capture_signals.create).not.toHaveBeenCalled();
    await expect(
      store.appendSignal(scope, session.id, {
        ...signal,
        submittedBy: 'actor-2',
      }),
    ).rejects.toThrow('Version conflict');
  });
});
