import type { Prisma } from '@prisma/client';

export interface OwnedReservation {
  path: string;
  tenant_id: string;
  organization_id: string | null;
  consumed_at: Date | null;
  expires_at: Date;
}

function field(actual: string | null, condition: unknown): boolean {
  if (condition === undefined) return true;
  if (condition === null || typeof condition === 'string')
    return actual === condition;
  if (
    typeof condition === 'object' &&
    'in' in condition &&
    Array.isArray(condition.in)
  )
    return condition.in.includes(actual);
  throw new Error('Unsupported reservation predicate');
}

function matches(
  row: OwnedReservation,
  where: Prisma.file_upload_intentsWhereInput,
): boolean {
  const {
    path,
    tenant_id,
    organization_id,
    consumed_at,
    expires_at,
    OR,
    ...rest
  } = where;
  if (Object.keys(rest).length)
    throw new Error('Unsupported reservation field');
  if (
    consumed_at !== undefined &&
    (typeof consumed_at !== 'object' ||
      consumed_at === null ||
      !('not' in consumed_at) ||
      consumed_at.not !== null)
  )
    throw new Error('Unsupported confirmation predicate');
  if (
    expires_at !== undefined &&
    (typeof expires_at !== 'object' ||
      expires_at === null ||
      !('gt' in expires_at) ||
      !(expires_at.gt instanceof Date))
  )
    throw new Error('Unsupported expiry predicate');
  return (
    field(row.path, path) &&
    field(row.tenant_id, tenant_id) &&
    field(row.organization_id, organization_id) &&
    (consumed_at === undefined || row.consumed_at !== null) &&
    (expires_at === undefined ||
      (typeof expires_at === 'object' &&
        'gt' in expires_at &&
        expires_at.gt instanceof Date &&
        row.expires_at > expires_at.gt)) &&
    (OR === undefined || OR.some((branch) => matches(row, branch)))
  );
}

export function reservationReader(rows: OwnedReservation[]) {
  return jest.fn(({ where }: { where: Prisma.file_upload_intentsWhereInput }) =>
    Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
  );
}
