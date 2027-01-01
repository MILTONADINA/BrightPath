import type { restricted_funds } from '@prisma/client';
import type { RestrictedFundView } from './dto/restricted-fund.dto';

/** What a reader of a restricted fund sees; the lifecycle service answers it. */
export const fundView = (row: restricted_funds): RestrictedFundView => ({
  id: row.id,
  name: row.name ?? row.purpose_ref,
  purpose_ref: row.purpose_ref,
  currency: row.currency,
  status: row.status,
  version: row.version,
  created_by: row.created_by,
  approved_by: row.approved_by,
  approved_at: row.approved_at?.toISOString() ?? null,
  closed_at: row.closed_at?.toISOString() ?? null,
});
