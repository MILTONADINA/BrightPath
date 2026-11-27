/**
 * FR-007: capture time keeps the canonical instant, the school-local value, the
 * timezone and the calendar version, and separates capture provenance (what the device
 * claimed) from receipt provenance (authoritative server time). Remarks are stored
 * only for an approved purpose, audience and retention.
 */
export interface CaptureTimeInput {
  capturedAtIso: string;
  receivedAtIso: string;
  timezone: string;
  calendarVersion: string;
  source: 'manual' | 'qr' | 'nfc' | 'biometric';
}

export interface CaptureTimeRecord {
  capturedAtUtc: string;
  receivedAtUtc: string;
  localDate: string;
  localTime: string;
  timezone: string;
  calendarVersion: string;
  captureProvenance: { source: string; authoritative: false };
  receiptProvenance: { authoritative: true };
}

function validTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function buildCaptureTime(
  input: CaptureTimeInput,
): CaptureTimeRecord | null {
  const captured = Date.parse(input.capturedAtIso);
  const received = Date.parse(input.receivedAtIso);
  if (
    Number.isNaN(captured) ||
    Number.isNaN(received) ||
    !validTimezone(input.timezone) ||
    input.calendarVersion.trim() === ''
  ) {
    return null;
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: input.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(captured));
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? '';
  return {
    capturedAtUtc: new Date(captured).toISOString(),
    receivedAtUtc: new Date(received).toISOString(),
    localDate: `${p('year')}-${p('month')}-${p('day')}`,
    localTime: `${p('hour')}:${p('minute')}:${p('second')}`,
    timezone: input.timezone,
    calendarVersion: input.calendarVersion,
    captureProvenance: { source: input.source, authoritative: false },
    receiptProvenance: { authoritative: true },
  };
}

export interface RemarkApproval {
  purposes: readonly string[];
  audiences: readonly string[];
  retentionDays: Readonly<Record<string, number>>;
}

export interface RemarkInput {
  purpose: string;
  audience: string;
  authorId: string;
  text: string;
  priorVersion: number | null;
}

export function evaluateRemark(
  approval: RemarkApproval | null | undefined,
  r: RemarkInput,
): {
  allowed: boolean;
  version: number;
  retentionDays: number | null;
  reason: string | null;
} {
  const deny = (reason: string) => ({
    allowed: false,
    version: r.priorVersion ?? 0,
    retentionDays: null,
    reason,
  });
  if (!approval) return deny('no_approval');
  if (!approval.purposes.includes(r.purpose))
    return deny('purpose_not_approved');
  if (!approval.audiences.includes(r.audience))
    return deny('audience_not_approved');
  const days = approval.retentionDays[r.purpose];
  if (typeof days !== 'number' || days <= 0) return deny('retention_missing');
  if (r.text.trim() === '' || r.authorId === '')
    return deny('attribution_or_text_missing');
  return {
    allowed: true,
    version: (r.priorVersion ?? 0) + 1,
    retentionDays: days,
    reason: null,
  };
}
