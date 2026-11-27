import { PrismaService } from '../../prisma/prisma.service';
import { resolveJourneyScope, scopeWhere } from './asj-context.helper';
import { parseAsOf } from './asj-reports.helper';
import { assertReportFieldsAuthorized } from './asj-reports-identity.helper';
import type { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';

export const REGISTER_SELECT = {
  id: true,
  asset_code: true,
  asset_name: true,
  asset_category_id: true,
  status: true,
  condition: true,
  purchase_date: true,
  purchase_price: true,
  purchase_currency: true,
  custody_version: true,
  created_at: true,
} as const;

/** The FR-010 as-of cohort shared by the register and valuation reports. */
export async function reportCohort(
  prisma: PrismaService,
  actorId: string,
  query: AssetJourneyReportQueryDto,
) {
  // Identity fields deny before any read (US-58.5); never stripped silently.
  assertReportFieldsAuthorized(query.fields);
  const scope = await resolveJourneyScope(
    prisma,
    actorId,
    'asset.report.view',
    query.organizationId,
  );
  const asOf = parseAsOf(query.asOf, new Date());
  const where = {
    ...scopeWhere(scope),
    // Acquired on or before asOf; disposed and lost assets are kept.
    OR: [
      { purchase_date: { lte: asOf } },
      { purchase_date: null, created_at: { lte: asOf } },
    ],
    ...(query.categoryId ? { asset_category_id: query.categoryId } : {}),
  };
  return { scope, asOf, where };
}
