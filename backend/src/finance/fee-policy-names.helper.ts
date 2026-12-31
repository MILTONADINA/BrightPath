import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * B1229-AC6: the relations that name a fee version's academic year, grade level
 * and school. The year, grade and organization relations are composite-keyed on
 * tenant_id, so they cannot reach another tenant.
 */
export const FEE_POLICY_NAMES_INCLUDE = {
  academic_years: { select: { name: true } },
  grade_levels: { select: { name: true, organization_id: true } },
  organizations: {
    select: {
      name: true,
      schools: { select: { name: true, tenant_id: true } },
    },
  },
} as const;

type NamedRelations = {
  tenant_id: string;
  organization_id: string | null;
  academic_years?: { name: string } | null;
  grade_levels?: { name: string; organization_id: string | null } | null;
  organizations?: {
    name?: string;
    schools: { name: string; tenant_id: string } | null;
  } | null;
};

/**
 * Replaces the loaded relations with the three names. A name the caller may not
 * see, or that does not exist, is null. A grade level is named only when it is
 * tenant-wide, or of the version's own school and within the caller's schools;
 * the school hop is not tenant-keyed, so its tenant is checked here.
 */
export function withFeePolicyNames<Row extends NamedRelations>(
  row: Row,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  const { academic_years, grade_levels, organizations, ...version } = row;
  const school = organizations?.schools;
  return {
    ...version,
    academic_year_name: academic_years?.name ?? null,
    cohort_grade_level_name: isGradeVisible(grade_levels, row, scope)
      ? grade_levels.name
      : null,
    school_name:
      school?.tenant_id === tenantId
        ? school.name
        : !school &&
            row.tenant_id === tenantId &&
            row.organization_id &&
            scope?.organizationIds.includes(row.organization_id)
          ? (organizations?.name ?? null)
          : null,
  };
}

function isGradeVisible(
  grade: NamedRelations['grade_levels'],
  version: NamedRelations,
  scope: ActorOrganizationScope | undefined,
): grade is NonNullable<NamedRelations['grade_levels']> {
  if (!grade) return false;
  const school = grade.organization_id;
  if (!school) return true;
  if (version.organization_id && school !== version.organization_id) {
    return false;
  }
  return !scope || scope.tenantWide || scope.organizationIds.includes(school);
}
