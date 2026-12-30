/**
 * Shared harness for the gate [73] part 5 guarded-history PostgreSQL proofs
 * (INV-TENANCY-030). The database is supplied by the runner, already carrying
 * the WHOLE checked-in migration chain (the guard functions and triggers under
 * test are created only by those migrations). Nothing here creates or alters a
 * guard.
 *
 * Fixture rows are committed with `session_replication_role = 'replica'`,
 * which skips foreign-key and guard triggers so a case needs only its own rows;
 * every assertion then runs with the role at 'origin', where every guard and
 * foreign key is live, inside a transaction that always rolls back. Each suite
 * removes its committed rows the same way when it ends.
 */
import { Pool, PoolClient } from 'pg';

export const GUARDED_HISTORY_URL_ENV = 'BP_GUARDED_HISTORY_POSTGRES_URL';

export function guardedHistoryDatabaseUrl(): string {
  const raw = process.env[GUARDED_HISTORY_URL_ENV];
  if (!raw) throw new Error(`${GUARDED_HISTORY_URL_ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !/^brightpath_guarded_history_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'Guarded-history proof requires a dedicated local brightpath_guarded_history_* database',
    );
  }
  return raw;
}

/** Behavioural cases register only against a real database (INV-VERIFY-014). */
export const describeGuardedHistory: (name: string, suite: () => void) => void =
  process.env[GUARDED_HISTORY_URL_ENV]
    ? describe
    : (_name: string, _suite: () => void): void => undefined;

/** Without a database the file still proves it refuses an ambient fallback. */
export function registerAdmissionCase(label: string): void {
  if (process.env[GUARDED_HISTORY_URL_ENV]) return;
  describe(`${label} PostgreSQL harness admission`, () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(guardedHistoryDatabaseUrl).toThrow(
        `${GUARDED_HISTORY_URL_ENV} is required`,
      );
    });
  });
}

/** Low-entropy fixture ids: `<group>-0000-4000-8000-<n>`. */
export function fixtureId(group: number, n: number): string {
  return `${String(group).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

export const DIGEST_A = 'a'.repeat(64);
export const DIGEST_B = 'b'.repeat(64);

export function openPool(): Pool {
  return new Pool({ connectionString: guardedHistoryDatabaseUrl(), max: 3 });
}

/** Run one case in a transaction that always rolls back. */
export async function inRollback(
  pool: Pool,
  body: (db: PoolClient) => Promise<void>,
): Promise<void> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await body(db);
  } finally {
    await db.query('ROLLBACK').catch(() => undefined);
    db.release();
  }
}

/** Write fixture rows with FK and guard triggers skipped, then restore them. */
async function seed(db: PoolClient, sql: string): Promise<void> {
  await db.query("SET LOCAL session_replication_role = 'replica'");
  await db.query(sql);
  await db.query("SET LOCAL session_replication_role = 'origin'");
}

/**
 * Commit fixture rows (or remove them) with FK and guard triggers skipped.
 * Cases then run on committed rows: PostgreSQL re-checks a foreign key on any
 * update of a row inserted by the SAME transaction, so an in-case seed would
 * turn every allowed update into a foreign-key failure on the absent parents.
 */
export async function commitAsReplica(pool: Pool, sql: string): Promise<void> {
  await inCommit(pool, (db) => seed(db, sql));
}

async function inCommit(
  pool: Pool,
  body: (db: PoolClient) => Promise<void>,
): Promise<void> {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await body(db);
    await db.query('COMMIT');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    db.release();
  }
}

/** An allowed statement: it succeeds and touches `rows` rows. */
export async function expectAllowed(
  db: PoolClient,
  sql: string,
  rows = 1,
): Promise<void> {
  const result = await db.query(sql);
  expect(result.rowCount).toBe(rows);
}

export interface GuardRefusal {
  readonly message: string;
  readonly code: string | undefined;
  readonly detail: string | undefined;
}

/** Run a statement that must fail; the transaction survives via a savepoint. */
export async function refusalOf(
  db: PoolClient,
  sql: string,
): Promise<GuardRefusal> {
  await db.query('SAVEPOINT guard_case');
  try {
    await db.query(sql);
  } catch (error) {
    await db.query('ROLLBACK TO SAVEPOINT guard_case');
    const e = error as { message?: string; code?: string; detail?: string };
    return { message: e.message ?? '', code: e.code, detail: e.detail };
  }
  await db.query('ROLLBACK TO SAVEPOINT guard_case');
  return { message: 'ALLOWED', code: undefined, detail: undefined };
}

/** A forbidden statement: the guard raises its stable message, code and detail. */
export async function expectGuard(
  db: PoolClient,
  sql: string,
  message: string,
  detail: string,
): Promise<void> {
  const refusal = await refusalOf(db, sql);
  expect(refusal).toEqual({ message, code: '23514', detail });
}
