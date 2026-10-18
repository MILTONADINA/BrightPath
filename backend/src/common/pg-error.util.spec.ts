import {
  PG_UNDEFINED_TABLE,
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
