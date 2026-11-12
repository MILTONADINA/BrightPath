import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * FR-023 / US-21.1, FR-016 / US-21.5, FR-013 / US-21.7, FR-015 / US-21.6:
 * static check that the feature-21 records migration creates the required
 * tables EMPTY with static RLS, deny-direct policies and tenant scope, and
 * that the provider binding is keyed by (provider, subject), never by contact
 * (spec "Data Model Requirements").
 */

const MIGRATIONS = join(__dirname, '..', '..', '..', 'supabase', 'migrations');
const SCHEMA = join(__dirname, '..', '..', 'prisma', 'schema.prisma');
const SUFFIX = '_21_identity_principal_status_context_records.sql';

function migrationSql(): string {
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(SUFFIX));
  expect(files).toHaveLength(1);
  expect(files[0]).toMatch(/^\d{14}_21_/);
  return readFileSync(join(MIGRATIONS, files[0]), 'utf8');
}

/** The CREATE TABLE body of one table, comments stripped. */
function tableBody(sql: string, table: string): string {
  const clean = sql.replace(/--[^\n]*/g, '');
  const re = new RegExp(
    `CREATE TABLE IF NOT EXISTS public\\.${table} \\(([\\s\\S]*?)\\n\\);`,
  );
  const m = clean.match(re);
  if (!m) throw new Error(`table ${table} not created`);
  return m[1];
}

const TABLES = [
  'identity_principals',
  'identity_provider_bindings',
  'identity_account_status_events',
  'identity_authority_transitions',
  'identity_context_selections',
] as const;

const SIX = ['pending', 'active', 'restricted', 'compromised', 'suspended', 'closed'];

describe('feature 21 identity records migration', () => {
  const sql = migrationSql();
  const code = sql.replace(/--[^\n]*/g, '');

  it('uses static statements only (no DO / EXECUTE loops)', () => {
    expect(code).not.toMatch(/\bDO\s+\$\$/i);
    expect(code).not.toMatch(/\bEXECUTE\s+(format|')/i);
  });

  it('creates no rows (tables are added empty)', () => {
    expect(code).not.toMatch(/\bINSERT\s+INTO\b/i);
  });

  it.each(TABLES)('%s has tenant_id, RLS and a deny-direct policy', (t) => {
    expect(tableBody(sql, t)).toMatch(
      /\btenant_id\s+uuid NOT NULL REFERENCES public\.tenants\(id\)/,
    );
    expect(code).toContain(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;`);
    expect(code).toMatch(
      new RegExp(
        `CREATE POLICY ${t}_deny_direct ON public\\.${t}\\s+FOR ALL TO anon, authenticated USING \\(false\\) WITH CHECK \\(false\\);`,
      ),
    );
  });

  it('FR-023: one principal per subject via UNIQUE (provider, subject); no contact key', () => {
    const body = tableBody(sql, 'identity_provider_bindings');
    expect(body).toMatch(/UNIQUE \(provider, subject\)/);
    for (const t of ['identity_principals', 'identity_provider_bindings']) {
      expect(tableBody(sql, t)).not.toMatch(/\b(email|phone|contact)\w*/i);
    }
    expect(code).not.toMatch(/UNIQUE[^;]*\b(email|phone|contact)/i);
    expect(body).toMatch(/bound_via\s+text NOT NULL/);
    expect(body).toMatch(/bound_at\s+timestamptz NOT NULL/);
  });

  it('FR-016: status events restricted to the six states, from <> to, append-only', () => {
    const body = tableBody(sql, 'identity_account_status_events');
    for (const col of ['from_status', 'to_status']) {
      const m = body.match(new RegExp(`${col}[^]*?IN \\(([^)]*)\\)`));
      expect(m).not.toBeNull();
      const states = m![1].split(',').map((s) => s.trim().replace(/'/g, ''));
      expect(states.sort()).toEqual([...SIX].sort());
    }
    expect(body).toMatch(/CHECK \(from_status <> to_status\)/);
    expect(code).toMatch(
      /BEFORE UPDATE OR DELETE ON public\.identity_account_status_events\s+FOR EACH ROW EXECUTE FUNCTION public\.bp_identity_append_only_guard\(\)/,
    );
    expect(code).toMatch(
      /BEFORE TRUNCATE ON public\.identity_account_status_events/,
    );
  });

  it('FR-013: one pending authority transition per learner, school-scoped', () => {
    const body = tableBody(sql, 'identity_authority_transitions');
    expect(body).toMatch(/organization_id\s+uuid NOT NULL/);
    expect(body).toMatch(
      /FOREIGN KEY \(tenant_id, organization_id, learner_id\)\s+REFERENCES public\.students \(tenant_id, organization_id, id\)/,
    );
    expect(code).toMatch(
      /CREATE UNIQUE INDEX IF NOT EXISTS identity_authority_transitions_one_pending_idx\s+ON public\.identity_authority_transitions \(tenant_id, learner_id\)\s+WHERE state = 'pending';/,
    );
  });

  it('FR-015: context selections are bound to a session; NULL school is never a wildcard', () => {
    const body = tableBody(sql, 'identity_context_selections');
    expect(body).toMatch(/session_id\s+text NOT NULL/);
    expect(body).toMatch(/selected_at\s+timestamptz NOT NULL/);
    expect(body).toMatch(/organization_id\s+uuid REFERENCES public\.organizations\(id\)/);
    expect(body).toMatch(/scope = 'tenant' AND organization_id IS NULL/);
    expect(body).toMatch(/scope = 'school' AND organization_id IS NOT NULL/);
    expect(body).toMatch(/UNIQUE \(tenant_id, principal_id, intent_id\)/);
  });

  it('Prisma declares a model for every table', () => {
    const schema = readFileSync(SCHEMA, 'utf8');
    for (const t of TABLES) {
      expect(schema).toMatch(new RegExp(`\\nmodel ${t} \\{`));
    }
    expect(schema).toMatch(
      /@@unique\(\[provider, subject\], map: "identity_provider_bindings_provider_subject_key"\)/,
    );
  });
});
