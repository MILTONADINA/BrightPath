import { captureMethodGate } from './tertiary-attendance-method-gate.helper';
import { buildCaptureTime } from './tertiary-attendance-capture-time.helper';
import {
  decisionFor,
  evaluateRecord,
  signalMayBecomeDecision,
} from './tertiary-attendance-signal-decision.helper';

describe('US-85.5 check-in signal for an unmarked learner stays evidence', () => {
  const agg = {
    sessionId: 's',
    rosterVersion: 1,
    policyVersion: 1,
    baseVersion: 1,
    decisions: {},
    committedIntentIds: [],
  };

  it('keeps the learner unmarked after a signal', () => {
    expect(
      signalMayBecomeDecision({
        method: 'manual',
        learnerId: 'l1',
        sessionId: 's',
      }),
    ).toBe(false);
    expect(decisionFor(agg, 'l1')).toBe('unmarked');
  });

  it('rejects client capture time used as receipt time without changing the aggregate', () => {
    const v = evaluateRecord(agg, ['l1'], {
      sessionId: 's',
      intentId: 'i',
      rosterVersion: 1,
      policyVersion: 1,
      baseVersion: 1,
      learnerId: 'l1',
      state: 'present',
      clientCapturedAtIso: '2026-11-10T08:00:00Z',
      receivedAtIso: '2026-11-10T08:00:00Z',
    });
    expect(v.accepted).toBe(false);
    expect(v.next).toBe(agg);
  });

  it('retains separate capture and receipt provenance', () => {
    const t = buildCaptureTime({
      capturedAtIso: '2026-11-10T07:59:00Z',
      receivedAtIso: '2026-11-10T08:00:00Z',
      timezone: 'Africa/Nairobi',
      calendarVersion: 'cal-1',
      source: 'manual',
    });
    expect(t?.captureProvenance.authoritative).toBe(false);
    expect(t?.receiptProvenance.authoritative).toBe(true);
  });

  it('manual capture works while QR, NFC and biometric stay unapproved', () => {
    const flags = { courseAttendance: true };
    expect(captureMethodGate('manual', {}, flags).allowed).toBe(true);
    for (const m of ['qr', 'nfc', 'biometric'])
      expect(captureMethodGate(m, {}, flags).allowed).toBe(false);
  });
});
