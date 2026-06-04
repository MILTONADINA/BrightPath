import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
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
    // holds its own Pool, so an unbounded `max` (pg default 10) × N instances
    // can exhaust the Supabase pooler's client slots. Cap per-instance
    // connections and fail fast on acquisition instead of hanging forever.
    const isServerless = !!process.env.VERCEL;
    const pool = new Pool({
      connectionString,
      max: Number(process.env.PG_POOL_MAX ?? (isServerless ? 3 : 10)),
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      allowExitOnIdle: isServerless,
    });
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
