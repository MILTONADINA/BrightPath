/**
 * INV-CONC-039: real-PostgreSQL proof that a legacy invitation expired by the
 * migration can be re-issued through persistCustomInvitation.
 *
 * The migrations stamp updated_at with now(), which Postgres stores at
 * microsecond precision. Prisma returns milliseconds, so an optimistic lock
 * that compares updated_at matches zero rows and the re-issue fails with a
 * ConflictException. Unit specs mock Prisma and cannot observe this, so this
 * suite runs the production helper against a runner-owned database and applies
 * the real migration SQL from supabase/migrations.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaService } from '../prisma/prisma.service';
import { persistCustomInvitation } from './onboarding-invitation-persistence.helper';

function ownedDatabaseUrl(): string {
  const raw = process.env.BP_INVITATION_REISSUE_POSTGRES_URL;
  if (!raw) throw new Error('BP_INVITATION_REISSUE_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_invitation_reissue_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'The invitation re-issue proof requires its dedicated local database',
    );
  }
  return raw;
}

if (!process.env.BP_INVITATION_REISSUE_POSTGRES_URL) {
  describe('invitation re-issue PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'BP_INVITATION_REISSUE_POSTGRES_URL is required',
      );
    });
  });
}

// INV-VERIFY-014: behavioural cases register only against a real database; the
// owning runner floors their count so a skip can never read as a pass.
const describePg = process.env.BP_INVITATION_REISSUE_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

// supabase/migrations is outside backend/ (INV-VERIFY-097), so the host gate
// that owns this disposable database hands its absolute path in; an unset
// input is a hard failure when the suite actually runs, never a silent skip.
function migrationsDir(): string {
  const dir = process.env.MIGRATIONS_DIR;
  if (!dir) {
    throw new Error(
      'MIGRATIONS_DIR is required for the invitation re-issue PostgreSQL proof',
    );
  }
  return dir;
}
const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const INVITER_ID = '22222222-2222-4222-8222-222222222222';
const LEGACY_RAW_TOKEN = 'a'.repeat(32) + 'b'.repeat(32);
const NEW_TOKEN_HASH = 'c'.repeat(64);

// Mirrors the production table (backend/prisma/migrations/0_baseline) for the
// columns the helper selects; school_id is omitted by the helper.
const TABLE_DDL = `
  DROP TABLE IF EXISTS public.user_invitations_v2;
  CREATE TABLE public.user_invitations_v2 (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL,
    organization_id uuid,
    invited_by uuid NOT NULL,
    username varchar(100) NOT NULL,
    display_name varchar(255) NOT NULL,
    email varchar(255),
    phone varchar(20),
    role varchar(50) NOT NULL,
    department_id uuid,
    class_id uuid,
    status varchar(50) NOT NULL DEFAULT 'pending',
    invitation_token varchar(255) NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL,
    accepted_at timestamptz,
    tenant_note text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX user_invitations_v2_tenant_id_email_key
    ON public.user_invitations_v2 (tenant_id, email);
  CREATE UNIQUE INDEX user_invitations_v2_tenant_id_username_key
    ON public.user_invitations_v2 (tenant_id, username);
`;

describePg('persistCustomInvitation re-issue against real PostgreSQL', () => {
  let pool: Pool;
  let prisma: PrismaClient;

  beforeAll(() => {
    pool = new Pool({ connectionString: ownedDatabaseUrl(), max: 4 });
    prisma = new PrismaClient({
      adapter: new PrismaPg(pool, { schema: 'public' }),
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

  beforeEach(async () => {
    await pool.query(TABLE_DDL);
  });

  async function insertLegacyPendingRow(): Promise<string> {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO public.user_invitations_v2
         (tenant_id, invited_by, username, display_name, email, role,
          status, invitation_token, expires_at)
       VALUES ($1, $2, 'legacy.user', 'Legacy User', 'legacy@example.com',
               'org_admin', 'pending', $3, '2026-12-01T00:00:00Z')
       RETURNING id`,
      [TENANT_ID, INVITER_ID, LEGACY_RAW_TOKEN],
    );
    return rows[0].id;
  }

  async function applyMigration(file: string): Promise<void> {
    await pool.query(readFileSync(join(migrationsDir(), file), 'utf8'));
  }

  it('re-issues a legacy row that the migrations expired and erased', async () => {
    const legacyId = await insertLegacyPendingRow();
    await applyMigration(
      '20261108121000_expire_legacy_pending_invitation_tokens.sql',
    );
    await applyMigration(
      '20261108130000_erase_all_legacy_invitation_credentials.sql',
    );
    // now() lands on a whole millisecond about once in a thousand runs, and then
    // Prisma's millisecond round-trip would match by chance. Pin a sub-millisecond
    // part, as a migration-stamped row normally has, so the proof is deterministic.
    await pool.query(
      `UPDATE public.user_invitations_v2
          SET updated_at = date_trunc('milliseconds', updated_at) + interval '123 microseconds'
        WHERE id = $1`,
      [legacyId],
    );

    const result = await persistCustomInvitation(
      prisma as unknown as PrismaService,
      {
        tenantId: TENANT_ID,
        invitedByUserId: INVITER_ID,
        organizationId: null,
        email: 'legacy@example.com',
        role: 'org_admin',
        username: 'legacy.user',
        displayName: 'Legacy User',
        tokenHash: NEW_TOKEN_HASH,
        expiresAt: new Date('2026-12-20T00:00:00.000Z'),
      },
    );

    expect(result).toEqual({ id: legacyId });
    const { rows } = await pool.query<{
      status: string;
      invitation_token: string;
    }>(
      'SELECT status, invitation_token FROM public.user_invitations_v2 WHERE id = $1',
      [legacyId],
    );
    expect(rows[0]).toEqual({
      status: 'pending',
      invitation_token: NEW_TOKEN_HASH,
    });
  });
});
