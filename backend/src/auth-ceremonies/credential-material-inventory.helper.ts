import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-002 / FR-012 (BP-BLUEPRINT-0042, -0143, -0144): inventory of the legacy
 * BrightPath credential material quarantined by migration
 * `*_05_credential_column_quarantine.sql`.
 *
 * Reports ONLY whether each column exists and how many rows hold a non-null
 * value. It never selects, returns, logs or hashes a value. The SQL is static:
 * every table and column identifier below is a compile-time constant.
 *
 * OPEN (FR-002/FR-012): physical removal of these columns and tables needs a
 * restore rehearsal (backup + replay proof) and an owner decision. Until then
 * they stay quarantined: no anon/authenticated privilege and no application
 * write path (the legacy BrightPath MFA write routes are denied by
 * LegacyCredentialWriteGuard).
 */
export const QUARANTINED_CREDENTIAL_COLUMNS = [
  { table: 'users', column: 'password_hash' },
  { table: 'users', column: 'two_factor_secret' },
  { table: 'user_2fa', column: 'secret' },
  { table: 'user_2fa', column: 'backup_codes' },
  { table: 'user_mfa', column: 'secret_encrypted' },
  { table: 'user_mfa', column: 'backup_codes_encrypted' },
  { table: 'backup_codes', column: 'code_hash' },
  { table: 'mfa_backup_codes', column: 'code_hash' },
] as const;

export interface CredentialMaterialEntry {
  table: string;
  column: string;
  present: boolean;
  /** Rows with a non-null value; null when the column is absent. */
  populatedRows: number | null;
}

type Db = Pick<PrismaService, '$queryRaw'>;

/** Static count statements, one per quarantined column (no dynamic SQL). */
const COUNT_SQL: Record<string, Prisma.Sql> = {
  'users.password_hash': Prisma.sql`SELECT count(*)::int AS n FROM public.users WHERE password_hash IS NOT NULL`,
  'users.two_factor_secret': Prisma.sql`SELECT count(*)::int AS n FROM public.users WHERE two_factor_secret IS NOT NULL`,
  'user_2fa.secret': Prisma.sql`SELECT count(*)::int AS n FROM public.user_2fa WHERE secret IS NOT NULL`,
  'user_2fa.backup_codes': Prisma.sql`SELECT count(*)::int AS n FROM public.user_2fa WHERE coalesce(cardinality(backup_codes), 0) > 0`,
  'user_mfa.secret_encrypted': Prisma.sql`SELECT count(*)::int AS n FROM public.user_mfa WHERE secret_encrypted IS NOT NULL`,
  'user_mfa.backup_codes_encrypted': Prisma.sql`SELECT count(*)::int AS n FROM public.user_mfa WHERE backup_codes_encrypted IS NOT NULL`,
  'backup_codes.code_hash': Prisma.sql`SELECT count(*)::int AS n FROM public.backup_codes WHERE code_hash IS NOT NULL`,
  'mfa_backup_codes.code_hash': Prisma.sql`SELECT count(*)::int AS n FROM public.mfa_backup_codes WHERE code_hash IS NOT NULL`,
};

export async function inventoryCredentialMaterial(
  db: Db,
): Promise<CredentialMaterialEntry[]> {
  const present = await db.$queryRaw<
    Array<{ table_name: string; column_name: string }>
  >(Prisma.sql`
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN ('users', 'user_2fa', 'user_mfa', 'backup_codes', 'mfa_backup_codes')
      AND column_name IN ('password_hash', 'two_factor_secret', 'secret', 'backup_codes',
                          'secret_encrypted', 'backup_codes_encrypted', 'code_hash')`);
  const found = new Set(present.map((r) => `${r.table_name}.${r.column_name}`));
  const entries: CredentialMaterialEntry[] = [];
  for (const { table, column } of QUARANTINED_CREDENTIAL_COLUMNS) {
    const id = `${table}.${column}`;
    if (!found.has(id)) {
      entries.push({ table, column, present: false, populatedRows: null });
      continue;
    }
    const rows = await db.$queryRaw<Array<{ n: number }>>(COUNT_SQL[id]);
    entries.push({
      table,
      column,
      present: true,
      populatedRows: Number(rows?.[0]?.n ?? 0),
    });
  }
  return entries;
}
