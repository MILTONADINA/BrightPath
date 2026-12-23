import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { resolvePoolConfig } from './pool-config.helper';
import { applyCallerCursorScope } from '../common/keyset-cursor-scope.helper';
import { applyAssessmentSoftDelete } from '../assessments/assessment-soft-delete.proxy';

/**
 * API-PAGE-AC-002: the caller cursor scope is applied here, below the
 * assessment soft-delete proxy, so a cursor lookup sees the live-row filter too
 * and stays inside its pending-schema guard. `PrismaService` receives this
 * wrapped client as `this`.
 */
export class CursorScopedPrismaClient extends PrismaClient {
  constructor(options: ConstructorParameters<typeof PrismaClient>[0]) {
    super(options);
    return applyCallerCursorScope(this);
  }
}

@Injectable()
export class PrismaService
  extends CursorScopedPrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL ?? '';
    // Serverless-aware pool sizing. On Vercel Fluid Compute every warm instance
    // holds its own Pool, so an unbounded `max` (pg default 10) x N instances
    // can exhaust the Supabase pooler's client slots. Cap per-instance
    // connections and fail fast on acquisition instead of hanging forever.
    // SCALE-6 (INV-SCALE-005): sizing and timeouts come from validated config
    // (pool-config.helper.ts); an invalid value fails the boot.
    const config = resolvePoolConfig();
    const pool = new Pool({
      connectionString,
      max: config.max,
      idleTimeoutMillis: config.idleTimeoutMs,
      connectionTimeoutMillis: config.acquireTimeoutMs,
      allowExitOnIdle: config.allowExitOnIdle,
    });
    // pg emits 'error' ON THE POOL whenever a client that is sitting IDLE in
    // the pool errors out — routine Supavisor recycling, a DB failover, a
    // maintenance window or a pg_terminate_backend all trigger it. Node's
    // EventEmitter throws ERR_UNHANDLED_ERROR when an 'error' event has no
    // listener, so without this the whole process aborts: every in-flight
    // request dies with a connection reset instead of a handled 500, the
    // NestJS exception filter never sees it (the crash is outside any request
    // context), and a long-lived deployment stays down until the supervisor
    // restarts it. The pool has already discarded the bad client by this
    // point, so log-and-continue is the correct response.
    pool.on('error', (err: Error) => {
      new Logger(PrismaService.name).error(
        `Postgres idle client error: ${err.message}`,
        err.stack,
      );
    });

    const adapter = new PrismaPg(pool, { schema: 'public' });

    super({ adapter });
    return applyAssessmentSoftDelete(this);
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
