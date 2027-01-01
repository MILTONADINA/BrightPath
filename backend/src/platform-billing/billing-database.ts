import type { Pool, QueryResultRow } from 'pg';

export interface BillingSql {
  query<R extends QueryResultRow>(
    text: string,
    values?: readonly unknown[],
  ): Promise<{ rows: R[] }>;
}
export interface BillingDatabase {
  transaction<T>(work: (sql: BillingSql) => Promise<T>): Promise<T>;
}
/** Uses the backend-owned pool, never constructs a connection from browser inputs. */
export class PgBillingDatabase implements BillingDatabase {
  constructor(private readonly pool: Pool) {}
  async transaction<T>(work: (sql: BillingSql) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const sql: BillingSql = {
        query: <R extends QueryResultRow>(
          text: string,
          values: readonly unknown[] = [],
        ) => client.query<R>(text, [...values]),
      };
      const result = await work(sql);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
