// INV-DATA-001 (PGlite tier): replay EVERY committed migration, in filename
// order, into one in-process PGlite database and compare EVERY public Prisma
// model and scalar column (name, type, nullability) with the replayed catalog.
//
// Docker-free complement to scripts/check-migration-replay.sh (gate [60]).
// The Supabase substrate PGlite lacks is stubbed here and only here; a
// migration that still fails is reported, never silently skipped: the caller
// pins it in scripts/pglite-whole-chain-replay-baseline.json (shrink-only).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { parse } from './prisma-schema-drift.mjs';

// Supabase-provided substrate (roles, provider schemas, auth helpers, the
// realtime publication and the platform default privileges that make a table
// readable by anon/authenticated unless a migration revokes it).
export const SUPABASE_STUB = `
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE ROLE supabase_admin; CREATE ROLE authenticator; CREATE ROLE supabase_auth_admin;
CREATE ROLE supabase_storage_admin; CREATE ROLE dashboard_user; CREATE ROLE pgbouncer;
CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA extensions; CREATE SCHEMA realtime;
CREATE SCHEMA vault; CREATE SCHEMA cron; CREATE SCHEMA net; CREATE SCHEMA graphql_public; CREATE SCHEMA supabase_functions;
CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, phone text, raw_user_meta_data jsonb, raw_app_meta_data jsonb,
  created_at timestamptz DEFAULT now(), updated_at timestamptz, deleted_at timestamptz, email_confirmed_at timestamptz,
  last_sign_in_at timestamptz, is_anonymous boolean DEFAULT false, is_sso_user boolean DEFAULT false,
  banned_until timestamptz, encrypted_password text, aud text, role text);
CREATE TABLE auth.mfa_factors (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  factor_type text NOT NULL, status text NOT NULL);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role', true) $$;
CREATE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.email', true) $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[],
  created_at timestamptz DEFAULT now(), updated_at timestamptz, owner uuid);
CREATE TABLE storage.objects (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid, metadata jsonb,
  created_at timestamptz DEFAULT now(), updated_at timestamptz);
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name, '/') $$;
CREATE FUNCTION extensions.uuid_generate_v4() RETURNS uuid LANGUAGE sql AS $$ SELECT gen_random_uuid() $$;
CREATE FUNCTION public.uuid_generate_v4() RETURNS uuid LANGUAGE sql AS $$ SELECT gen_random_uuid() $$;
CREATE PUBLICATION supabase_realtime;
GRANT USAGE ON SCHEMA auth TO supabase_auth_admin; GRANT ALL ON auth.users TO supabase_auth_admin;
GRANT USAGE ON SCHEMA storage TO supabase_storage_admin; GRANT ALL ON storage.buckets, storage.objects TO supabase_storage_admin;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
`;

export const MIGRATION_FILE = /^\d{14}_[a-z0-9_]+\.sql$/;

/** Normalised failure fingerprint: stable across runs, free of OIDs. */
export const fingerprint = (message) => String(message).replace(/\s+/g, ' ').replace(/\d{5,}/g, 'N').slice(0, 160);

export async function replayChain(migrationsDir, { upTo, database } = {}) {
  // Corpus floor (gate [35]): a missing directory throws from readdirSync, and an
  // empty or renamed tree must throw too — replaying nothing would compare an
  // empty catalog and certify a chain that was never read.
  const files = readdirSync(migrationsDir).filter((f) => MIGRATION_FILE.test(f)).sort()
    .filter((f) => upTo === undefined || f <= upTo);
  if (files.length === 0) {
    throw new Error(`replayChain: no migration files under ${migrationsDir}${upTo === undefined ? '' : ` up to ${upTo}`}; an empty chain proves nothing`);
  }
  const db = database ?? new PGlite({ extensions: { btree_gist, pg_trgm } });
  await db.exec(SUPABASE_STUB);
  const failures = [];
  for (const file of files) {
    try {
      await db.exec(readFileSync(join(migrationsDir, file), 'utf8'));
    } catch (error) {
      failures.push({ file, error: fingerprint(error.message) });
      try { await db.exec('ROLLBACK'); } catch { /* no open transaction */ }
    }
  }
  return { db, files, failures };
}

