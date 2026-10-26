import { Logger } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';

/**
 * Pin every pooled connection's session time zone to UTC.
 *
 * @prisma/adapter-pg sends a JS Date as a zone-less wall-clock string and
 * reads a `timestamptz` back with its offset dropped, so both directions are
 * only correct when the session zone is UTC. In any other zone a value written
 * from the application and a value computed by the database (`clock_timestamp()
 * + interval`) disagree by the zone offset: the throttler's block expiry came
 * back hours off, so a blocked client was let through, and invitation expiry
 * was judged wrongly. Supabase defaults to UTC; this makes the code correct on
 * any server or role setting instead of depending on that default.
 *
 * A plain SQL statement (not the `options` startup parameter) so it also works
 * behind a transaction-mode pooler, which rejects startup options.
 */
export function pinSessionTimeZoneToUtc(pool: Pick<Pool, 'on'>): void {
  const logger = new Logger('PgSessionTimeZone');
  pool.on('connect', (client: PoolClient) => {
    client.query("SET TIME ZONE 'UTC'").catch((err: unknown) => {
      logger.error(
        `Could not pin the session time zone to UTC: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    });
  });
}
