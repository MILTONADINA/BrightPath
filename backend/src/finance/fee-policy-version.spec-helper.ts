/**
 * Test-only fixture for US-19.2 / O-19-1 (feature 19): invoices issue only
 * from a PUBLISHED fee-policy version of one school whose frozen lines cover
 * exactly the selected fees. This mock answers the
 * `fee_policy_versions.findMany` read `resolveFrozenFeeVersion` makes and
 * honours its tenant, academic-year, status and school-scope predicates, so a
 * draft, a foreign school or another year never matches.
 */
export interface PublishedFeeVersionFixture {
  id?: string;
  policyId?: string;
  tenantId?: string;
  organizationId?: string;
  academicYearId?: string;
  currency?: string;
  status?: 'published' | 'draft';
  cohortGradeLevelId?: string | null;
  frequency?: 'annual' | 'per_term';
  lines: Array<{ feeStructureId: string; name: string; amount: string }>;
}

interface VersionWhere {
  tenant_id?: string;
  academic_year_id?: string;
  status?: string;
  organization_id?: { in?: string[]; not?: null };
  fee_structure_ids?: { hasEvery?: string[] };
}

export function publishedFeeVersionRow(v: PublishedFeeVersionFixture) {
  return {
    id: v.id ?? 'fpv-1',
    policy_id: v.policyId ?? 'policy-1',
    version_no: 1,
    tenant_id: v.tenantId ?? 'tenant-1',
    organization_id: v.organizationId ?? 'school-1',
    academic_year_id: v.academicYearId ?? 'year-1',
    status: v.status ?? 'published',
    currency: v.currency ?? 'KES',
    cohort_all_grades: (v.cohortGradeLevelId ?? null) === null,
    cohort_grade_level_id: v.cohortGradeLevelId ?? null,
    fee_structure_ids: v.lines.map((l) => l.feeStructureId),
    fee_item_ids: [] as string[],
    lines: v.lines.map((l) => ({
      fee_structure_id: l.feeStructureId,
      billing_frequency: v.frequency ?? 'per_term',
      name: l.name,
      amount: l.amount,
    })),
  };
}

export function publishedFeeVersions(
  ...versions: PublishedFeeVersionFixture[]
) {
  const rows = versions.map(publishedFeeVersionRow);
  return {
    fee_policy_versions: {
      findMany: jest.fn(({ where }: { where: VersionWhere }) =>
        Promise.resolve(
          rows.filter((row) => {
            if (where.tenant_id && row.tenant_id !== where.tenant_id)
              return false;
            if (
              where.academic_year_id &&
              row.academic_year_id !== where.academic_year_id
            ) {
              return false;
            }
            if (where.status && row.status !== where.status) return false;
            const org = where.organization_id;
            if (org?.in && !org.in.includes(row.organization_id)) return false;
            const every = where.fee_structure_ids?.hasEvery ?? [];
            return every.every((id) => row.fee_structure_ids.includes(id));
          }),
        ),
      ),
    },
  };
}
