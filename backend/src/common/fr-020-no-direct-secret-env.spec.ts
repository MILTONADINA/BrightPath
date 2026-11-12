/**
 * Feature 80 FR-020 (INV-SEC-005): server secrets are read through the
 * validated configuration (backend/src/config/validated-secrets.ts), never
 * straight from process.env. This static scan reads every non-spec .ts file
 * under backend/src and fails when one reads process.env for a secret named
 * in the reviewed secret inventory, outside backend/src/config/ and the app
 * env validation file.
 *
 * KNOWN_DIRECT_READS is a ratchet of pre-existing call sites that this row
 * did not migrate (recorded as an FR-020 open question). It must only
 * shrink: a new direct read fails, and a migrated entry left in the list
 * also fails so the list stays exact.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { SECRET_INVENTORY } from './secret-inventory';

const SRC = join(__dirname, '..');

const EXEMPT = (rel: string): boolean =>
  rel.startsWith(`config${sep}`) || rel === 'app-env-validation.ts';

/** `<file relative to backend/src>::<SECRET>` -> why it is still direct. */
const KNOWN_DIRECT_READS: Readonly<Record<string, string>> = Object.freeze({
  'auth/supabase-token-verification.helper.ts::SUPABASE_JWT_SECRET':
    'Legacy HS256 dual-validation window (FR-009); secret not in SERVER_SECRET_RULES yet',
  'auth/auth.module.ts::SUPABASE_SERVICE_ROLE_KEY':
    'Supabase admin client factory; pre-dates the validated accessor',
  'prisma/prisma.service.ts::DATABASE_URL':
    'Prisma connection string; DATABASE_URL not in SERVER_SECRET_RULES yet',
  'platform/platform-audit-jobs.service.ts::SUPABASE_SERVICE_ROLE_KEY':
    'Audit job Supabase client; pre-dates the validated accessor',
  'common/guards/service-role-bearer.guard.ts::SUPABASE_SERVICE_ROLE_KEY':
    'Service-role bearer comparison; pre-dates the validated accessor',
  'queues/processors/report.processor.ts::SUPABASE_SERVICE_ROLE_KEY':
    'Report processor Supabase client; pre-dates the validated accessor',
});

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.ts') && !name.endsWith('.spec.ts') && !name.endsWith('.d.ts'))
      out.push(full);
  }
  return out;
}

function directReads(text: string, secret: string): boolean {
  const dotted = new RegExp(`process\\.env\\.${secret}\\b`);
  const indexed = new RegExp(`process\\.env\\[\\s*['"\`]${secret}['"\`]\\s*\\]`);
  const destructured = new RegExp(
    `\\{[^}]*\\b${secret}\\b[^}]*\\}\\s*=\\s*process\\.env\\b`,
  );
  return dotted.test(text) || indexed.test(text) || destructured.test(text);
}

function findDirectReads(): string[] {
  const secrets = SECRET_INVENTORY.map((e) => e.name);
  const found: string[] = [];
  for (const file of walk(SRC)) {
    const rel = relative(SRC, file);
    if (EXEMPT(rel)) continue;
    const text = readFileSync(file, 'utf8');
    for (const secret of secrets)
      if (directReads(text, secret)) found.push(`${rel.split(sep).join('/')}::${secret}`);
  }
  return found.sort();
}

describe('FR-020 no direct process.env reads of inventoried secrets', () => {
  const found = findDirectReads();

  it('scans the real inventory', () => {
    expect(SECRET_INVENTORY.map((e) => e.name)).toEqual(
      expect.arrayContaining(['ENCRYPTION_KEY', 'SUPABASE_SERVICE_ROLE_KEY']),
    );
  });

  it('EncryptionService and the identity invitation helper use validated-secrets', () => {
    expect(found).not.toContain('common/encryption.service.ts::ENCRYPTION_KEY');
    expect(found).not.toContain('identity/identity-invitation-token.helper.ts::ENCRYPTION_KEY');
    for (const rel of [
      'common/encryption.service.ts',
      'identity/identity-invitation-token.helper.ts',
    ])
      expect(readFileSync(join(SRC, rel), 'utf8')).toContain("validatedSecret('ENCRYPTION_KEY')");
  });

  it('no file outside config/ reads ENCRYPTION_KEY from process.env', () => {
    expect(found.filter((f) => f.endsWith('::ENCRYPTION_KEY'))).toEqual([]);
  });

  it('every direct read is a recorded, still-present pre-existing call site', () => {
    expect(found).toEqual(Object.keys(KNOWN_DIRECT_READS).sort());
  });

  it('detects the read shapes it claims to detect', () => {
    expect(directReads('const k = process.env.ENCRYPTION_KEY;', 'ENCRYPTION_KEY')).toBe(true);
    expect(directReads("process.env['ENCRYPTION_KEY']", 'ENCRYPTION_KEY')).toBe(true);
    expect(directReads('const { ENCRYPTION_KEY } = process.env;', 'ENCRYPTION_KEY')).toBe(true);
    expect(directReads("validatedSecret('ENCRYPTION_KEY')", 'ENCRYPTION_KEY')).toBe(false);
  });
});
