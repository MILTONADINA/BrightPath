import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export interface RlsTableCheck {
  table: string;
  rlsEnabled: boolean;
  policyPresent: boolean;
  passed: boolean;
}

/**
 * Inspect the controls the diagnostic claims to report. Querying application
 * rows through Prisma cannot test RLS because the backend connects with the
 * service role (BYPASSRLS); PostgreSQL metadata is the deterministic source.
 */
export async function inspectRlsControls(
  prisma: Pick<PrismaService, '$queryRaw'>,
  tables: readonly string[],
): Promise<RlsTableCheck[]> {
  const rows = await prisma.$queryRaw<
    Array<{ table_name: string; rls_enabled: boolean; policy_present: boolean }>
  >(Prisma.sql`
    SELECT
      c.relname AS table_name,
      c.relrowsecurity AS rls_enabled,
      EXISTS (
        SELECT 1
        FROM pg_policies p
        WHERE p.schemaname = 'public'
          AND p.tablename = c.relname
      ) AS policy_present
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relname IN (${Prisma.join(tables)})
  `);
  const byTable = new Map(rows.map((row) => [row.table_name, row]));
  return tables.map((table) => {
    const row = byTable.get(table);
    const rlsEnabled = row?.rls_enabled === true;
    const policyPresent = row?.policy_present === true;
    return {
      table,
      rlsEnabled,
      policyPresent,
      passed: rlsEnabled && policyPresent,
    };
  });
}
