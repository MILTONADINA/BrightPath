/** TEST ONLY. Free of jest globals so the database proof can load it too. */
import type {
  PlatformPaymentPool,
  PlatformPaymentSql,
} from './platform-payment-postgres';

/** A faulty binding: rejects like the pool it wraps, minus one driver field. */
export function strippingPool(
  pool: PlatformPaymentPool,
  dropped: 'code' | 'constraint',
): PlatformPaymentPool {
  const query =
    (from: PlatformPaymentSql): PlatformPaymentSql['query'] =>
    (sql, values) =>
      from.query(sql, values).catch((error: Error) => {
        const kept = Object.fromEntries(
          Object.entries(error).filter(([name]) => name !== dropped),
        );
        throw Object.assign(new Error(error.message), kept);
      });
  return {
    query: query(pool),
    connect: async () => {
      const connection = await pool.connect();
      return {
        query: query(connection),
        release: () => connection.release(),
      };
    },
  };
}
