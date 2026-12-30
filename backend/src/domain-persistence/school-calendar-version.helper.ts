import {
  calendarVersionFor,
  readCivilDate,
  type CalendarVersion,
} from '../common/graph-domain-persistence-policy-helper';

/**
 * FR-012 / FR-005 (feature 14, BP-TENANT-CONFIG-VERSION-001,
 * BP-BLUEPRINT-0033-001): versioned school calendar resolution.
 *
 * Pure helper: it never queries the database. The caller (tenant-config
 * version reads) loads the candidate rows with explicit tenant_id AND
 * organization_id predicates; this helper re-checks that scope defensively,
 * refuses to resolve anything when tenant or school scope is missing, and
 * returns the version effective on the requested civil day so a historical
 * date keeps the calendar version that applied then (a later version never
 * rewrites history).
 *
 * No school-calendar table exists and feature 14 names none, so this helper
 * consumes rows of whatever versioned source is later approved (today the
 * shape matches tenant_config_versions rows); no migration is created here.
 */

export interface SchoolCalendarVersionRow {
  tenant_id: string;
  organization_id: string;
  version: number;
  /** Civil date the version starts applying (Prisma @db.Date or YYYY-MM-DD). */
  effective_from: Date | string;
}

export interface SchoolCalendarScope {
  tenantId: string | null | undefined;
  organizationId: string | null | undefined;
}

export interface ResolvedSchoolCalendarVersion {
  version: number;
  effective_from: string;
}

/** Normalise a @db.Date (UTC midnight) or a civil string to YYYY-MM-DD. */
export function civilDayOf(value: Date | string): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new Error('not a civil date');
    // @db.Date is materialised at UTC midnight; never use local getters.
    return value.toISOString().slice(0, 10);
  }
  return readCivilDate(value, 0);
}

/** Rows for exactly this tenant + school, as CalendarVersion values. */
export function scopedCalendarVersions(
  scope: SchoolCalendarScope,
  rows: readonly SchoolCalendarVersionRow[],
): CalendarVersion[] {
  if (!scope.tenantId || !scope.organizationId) return [];
  return rows
    .filter(
      (row) =>
        row.tenant_id === scope.tenantId &&
        row.organization_id === scope.organizationId &&
        Number.isInteger(row.version) &&
        row.version >= 1,
    )
    .map((row) => ({
      version: row.version,
      effectiveFrom: civilDayOf(row.effective_from),
    }));
}

/**
 * The school calendar version effective on `civilDay` for this tenant and
 * school; null when scope is missing or no version had started by then.
 */
export function resolveSchoolCalendarVersion(
  scope: SchoolCalendarScope,
  civilDay: Date | string,
  rows: readonly SchoolCalendarVersionRow[],
): ResolvedSchoolCalendarVersion | null {
  if (!scope.tenantId || !scope.organizationId) return null;
  const day = civilDayOf(civilDay);
  const effective = calendarVersionFor(
    scopedCalendarVersions(scope, rows),
    day,
  );
  return effective
    ? { version: effective.version, effective_from: effective.effectiveFrom }
    : null;
}
