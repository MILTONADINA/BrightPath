import { ExecutionContext } from '@nestjs/common';
import {
  LmsVideoIdempotencyKeyGuard,
  lessonIntervalFromLocal,
  meetingStateOf,
  readIdempotencyKey,
} from './lms-video-lessons.helper';

function ctx(headers: Record<string, string | string[] | undefined> | undefined): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => ({ headers }) }) } as never;
}

describe('video lesson idempotency', () => {
  it('reads a trimmed key from either header', () => {
    expect(readIdempotencyKey({})).toBeNull();
    expect(readIdempotencyKey({ headers: { 'idempotency-key': '  idem-test-1  ' } })).toBe('idem-test-1');
    expect(readIdempotencyKey({ headers: { 'x-idempotency-key': ['idem-test-2'] } })).toBe('idem-test-2');
    expect(readIdempotencyKey({ headers: { 'idempotency-key': '   ' } })).toBeNull();
  });

  it('rejects a missing or oversized key and accepts a short one', () => {
    const guard = new LmsVideoIdempotencyKeyGuard();
    expect(guard.canActivate(ctx({ 'idempotency-key': 'idem-test-1' }))).toBe(true);
    expect(() => guard.canActivate(ctx(undefined))).toThrow();
    expect(() => guard.canActivate(ctx({ 'idempotency-key': 'k'.repeat(201) }))).toThrow();
  });

  it('maps provider session state and a local interval', () => {
    expect(meetingStateOf('reconciled')).toBe('ready');
    expect(meetingStateOf('failed')).toBe('unavailable');
    expect(meetingStateOf(null)).toBe('creating');
    const interval = lessonIntervalFromLocal('UTC', {
      local_date: '2026-03-02',
      local_start_time: '09:00',
      local_end_time: '10:00',
    });
    expect(interval.endsAt.getTime()).toBeGreaterThan(interval.startsAt.getTime());
  });
});
