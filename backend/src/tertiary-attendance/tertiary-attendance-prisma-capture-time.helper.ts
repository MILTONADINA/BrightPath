import type { CaptureTimeRecord } from './tertiary-attendance-capture-time.helper';
import { conflict } from './tertiary-attendance-prisma-values.helper';

/** The typed capture-time columns beside `received_at`. */
export function captureTimeColumns(time: CaptureTimeRecord) {
  return {
    captured_at: new Date(time.capturedAtUtc),
    capture_local_date: time.localDate,
    capture_local_time: time.localTime,
    capture_timezone: time.timezone,
    capture_calendar_version: time.calendarVersion,
    received_at: new Date(time.receivedAtUtc),
  };
}

export function captureTime(row: {
  captured_at: Date;
  capture_local_date: string;
  capture_local_time: string;
  capture_timezone: string;
  capture_calendar_version: string;
  capture_source: string;
  received_at: Date;
}): CaptureTimeRecord {
  if (!row.captured_at || !row.received_at) conflict();
  return {
    capturedAtUtc: row.captured_at.toISOString(),
    receivedAtUtc: row.received_at.toISOString(),
    localDate: row.capture_local_date,
    localTime: row.capture_local_time,
    timezone: row.capture_timezone,
    calendarVersion: row.capture_calendar_version,
    captureProvenance: { source: row.capture_source, authoritative: false },
    receiptProvenance: { authoritative: true },
  };
}
