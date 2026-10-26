import { Logger } from '@nestjs/common';
import { pinSessionTimeZoneToUtc } from './session-timezone.helper';

function poolWith(query: jest.Mock) {
  let onConnect: ((client: { query: jest.Mock }) => void) | undefined;
  const pool = {
    on: jest.fn((event: string, cb: typeof onConnect) => {
      if (event === 'connect') onConnect = cb;
      return pool;
    }),
  };
  return { pool, connect: () => onConnect?.({ query }) };
}

describe('pinSessionTimeZoneToUtc', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sets the session zone to UTC on every new pooled connection', () => {
    const query = jest.fn().mockResolvedValue(undefined);
    const { pool, connect } = poolWith(query);
    pinSessionTimeZoneToUtc(pool as never);
    connect();
    connect();
    expect(query).toHaveBeenCalledTimes(2);
    expect(query).toHaveBeenCalledWith("SET TIME ZONE 'UTC'");
  });

  it('logs and carries on when the statement fails (never an unhandled rejection)', async () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const query = jest.fn().mockRejectedValue(new Error('pooler refused'));
    const { pool, connect } = poolWith(query);
    pinSessionTimeZoneToUtc(pool as never);
    connect();
    await new Promise((resolve) => setImmediate(resolve));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('pooler refused'),
    );
  });
});
