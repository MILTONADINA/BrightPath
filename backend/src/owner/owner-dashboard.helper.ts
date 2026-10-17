/**
 * R67: collapse a school list to one row per organization.
 *
 * students / staff / invoices all carry only organization_id (no school FK), so
 * their grouped aggregates are org-wide. Emitting one row per school would
 * repeat the identical org total on every sibling school of a multi-school org
 * (900 students shown as 900+900+900), and null-org schools all share the null
 * bucket. Keeping the first school per organization_id yields one honest row per
 * org. Mirrors the seenOrgs dedup in owner-analytics getSchoolComparison.
 */
export function uniqueByOrganization<
  T extends { organization_id: string | null },
>(schools: T[]): T[] {
  const seen = new Set<string | null>();
  return schools.filter((school) => {
    if (seen.has(school.organization_id)) return false;
    seen.add(school.organization_id);
    return true;
  });
}

interface OwnerDashboardSchool {
  id: string;
  name: string;
  organization_id: string | null;
}

interface OwnerInvoiceSum {
  organization_id: string | null;
  _sum: {
    total_amount: Prisma.Decimal | number | bigint | string | null;
    amount_paid: Prisma.Decimal | number | bigint | string | null;
  };
}

/** Map exact organization-wide invoice sums to one honest rate per org. */
export function ownerCollectionRates(
  schools: OwnerDashboardSchool[],
  invoiceSums: OwnerInvoiceSum[],
) {
  const invoicesByOrg = new Map<
    string,
    { totalInvoiced: Prisma.Decimal; totalPaid: Prisma.Decimal }
  >();
  for (const row of invoiceSums) {
    const orgId = row.organization_id ?? '';
    invoicesByOrg.set(orgId, {
      totalInvoiced: analyticsMoneyDecimal(row._sum.total_amount),
      totalPaid: analyticsMoneyDecimal(row._sum.amount_paid),
    });
  }

  // Invoice collection rates are organization-wide as well.
  return uniqueByOrganization(schools).map((school) => {
    const orgData = invoicesByOrg.get(school.organization_id ?? '') ?? {
      totalInvoiced: new Prisma.Decimal(0),
      totalPaid: new Prisma.Decimal(0),
    };
    return {
      schoolId: school.id,
      schoolName: school.name,
      rate: exactCollectionRate(orgData.totalPaid, orgData.totalInvoiced),
    };
  });
}
import { Prisma } from '@prisma/client';
import {
  analyticsMoneyDecimal,
  exactCollectionRate,
} from '../analytics/analytics-finance-scope.helper';
