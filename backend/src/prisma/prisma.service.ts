import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
// @ts-expect-error — @types/pg Pool declaration is incomplete.
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL ?? '';
    // Serverless-aware pool sizing. On Vercel Fluid Compute every warm instance
    // holds its own Pool, so an unbounded `max` (pg default 10) x N instances
    // can exhaust the Supabase pooler's client slots. Cap per-instance
    // connections and fail fast on acquisition instead of hanging forever.
    const isServerless = !!process.env.VERCEL;
    // @types/pg Pool type is incomplete — suppress unsafe type warnings.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
    const pool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX ?? (isServerless ? 3 : 10)),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      allowExitOnIdle: isServerless,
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
    // @types/pg EventEmitter type is incomplete.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
    pool.on('error', (err: Error) => {
      new Logger(PrismaService.name).error(
        `Postgres idle client error: ${err.message}`,
        err.stack,
      );
    });

    // @types/pg Pool and adapter-pg Pool type mismatch.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const adapter = new PrismaPg(pool, { schema: 'public' });

    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
