import {
  buildCaptureTime,
  evaluateRemark,
} from './tertiary-attendance-capture-time.helper';

const base = {
  capturedAtIso: '2026-03-10T23:30:00Z',
  receivedAtIso: '2026-03-11T05:00:00Z',
  timezone: 'Africa/Nairobi',
  calendarVersion: 'cal-2026.1',
  source: 'manual' as const,
};

describe('FR-007 capture time and remarks', () => {
  it('keeps the canonical instant, school-local value, timezone and calendar version', () => {
    const r = buildCaptureTime(base);
    expect(r).toMatchObject({
      capturedAtUtc: '2026-03-10T23:30:00.000Z',
      localDate: '2026-03-11',
      localTime: '02:30:00',
      timezone: 'Africa/Nairobi',
      calendarVersion: 'cal-2026.1',
    });
  });

  it('separates capture provenance from authoritative receipt provenance', () => {
    const r = buildCaptureTime({ ...base, source: 'nfc' });
    expect(r?.captureProvenance).toEqual({
      source: 'nfc',
      authoritative: false,
    });
    expect(r?.receiptProvenance).toEqual({ authoritative: true });
    expect(r?.receivedAtUtc).toBe('2026-03-11T05:00:00.000Z');
  });

  it('supports manual capture with no other method approved and rejects bad inputs', () => {
    expect(buildCaptureTime(base)).not.toBeNull();
    expect(buildCaptureTime({ ...base, timezone: 'Mars/Base' })).toBeNull();
    expect(buildCaptureTime({ ...base, capturedAtIso: 'nope' })).toBeNull();
    expect(buildCaptureTime({ ...base, calendarVersion: ' ' })).toBeNull();
  });

  const approval = {
    purposes: ['welfare'],
    audiences: ['lecturer'],
    retentionDays: { welfare: 30 },
  };
  const remark = {
    purpose: 'welfare',
    audience: 'lecturer',
    authorId: 'u1',
    text: 'note',
    priorVersion: null,
  };

  it('stores a remark only for approved purpose, audience and retention, versioned', () => {
    expect(evaluateRemark(approval, remark)).toEqual({
      allowed: true,
      version: 1,
      retentionDays: 30,
      reason: null,
    });
    expect(
      evaluateRemark(approval, { ...remark, priorVersion: 2 }).version,
    ).toBe(3);
  });

  it.each([
    [{ ...remark, purpose: 'clinical' }, 'purpose_not_approved'],
    [{ ...remark, audience: 'guardian' }, 'audience_not_approved'],
    [{ ...remark, authorId: '' }, 'attribution_or_text_missing'],
  ])('denies %j', (r, reason) => {
    expect(evaluateRemark(approval, r).reason).toBe(reason);
  });

  it('denies with no approval or no retention for the purpose', () => {
    expect(evaluateRemark(null, remark).reason).toBe('no_approval');
    expect(
      evaluateRemark({ ...approval, retentionDays: {} }, remark).reason,
    ).toBe('retention_missing');
  });
});
