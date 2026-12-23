import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  TertiaryAttendanceScope,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';
import type { OfferingFacts } from './tertiary-attendance-session-version.helper';

interface SourceFacts {
  starts_at: Date;
  ends_at: Date;
  timezone: string;
  calendar_id: string;
  version_no: number;
}

/** Explicit linkage only. No guessed relation between school terms and tertiary periods. */
export class PrismaTertiaryAttendanceSources implements Pick<
  TertiaryAttendanceStore,
  'offeringFacts' | 'currentTimetableVersion'
> {
  constructor(private readonly db: Pick<PrismaClient, '$queryRaw'>) {}

  /**
   * `hold` share-locks every mutable source row until the caller's transaction
   * ends. A successor source pin already waits: its offering foreign key needs
   * the offering row that the publication holds.
   */
  async offeringFacts(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    periodId: string,
    hold = false,
  ): Promise<OfferingFacts | null> {
    const lock = hold ? Prisma.sql`FOR SHARE OF p, c, ptr, v` : Prisma.empty;
    // Select the exact latest pin BEFORE checking validity; never fall back to an
    // older link when its successor is unavailable. One statement, one snapshot.
    const rows = await this.db.$queryRaw<SourceFacts[]>(Prisma.sql`
      WITH source AS (
        SELECT s.* FROM public.course_attendance_source_pins s
        WHERE s.tenant_id = ${scope.tenantId}::uuid
          AND s.organization_id = ${scope.organizationId}::uuid
          AND s.offering_id = ${offeringId}::uuid AND s.period_id = ${periodId}::uuid
        ORDER BY s.version DESC LIMIT 1
      )
      SELECT p.start_date::timestamp AT TIME ZONE p.timezone AS starts_at,
        (p.end_date + 1)::timestamp AT TIME ZONE p.timezone AS ends_at,
        p.timezone, c.id AS calendar_id, v.version_no
      FROM source s
      JOIN public.course_offerings o ON o.tenant_id = s.tenant_id
        AND o.organization_id = s.organization_id AND o.id = s.offering_id
      JOIN public.tertiary_academic_period_versions p ON p.tenant_id = s.tenant_id
        AND p.organization_id = s.organization_id AND p.id = s.period_id
      JOIN public.academic_calendar_versions c ON c.tenant_id = s.tenant_id
        AND c.organization_id = s.organization_id AND c.id = s.calendar_version_id
        AND c.academic_year_id = o.academic_year_id AND c.status = 'published'
      JOIN public.terms t ON t.tenant_id = s.tenant_id AND t.id = s.timetable_period_id
        AND t.academic_year_id = o.academic_year_id
      JOIN public.timetable_publication_pointer ptr ON ptr.tenant_id = s.tenant_id
        AND ptr.organization_id = s.organization_id AND ptr.period_id = s.timetable_period_id
      JOIN public.timetable_versions v ON v.tenant_id = s.tenant_id
        AND v.organization_id = s.organization_id AND v.id = ptr.version_id
        AND v.period_id = ptr.period_id AND v.state = 'published'
        AND v.school_timezone = p.timezone AND v.version_no > 0
      ${lock}
    `);
    const row = rows[0];
    return row
      ? {
          offeringId,
          periodId,
          periodStartIso: row.starts_at.toISOString(),
          periodEndIso: row.ends_at.toISOString(),
          timetableVersion: row.version_no,
          timezone: row.timezone,
          calendarVersion: row.calendar_id,
        }
      : null;
  }

  async currentTimetableVersion(
    scope: TertiaryAttendanceScope,
    offeringId: string,
    periodId: string,
  ): Promise<number | null> {
    return (
      (await this.offeringFacts(scope, offeringId, periodId))
        ?.timetableVersion ?? null
    );
  }
}
