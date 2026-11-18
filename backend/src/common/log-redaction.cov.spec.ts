import { HttpException } from '@nestjs/common';
import { redactExceptionForReport, scrubLogValue } from './log-redaction.util';

describe('log-redaction coverage gaps', () => {
  it('redacts whole subtrees deeper than the maximum scrub depth', () => {
    let deep: Record<string, unknown> = { leaf: 'x' };
    for (let i = 0; i < 40; i++) deep = { next: deep };
    let cursor: unknown = scrubLogValue(deep);
    let depth = 0;
    while (cursor && typeof cursor === 'object') {
      cursor = (cursor as Record<string, unknown>).next;
      depth++;
    }
    expect(depth).toBeLessThanOrEqual(34);
    expect(typeof cursor).toBe('string');
    expect(cursor).not.toBe('x');
  });

  it('scrubs non-Error exceptions as plain values', () => {
    expect(redactExceptionForReport({ password: 'hunter2', ok: 1 })).toEqual({
      password: expect.not.stringContaining('hunter2'),
      ok: 1,
    });
    expect(redactExceptionForReport(null)).toBeNull();
  });

  it('replaces an unserialisable HttpException body with the redaction marker', () => {
    const circular: Record<string, unknown> = { message: 'bad' };
    circular.self = circular;
    const exception = new HttpException(circular, 400);
    const out = redactExceptionForReport(exception) as HttpException;
    expect(out).not.toBe(exception);
    expect(out.getStatus()).toBe(400);
    expect(out.getResponse()).not.toBe(circular);
  });
});