const SCALAR = { String: 'text', Int: 'int4', BigInt: 'int8', Boolean: 'bool', DateTime: 'timestamp', Json: 'jsonb', Decimal: 'numeric', Float: 'float8', Bytes: 'bytea' };
const NATIVE = {
  Uuid: 'uuid', Char: 'bpchar', VarChar: 'varchar', Text: 'text', Timestamptz: 'timestamptz', Timestamp: 'timestamp',
  Date: 'date', Time: 'time', Timetz: 'timetz', SmallInt: 'int2', Integer: 'int4', BigInt: 'int8', Inet: 'inet',
  Json: 'json', JsonB: 'jsonb', Decimal: 'numeric', Real: 'float4', DoublePrecision: 'float8', Citext: 'citext',
  ByteA: 'bytea', Boolean: 'bool', Xml: 'xml', Money: 'money', Oid: 'oid', Bit: 'bit', VarBit: 'varbit',
};

const mapOf = (lines, attr) => lines.map((l) => l.match(new RegExp(`^@@${attr}\\("([^"]+)"\\)`))).find(Boolean)?.[1];

/** Expected public columns from schema.prisma. Unknown types THROW (never pass silently). */
export function expectedColumns(prismaText) {
  const { models, enums } = parse(prismaText);
  const enumDb = new Map([...enums].map(([n, e]) => [n, mapOf(e.idx, 'map') ?? n]));
  const out = [];
  const skippedSchemas = [];
  for (const [name, m] of models) {
    const schema = mapOf(m.idx, 'schema') ?? 'public';
    const table = mapOf(m.idx, 'map') ?? name;
    if (schema !== 'public') { skippedSchemas.push(`${schema}.${table}`); continue; }
    const cols = [];
    for (const [field, f] of m.fields) {
      if (models.has(f.type)) continue; // relation / back-relation field
      const column = f.attrs.match(/@map\("([^"]+)"\)/)?.[1] ?? field;
      const native = f.attrs.match(/@db\.(\w+)(?:\(([^)]*)\))?/);
      let udt;
      const unsupported = f.type.match(/^Unsupported\("([^"]+)"\)$/);
      if (unsupported) udt = unsupported[1];
      else if (enumDb.has(f.type)) udt = enumDb.get(f.type);
      else if (native) {
        udt = NATIVE[native[1]];
        if (!udt) throw new Error(`unmapped native type @db.${native[1]} on ${table}.${column}`);
      } else {
        udt = SCALAR[f.type];
        if (!udt) throw new Error(`unmapped Prisma type ${f.type} on ${table}.${column}`);
      }
      const list = f.mod === '[]';
      cols.push({ column, udt: list ? `_${udt}` : udt, list, nullable: f.mod === '?', native: native?.[1], args: native?.[2] });
    }
    out.push({ table, kind: m.kind, cols });
  }
  return { models: out, skippedSchemas: skippedSchemas.sort() };
}

export async function actualColumns(db) {
  const { rows } = await db.query(`SELECT table_name, column_name, udt_name, is_nullable, character_maximum_length,
      numeric_precision, numeric_scale, datetime_precision
    FROM information_schema.columns WHERE table_schema = 'public'`);
  const byTable = new Map();
  for (const r of rows) (byTable.get(r.table_name) ?? byTable.set(r.table_name, new Map()).get(r.table_name)).set(r.column_name, r);
  return byTable;
}

/** One stable line per mismatch: "<table>.<column>: <KIND> want=<..> got=<..>". */
export function compare(expected, actual) {
  const mismatches = [];
  let columns = 0;
  for (const m of expected.models) {
    const got = actual.get(m.table);
    if (!got) { mismatches.push(`${m.table}: MISSING_TABLE`); continue; }
    for (const c of m.cols) {
      columns++;
      const a = got.get(c.column);
      if (!a) { mismatches.push(`${m.table}.${c.column}: MISSING_COLUMN want=${c.udt}`); continue; }
      if (a.udt_name !== c.udt) mismatches.push(`${m.table}.${c.column}: TYPE want=${c.udt} got=${a.udt_name}`);
      // A Prisma list is non-optional in Prisma whatever the column nullability; a view column is always nullable.
      if (!c.list && m.kind === 'model' && (a.is_nullable === 'YES') !== c.nullable) {
        mismatches.push(`${m.table}.${c.column}: NULLABILITY want=${c.nullable ? 'NULL' : 'NOT NULL'} got=${a.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}`);
      }
      if (c.args && !c.list && a.udt_name === c.udt) {
        const want = c.args.replace(/\s/g, '');
        const have = ['VarChar', 'Char'].includes(c.native) ? `${a.character_maximum_length}`
          : c.native === 'Decimal' ? `${a.numeric_precision},${a.numeric_scale}`
          : ['Timestamptz', 'Timestamp', 'Time', 'Timetz'].includes(c.native) ? `${a.datetime_precision}` : want;
        if (have !== want) mismatches.push(`${m.table}.${c.column}: TYPMOD want=${c.native}(${want}) got=${have}`);
      }
    }
  }
  return { mismatches: mismatches.sort(), columns };
}
