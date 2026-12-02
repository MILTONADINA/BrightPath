import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { EnrolmentTx } from './enrolment-create-helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

/** One refusal for a missing, archived, ended or otherwise non-admitting period. */
export function periodNotOpen() {
  return new ConflictException({
    code: 'ENROLMENT_PERIOD_NOT_OPEN',
    message: 'The target academic period no longer admits enrolment',
  });
}

/** Calendar versions have publication states, not period lifecycle states. */
export async function assertCalendarPeriodOpen(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  calendarVersionId: string,
): Promise<void> {
  const calendar = await tx.academic_calendar_versions.findFirst({
    where: {
      id: calendarVersionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { academic_year_id: true },
  });
  if (!calendar) throw periodNotOpen();
  await assertAcademicYearOpen(
    tx,
    tenantId,
    organizationId,
    calendar.academic_year_id,
  );
}

/** Q15 policy v1: active and not past its inclusive tenant-local end_date.
 * academic_years is tenant-wide (no organization_id); the school and calendar
 * are independently scoped. Read inside the effect transaction, never validate-only.
 */
export async function assertAcademicYearOpen(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  academicYearId: string,
): Promise<void> {
  const school = await tx.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw periodNotOpen();
  // Hold lifecycle/date updates behind this effect until the transaction ends.
  await tx.$executeRaw(Prisma.sql`
    SELECT id FROM public.academic_years
    WHERE id = ${academicYearId}::uuid AND tenant_id = ${tenantId}::uuid
    FOR SHARE
  `);
  const year = await tx.academic_years.findFirst({
    where: { id: academicYearId, tenant_id: tenantId },
    select: { status: true, end_date: true },
  });
  if (!year || year.status !== 'active') {
    throw periodNotOpen();
  }
  const today = await resolveTenantLocalDate(tx, tenantId);
  if (year.end_date.toISOString().slice(0, 10) < today) throw periodNotOpen();
}
