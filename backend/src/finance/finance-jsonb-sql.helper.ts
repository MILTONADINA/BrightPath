import { Prisma } from '@prisma/client';

const EXACT_UUID = Prisma.raw(
  "'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'",
);
const EXACT_MONEY = Prisma.raw("'^(0|[1-9][0-9]*)[.][0-9]{2}$'");

/** Normalize an untrusted jsonb value before any array expansion. */
export function jsonbArrayOrEmpty(value: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN jsonb_typeof(${value}) = 'array' THEN ${value}
    ELSE '[]'::jsonb
  END`;
}

/** Normalize an untrusted jsonb value before object-key inspection. */
export function jsonbObjectOrEmpty(value: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN jsonb_typeof(${value}) = 'object' THEN ${value}
    ELSE '{}'::jsonb
  END`;
}

/**
 * Decode a canonical fixed-two-decimal jsonb scalar. The lexical test and cast
 * live in the same CASE branch, so PostgreSQL evaluation order cannot expose a
 * malformed scalar to `::numeric`.
 */
export function exactJsonMoneyOrNull(
  jsonValue: Prisma.Sql,
  textValue: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN jsonb_typeof(${jsonValue}) = 'string'
      AND COALESCE(${textValue}, '') ~ ${EXACT_MONEY}
    THEN (${textValue})::numeric
    ELSE NULL::numeric
  END`;
}

/** Decode a canonical UUID jsonb string without ever casting malformed text. */
export function exactJsonUuidOrNull(
  jsonValue: Prisma.Sql,
  textValue: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN jsonb_typeof(${jsonValue}) = 'string'
      AND COALESCE(${textValue}, '') ~ ${EXACT_UUID}
    THEN (${textValue})::uuid
    ELSE NULL::uuid
  END`;
}
