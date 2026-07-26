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
