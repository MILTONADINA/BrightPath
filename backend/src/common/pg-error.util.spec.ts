import {
  PG_DEADLOCK_DETECTED,
  PG_SERIALIZATION_FAILURE,
  PG_UNDEFINED_TABLE,
  isTransientTransactionConflict,
  isUndefinedTableError,
  pgSqlState,
} from './pg-error.util';

/**
 * The whole point of this util is the DISTINCTION it draws: an absent relation
 * (soft-fail) versus a wrong column / wrong ON CONFLICT target / bad literal
 * (hard fault). Both of the raw-SQL writes that were silently discarding data
 * this round failed with 42703, not 42P01, and a blanket catch could not tell
 * them apart.
 */
describe('pgSqlState', () => {
  it('reads the SQLSTATE Prisma puts in meta.code on a raw-query failure', () => {
    const err = Object.assign(new Error('db error'), {
      code: 'P2010',
      meta: { code: '42703', message: 'column "is_active" does not exist' },
    });
    expect(pgSqlState(err)).toBe('42703');
  });

  it('reads a SQLSTATE carried directly on code by a driver error', () => {
    expect(
      pgSqlState(Object.assign(new Error('boom'), { code: '42P01' })),
    ).toBe('42P01');
  });

  it('never mistakes a Prisma P-code for a SQLSTATE', () => {
    expect(
      pgSqlState(Object.assign(new Error('boom'), { code: 'P2010' })),
    ).toBeUndefined();
    expect(
      pgSqlState(Object.assign(new Error('boom'), { code: 'P2002' })),
    ).toBeUndefined();
  });

  it('returns undefined for a plain error, a string throw and null', () => {
    expect(pgSqlState(new Error('plain'))).toBeUndefined();
    expect(pgSqlState('raw-string-err')).toBeUndefined();
    expect(pgSqlState(null)).toBeUndefined();
    expect(pgSqlState(undefined)).toBeUndefined();
  });

  it('ignores a non-string meta.code', () => {
    expect(
      pgSqlState(Object.assign(new Error('boom'), { meta: { code: 42 } })),
    ).toBeUndefined();
  });
});

describe('isUndefinedTableError', () => {
  it('accepts SQLSTATE 42P01 from meta.code and from code', () => {
    expect(
      isUndefinedTableError(
        Object.assign(new Error('db error'), {
          code: 'P2010',
          meta: { code: PG_UNDEFINED_TABLE },
        }),
      ),
    ).toBe(true);
    expect(
      isUndefinedTableError(
        Object.assign(new Error('db error'), { code: PG_UNDEFINED_TABLE }),
      ),
    ).toBe(true);
  });

  it("accepts Prisma's typed P2021 table-does-not-exist code", () => {
    expect(
      isUndefinedTableError(
        Object.assign(new Error('table missing'), { code: 'P2021' }),
      ),
    ).toBe(true);
  });

  it('accepts the driver wording Prisma embeds in a P2010 message', () => {
    expect(
      isUndefinedTableError(
        new Error('db error: ERROR: relation "quota_counters" does not exist'),
      ),
    ).toBe(true);
  });

  // The regression that matters: a phantom COLUMN must never be laundered into
  // "this optional table is not provisioned in this deployment".
  it('rejects 42703 undefined_column', () => {
    expect(
      isUndefinedTableError(
        Object.assign(new Error('db error'), {
          code: 'P2010',
          meta: { code: '42703' },
        }),
      ),
    ).toBe(false);
  });

  it('rejects 42P10 (bad ON CONFLICT target) and 22P02 (bad uuid literal)', () => {
    expect(
      isUndefinedTableError(
        Object.assign(new Error('db error'), { meta: { code: '42P10' } }),
      ),
    ).toBe(false);
    expect(
      isUndefinedTableError(
        Object.assign(new Error('db error'), { meta: { code: '22P02' } }),
      ),
    ).toBe(false);
  });

  it('rejects a connection failure, a string throw and null', () => {
    expect(isUndefinedTableError(new Error('connection reset by peer'))).toBe(
      false,
    );
    expect(isUndefinedTableError('raw-string-err')).toBe(false);
    expect(isUndefinedTableError(null)).toBe(false);
  });

  it('rejects an error object with a non-string message', () => {
    expect(isUndefinedTableError({ message: 42 })).toBe(false);
  });
});

describe('driver-adapter error shape', () => {
  // What PrismaPg actually produces for a raw statement (captured from a real
  // PostgreSQL 17 deadlock): P2010 with the SQLSTATE under driverAdapterError.cause.
  const adapterDeadlock = () =>
    Object.assign(new Error('Raw query failed. Code: `40P01`.'), {
      code: 'P2010',
      meta: {
        driverAdapterError: {
          name: 'DriverAdapterError',
          cause: {
            originalCode: '40P01',
            originalMessage: 'deadlock detected',
            kind: 'postgres',
            code: '40P01',
          },
        },
      },
    });

  it('reads the SQLSTATE from meta.driverAdapterError.cause', () => {
    expect(pgSqlState(adapterDeadlock())).toBe(PG_DEADLOCK_DETECTED);
    expect(
      pgSqlState(
        Object.assign(new Error('x'), {
          code: 'P2010',
          meta: { driverAdapterError: { cause: { code: '42P01' } } },
        }),
      ),
    ).toBe('42P01');
  });

  it('ignores a non-string or absent adapter cause', () => {
    expect(
      pgSqlState(
        Object.assign(new Error('x'), {
          code: 'P2010',
          meta: { driverAdapterError: { cause: { originalCode: 40 } } },
        }),
      ),
    ).toBeUndefined();
    expect(
      pgSqlState(
        Object.assign(new Error('x'), {
          code: 'P2010',
          meta: { driverAdapterError: { cause: null } },
        }),
      ),
    ).toBeUndefined();
  });
});

describe('isTransientTransactionConflict', () => {
  it('accepts a deadlock and a serialization failure, from every error shape', () => {
    expect(
      isTransientTransactionConflict(
        Object.assign(new Error('d'), {
          code: 'P2010',
          meta: { code: PG_DEADLOCK_DETECTED },
        }),
      ),
    ).toBe(true);
    expect(
      isTransientTransactionConflict(
        Object.assign(new Error('s'), { code: PG_SERIALIZATION_FAILURE }),
      ),
    ).toBe(true);
    expect(
      isTransientTransactionConflict(
        Object.assign(new Error('adapter'), {
          code: 'P2010',
          meta: { driverAdapterError: { cause: { originalCode: '40P01' } } },
        }),
      ),
    ).toBe(true);
  });

  it("accepts Prisma's typed write-conflict code P2034", () => {
    expect(
      isTransientTransactionConflict(
        Object.assign(new Error('conflict'), { code: 'P2034' }),
      ),
    ).toBe(true);
  });

  it('does not treat other faults as retryable', () => {
    for (const error of [
      Object.assign(new Error('unique'), { code: 'P2002' }),
      Object.assign(new Error('raw'), {
        code: 'P2010',
        meta: { code: '42703' },
      }),
      Object.assign(new Error('missing'), { code: PG_UNDEFINED_TABLE }),
      new Error('plain'),
      'string-throw',
      null,
      undefined,
    ]) {
      expect(isTransientTransactionConflict(error)).toBe(false);
    }
  });
});
