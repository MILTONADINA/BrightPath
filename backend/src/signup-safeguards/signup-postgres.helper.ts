import type { Pool } from 'pg';
import type { SignupDatabase, SignupSql } from './signup-safeguards.ports';

/** The integration owner supplies a local/practice pool; this opens no connection. */
export class SignupPostgresDatabase implements SignupDatabase {
  constructor(private readonly pool: Pick<Pool, 'connect'>) {}

  async transaction<T>(work: (sql: SignupSql) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work({
        query: (statement) => client.query(statement.text, statement.values),
      });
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
