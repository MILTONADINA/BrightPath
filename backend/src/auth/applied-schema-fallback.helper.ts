/**
 * INV-CONTRACT-008 — shipped code may depend only on the APPLIED schema.
 *
 * 43 migrations under `supabase/migrations/` are written but NOT applied to
 * production. `backend/prisma/schema.prisma` describes the DESIRED schema, so
 * the generated Prisma client happily emits SQL naming relations and columns
 * the live database does not have. Postgres answers `42P01` (undefined table)
 * or `42703` (undefined column) and Prisma surfaces `P2021` / `P2022`; every
 * caller of such a path is dead in production however green its tests are.
 *
 * These predicates let a code path detect that exact, deterministic condition
 * and run an applied-schema equivalent instead. They are DELIBERATELY narrow:
 * only a missing relation/column matches, so a genuine outage (connection
 * refused, permission denied, constraint violation) still propagates and the
 * caller still fails closed. Once the migration is applied the primary path
 * simply stops throwing and the fallback goes cold — no flag to flip.
 */

function candidateMessages(error: unknown): string[] {
  if (!error || typeof error !== 'object') return [];
  const record = error as {
    message?: unknown;
    meta?: { message?: unknown; code?: unknown; cause?: unknown };
  };
  const parts = [record.message, record.meta?.message, record.meta?.cause];
  return parts.filter((part): part is string => typeof part === 'string');
}

function prismaCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

function pgCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const meta = (error as { meta?: { code?: unknown } }).meta;
  const code = meta?.code;
  return typeof code === 'string' ? code : undefined;
}

/** `P2021` / SQLSTATE 42P01 — the table this query names does not exist. */
export function isMissingRelationError(error: unknown): boolean {
  if (prismaCode(error) === 'P2021') return true;
  if (pgCode(error) === '42P01') return true;
  return candidateMessages(error).some(
    (message) =>
      message.includes('42P01') ||
      /relation "[^"]+" does not exist/i.test(message) ||
      /table `[^`]+` does not exist/i.test(message),
  );
}

/** `P2022` / SQLSTATE 42703 — a column this query names does not exist. */
export function isMissingColumnError(error: unknown): boolean {
  if (prismaCode(error) === 'P2022') return true;
  if (pgCode(error) === '42703') return true;
  return candidateMessages(error).some(
    (message) =>
      message.includes('42703') ||
      /column "[^"]+" does not exist/i.test(message) ||
      /column [\w.`"]+ does not exist/i.test(message),
  );
}
