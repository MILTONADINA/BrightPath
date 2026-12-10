import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from './safe-sql-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Whitelist of `table -> jsonb column(s)` an atomic merge may target. Table and
 * column names are SQL identifiers (they cannot be bound as parameters), so they
 * are validated against this fixed map before interpolation — a caller can never
 * inject an arbitrary identifier. Every listed table has `id uuid`,
 * `tenant_id uuid`, `updated_at`, and the named jsonb column.
 */
const MERGEABLE: Record<string, readonly string[]> = {
  organizations: ['settings'],
  communication_settings: ['settings'],
  tenant_settings: ['settings'],
};

export interface JsonbMergeParams {
  table: string;
  column: string;
  id: string;
  tenantId: string;
  /** Mandatory for shared tenant_settings rows; never an arbitrary row kind. */
  settingCategory?: string;
  /** Top-level keys shallow-merged (jsonb `||`) into the current column value. */
  patch: Record<string, unknown>;
  /**
   * Keys within `patch` whose object value is SHALLOW-merged into the EXISTING
   * nested object (`jsonb_set` + `||`) instead of wholesale-replaced. Lets a
   * partial nested patch (e.g. `preferences`) preserve untouched nested keys,
   * still in one atomic statement.
   */
  deepMergeKeys?: readonly string[];
}

/**
 * Atomically merge `patch` into a tenant-scoped jsonb column in a SINGLE
 * `UPDATE`, touching only the changed sub-keys.
 *
 * Previously each writer did an unsynchronized read-modify-write of the whole
 * column (findFirst -> mutate one sub-key in JS -> update({ col: wholeBlob })).
 * Because Prisma emits `SET col = $fullBlob`, two concurrent saves to DIFFERENT
 * sub-keys clobbered each other and one write was silently lost. Merging with
 * the jsonb concat operator (`||`, right operand wins per key) against the
 * CURRENT column value preserves keys the caller did not touch.
 *
 * @returns rows affected (0 when no row matches id + tenant_id).
 *
 * Accepts either the root PrismaService or a `$transaction` client (R75) — only
 * `$executeRaw` is used, so an in-transaction caller can merge atomically
 * alongside its other writes instead of falling back to a read-modify-write.
 */
export async function mergeJsonbColumn(
  prisma: Pick<PrismaService, '$executeRaw'>,
  params: JsonbMergeParams,
): Promise<number> {
  const { table, column, id, tenantId, patch, deepMergeKeys = [] } = params;
  if (table === 'tenant_settings' && !params.settingCategory)
    throw new Error('A tenant_settings merge requires its setting category');
  const allowed = Object.hasOwn(MERGEABLE, table)
    ? MERGEABLE[table]
    : undefined;
  if (!allowed || !allowed.includes(column)) {
    throw new Error(`Illegal jsonb merge target: ${table}.${column}`);
  }
  const deep = new Set(deepMergeKeys);
  const topLevel: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (!deep.has(k)) topLevel[k] = v;
  }

  const tableSql = Prisma.raw(
    `"${assertSafeIdentifier(table, 'jsonb merge table', {
      allowed: Object.keys(MERGEABLE),
    })}"`,
  );
  const columnSql = Prisma.raw(
    `"${assertSafeIdentifier(column, 'jsonb merge column', { allowed })}"`,
  );
  let expr = Prisma.sql`COALESCE(${columnSql}, '{}'::jsonb) || ${JSON.stringify(
    topLevel,
  )}::jsonb`;
  // `key` is bound as a parameter inside ARRAY[...] / `->`, never interpolated,
  // so nested keys are injection-safe without a whitelist.
  for (const key of deepMergeKeys) {
    const nested = patch[key];
    if (nested === undefined) continue;
    expr = Prisma.sql`jsonb_set(${expr}, ARRAY[${key}]::text[], COALESCE(${columnSql} -> ${key}, '{}'::jsonb) || ${JSON.stringify(
      nested,
    )}::jsonb, true)`;
  }

  return prisma.$executeRaw(Prisma.sql`
    UPDATE ${tableSql}
    SET ${columnSql} = ${expr},
        updated_at = now()
    WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
    ${table === 'tenant_settings' ? Prisma.sql`AND setting_category = ${params.settingCategory}` : Prisma.empty}
  `);
}
