import {
  idempotencyHeader,
  noStore,
  replayAware,
} from './lms-assignment-journey-http.helper';

describe('lms-assignment-journey-http.helper', () => {
  it('reads either idempotency header and ignores a non-string value', () => {
    expect(idempotencyHeader({ 'x-idempotency-key': 'idem-test-1' })).toBe(
      'idem-test-1',
    );
    expect(
      idempotencyHeader({ 'idempotency-key': ['idem-test-1'] }),
    ).toBeUndefined();
    expect(idempotencyHeader({})).toBeUndefined();
  });

  it('sets no-store and maps replay to 200', () => {
    const res = { setHeader: jest.fn(), status: jest.fn() };
    expect(
      replayAware(res as never, { replayed: true, body: { ok: 1 } }),
    ).toEqual({ ok: 1 });
    expect(res.status).toHaveBeenCalledWith(200);
    noStore(res as never);
    expect(res.setHeader).toHaveBeenCalled();
  });
});
