/**
 * Feature 26 US-26.5 DB-backed fixture: two tenants, two sibling schools in
 * tenant A, and two independent backend "instances" (separate pools, Prisma
 * clients and EventsService objects) over one runner-owned PostgreSQL
 * database. Nothing is shared in process between instance A and instance B,
 * so any authority B honours must come from the database at poll time.
 *
 * Admission: BP_EVENT_FEED_POSTGRES_URL must name a local database whose name
 * starts with `brightpath_event_feed_`; there is no ambient fallback.
 */
import { randomUUID } from 'crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service';
import { EventFeedCursorService } from './event-feed-cursor.service';
import { EventsService } from './events.service';

export const EVENT_FEED_DB_ENV = 'BP_EVENT_FEED_POSTGRES_URL';

export function ownedEventFeedDatabaseUrl(): string {
  const raw = process.env[EVENT_FEED_DB_ENV];
  if (!raw) throw new Error(`${EVENT_FEED_DB_ENV} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_event_feed_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'The event-feed proof requires its dedicated local database',
    );
  }
  return raw;
}

/** Behavioural cases register only against a real database (INV-VERIFY-014). */
export const describeEventFeedPg = process.env[EVENT_FEED_DB_ENV]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

export interface BackendInstance {
  pool: Pool;
  prisma: PrismaClient;
  events: EventsService;
}

const CURSOR_SECRET = 'event-feed-fixture-secret-not-a-credential';

export function startInstance(): BackendInstance {
  const pool = new Pool({
    connectionString: ownedEventFeedDatabaseUrl(),
    max: 4,
  });
  const prisma = new PrismaClient({
    adapter: new PrismaPg(pool, { schema: 'public' }),
  });
  const config = { get: () => CURSOR_SECRET } as unknown as ConfigService;
  const events = new EventsService(
    prisma as unknown as PrismaService,
    new EventFeedCursorService(config),
  );
  return { pool, prisma, events };
}

export async function stopInstance(i: BackendInstance): Promise<void> {
  await i.prisma.$disconnect();
  await i.pool.end();
}

export interface TwoTenantFixture {
  tenantA: string;
  tenantB: string;
  schoolA1: string;
  schoolA2: string;
  schoolB1: string;
  /** Authorized participant in school A1. */
  authorized: string;
  /** Same tenant, sibling school A2 only. */
  forbidden: string;
  /** Holds a role and a relationship that the test revokes. */
  revoked: string;
  /** Tenant B actor. */
  crossTenant: string;
  conversationA1: string;
}

async function insertUser(pool: Pool, id: string): Promise<void> {
  await pool.query(
    `INSERT INTO auth.users (id, email) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING`,
    [id, `${id}@fixture.invalid`],
  );
}

async function insertTenant(pool: Pool, id: string): Promise<void> {
  await pool.query(
    `INSERT INTO public.tenants (id, name, type, slug, country_code)
     VALUES ($1, $2, 'school', $3, 'KE')`,
    [id, `Tenant ${id.slice(0, 8)}`, `t-${id}`],
  );
}

async function insertSchool(
  pool: Pool,
  tenantId: string,
  id: string,
): Promise<void> {
  await pool.query(
    `INSERT INTO public.organizations (id, tenant_id, name, type, is_active)
     VALUES ($1, $2, $3, 'school', true)`,
    [id, tenantId, `School ${id.slice(0, 8)}`],
  );
  await pool.query(
    `INSERT INTO public.schools (id, tenant_id, organization_id, name, is_active)
     VALUES ($1, $2, $1, $3, true)`,
    [id, tenantId, `School ${id.slice(0, 8)}`],
  );
}

export async function grantRole(
  pool: Pool,
  userId: string,
  tenantId: string,
  organizationId: string,
  role = 'teacher',
): Promise<void> {
  await pool.query(
    `INSERT INTO public.user_roles (user_id, tenant_id, organization_id, role)
     VALUES ($1, $2, $3, $4)`,
    [userId, tenantId, organizationId, role],
  );
}

export async function seedTwoTenantFixture(
  pool: Pool,
): Promise<TwoTenantFixture> {
  const f: TwoTenantFixture = {
    tenantA: randomUUID(),
    tenantB: randomUUID(),
    schoolA1: randomUUID(),
    schoolA2: randomUUID(),
    schoolB1: randomUUID(),
    authorized: randomUUID(),
    forbidden: randomUUID(),
    revoked: randomUUID(),
    crossTenant: randomUUID(),
    conversationA1: randomUUID(),
  };
  await insertTenant(pool, f.tenantA);
  await insertTenant(pool, f.tenantB);
  await insertSchool(pool, f.tenantA, f.schoolA1);
  await insertSchool(pool, f.tenantA, f.schoolA2);
  await insertSchool(pool, f.tenantB, f.schoolB1);
  for (const u of [f.authorized, f.forbidden, f.revoked, f.crossTenant])
    await insertUser(pool, u);
  await grantRole(pool, f.authorized, f.tenantA, f.schoolA1);
  await grantRole(pool, f.revoked, f.tenantA, f.schoolA1);
  await grantRole(pool, f.forbidden, f.tenantA, f.schoolA2);
  await grantRole(pool, f.crossTenant, f.tenantB, f.schoolB1);
  await pool.query(
    `INSERT INTO public.conversations (id, tenant_id) VALUES ($1, $2)`,
    [f.conversationA1, f.tenantA],
  );
  for (const u of [f.authorized, f.revoked]) {
    await pool.query(
      `INSERT INTO public.conversation_participants (tenant_id, conversation_id, user_id)
       VALUES ($1, $2, $3)`,
      [f.tenantA, f.conversationA1, u],
    );
  }
  return f;
}

/** Publish a conversation event targeted at one user, as instance `pool`. */
export async function publishConversationEvent(
  pool: Pool,
  f: TwoTenantFixture,
  userId: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await pool.query(
    `INSERT INTO public.realtime_events
       (tenant_id, organization_id, user_id, event_type, entity_type, entity_id,
        deduplication_key, payload)
     VALUES ($1, $2, $3, 'new_message', 'conversation', $4, $5, $6::jsonb)`,
    [
      f.tenantA,
      f.schoolA1,
      userId,
      f.conversationA1,
      randomUUID(),
      JSON.stringify(payload),
    ],
  );
}

export async function cleanupFixture(
  pool: Pool,
  f: TwoTenantFixture,
): Promise<void> {
  const tenants = [f.tenantA, f.tenantB];
  await pool.query(
    `DELETE FROM public.realtime_events WHERE tenant_id = ANY($1)`,
    [tenants],
  );
  await pool.query(
    `DELETE FROM public.conversation_participants WHERE tenant_id = ANY($1)`,
    [tenants],
  );
  await pool.query(
    `DELETE FROM public.conversations WHERE tenant_id = ANY($1)`,
    [tenants],
  );
  await pool.query(
    `DELETE FROM public.user_sessions WHERE tenant_id = ANY($1)`,
    [tenants],
  );
  await pool.query(`DELETE FROM public.user_roles WHERE tenant_id = ANY($1)`, [
    tenants,
  ]);
  await pool.query(`DELETE FROM public.schools WHERE tenant_id = ANY($1)`, [
    tenants,
  ]);
  await pool.query(
    `DELETE FROM public.organizations WHERE tenant_id = ANY($1)`,
    [tenants],
  );
  await pool.query(`DELETE FROM public.tenants WHERE id = ANY($1)`, [tenants]);
  await pool.query(`DELETE FROM auth.users WHERE id = ANY($1)`, [
    [f.authorized, f.forbidden, f.revoked, f.crossTenant],
  ]);
}
