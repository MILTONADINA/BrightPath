import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { resolvePoolConfig } from '../prisma/pool-config.helper';
import { PostgresMpesaCallbackStore } from '../platform-payments/mpesa-platform-callback-postgres';
import {
  PostgresPlatformPaymentJournal,
  type PlatformPaymentPool,
} from '../platform-payments/platform-payment-postgres';
import { PostgresPlatformPaymentQuotes } from '../platform-payments/platform-payment-quotes';
import type { PlatformPaymentStores } from './platform-payment-api.ports';
import { PostgresPlatformPaymentBills } from './platform-payment-bills';
import { PostgresPlatformPaymentExits } from './platform-payment-exits';
import { PostgresPlatformPaymentReads } from './platform-payment-reads';

/**
 * A small dedicated pool: the journal needs the driver's own `code` and
 * `constraint`, which the ORM wraps. Opened on first use, never at boot.
 */
@Injectable()
export class PlatformPaymentDatabase
  implements PlatformPaymentPool, OnModuleDestroy
{
  private readonly logger = new Logger(PlatformPaymentDatabase.name);
  private pool?: Pool;

  private open(): Pool {
    if (this.pool) return this.pool;
    const config = resolvePoolConfig();
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL ?? '',
      max: Math.min(config.max, 2),
      idleTimeoutMillis: config.idleTimeoutMs,
      connectionTimeoutMillis: config.acquireTimeoutMs,
      allowExitOnIdle: config.allowExitOnIdle,
    });
    // An idle client error without a listener ends the process.
    this.pool.on('error', (error: Error) =>
      this.logger.error(`Postgres idle client error: ${error.message}`),
    );
    return this.pool;
  }

  query(sql: string, values?: unknown[]) {
    return this.open().query<Record<string, unknown>>(sql, values);
  }

  connect() {
    return this.open().connect();
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }
}

export function postgresPlatformPaymentStores(
  pool: PlatformPaymentPool,
): PlatformPaymentStores {
  return {
    quotes: new PostgresPlatformPaymentQuotes(pool),
    journal: new PostgresPlatformPaymentJournal(pool),
    receipts: new PostgresMpesaCallbackStore(pool),
    reads: new PostgresPlatformPaymentReads(pool),
    billing: new PostgresPlatformPaymentBills(pool),
    exits: new PostgresPlatformPaymentExits(pool),
  };
}
