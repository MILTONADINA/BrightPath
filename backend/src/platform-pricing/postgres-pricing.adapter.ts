import type { Pool } from 'pg';
import type { PricingSqlPort } from './platform-pricing.port';

/** Uses parameterized calls to the migration-owned canonical pricing functions. */
export class PostgresPricingAdapter implements PricingSqlPort {
  constructor(private readonly pool: Pick<Pool, 'query'>) {}

  async document<T>(
    statement: string,
    parameters: readonly unknown[],
  ): Promise<T> {
    const result = await this.pool.query<{ document: T }>(statement, [
      ...parameters,
    ]);
    if (result.rows.length !== 1 || result.rows[0].document === undefined) {
      throw new Error('Pricing database returned no canonical document');
    }
    return result.rows[0].document;
  }
}
