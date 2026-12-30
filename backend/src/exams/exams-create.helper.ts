import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import {
  assertSessionRefsInTenant,
  assertTimetableEntryRefsInTenant,
} from './exam-tenant-guard';
import {
  CreateExamSessionDto,
  CreateExamTimetableEntryDto,
} from './dto/exams.dto';
import { EXAM_SESSION_WRITE_ROLES } from './exam-session-policy.roles';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { examSessionScopeWhere } from './exams-scope.helper';

/**
 * Build + persist an exam session from the validated CreateExamSessionDto.
 *
 * Lives in its own file so ExamsSessionsService stays under the backend
 * god-file line limit. Two drift defences:
 *  - organization_id is a NOT-NULL FK the client must NOT supply — it is stamped
 *    from the caller's tenant (resolveTenantOrganizationId).
 *  - the write is an explicit typed allowlist (no `{ ...dto }` /
 *    `as unknown as Prisma` spread), so a DTO field that drifts from a real
 *    exam_sessions column fails tsc.
 */
export async function createExamSessionForTenant(
  prisma: PrismaService,
  dto: CreateExamSessionDto,
  tenantId: string,
  userId: string,
) {
  // R12-03: validate the client-supplied academic_year_id / term_id belong to
  // the caller's tenant before the write (Prisma bypasses RLS).
  await assertSessionRefsInTenant(prisma, tenantId, {
    academic_year_id: dto.academic_year_id,
    term_id: dto.term_id,
  });
  // Business-logic guard: reject a negative-duration session (end before start).
  // Mirror university-exams.helpers assertPeriodDates.
  if (new Date(dto.end_date) < new Date(dto.start_date)) {
    throw new BadRequestException('end_date must not be before start_date');
  }
  const organizationId = await resolveActorCapabilityOrganizationId(
    prisma,
    tenantId,
    userId,
    EXAM_SESSION_WRITE_ROLES,
  );
  // SEC-031 sweep / ADR-006: the shared actor resolver checks authority, not
  // school type. A group grant (including tenant-wide) cannot file a session.
  const school = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId, type: { not: 'group' } },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('Organization not found');
  const data: Prisma.exam_sessionsUncheckedCreateInput = {
    tenant_id: tenantId,
    organization_id: organizationId,
    academic_year_id: dto.academic_year_id,
    term_id: dto.term_id,
    name: dto.name,
    exam_type: dto.exam_type,
    // @db.Date columns reject a bare date-only string ("2026-03-25", the
    // documented/portal wire format) with PrismaClientValidationError → 500.
    // Coerce to a Date the @db.Date column accepts.
    start_date: new Date(dto.start_date),
    end_date: new Date(dto.end_date),
    status: dto.status ?? 'draft',
    created_by: userId,
  };
  return prisma.exam_sessions.create({ data });
}

/**
 * Build + persist an exam timetable entry from the validated DTO. tenant_id is
 * stamped server-side; the NOT-NULL columns are now required on the DTO so an
 * omitted value 400s cleanly instead of 500-ing at the DB. Explicit allowlist
 * keeps the entry write honest against future column drift.
 */
export async function createExamTimetableEntryForTenant(
  prisma: PrismaService,
  dto: CreateExamTimetableEntryDto,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  // R12-02: validate exam_session_id and subject_id against the caller's tenant
  // and (SEC-009) the session against the caller's school.
  await assertTimetableEntryRefsInTenant(
    prisma,
    tenantId,
    {
      exam_session_id: dto.exam_session_id,
      subject_id: dto.subject_id,
    },
    scope,
  );
  const session = await prisma.exam_sessions.findFirst({
    where: {
      id: dto.exam_session_id,
      tenant_id: tenantId,
      ...examSessionScopeWhere(scope),
    },
    select: { start_date: true, end_date: true },
  });
  if (!session) {
    // Defence in depth for a concurrent session removal after the FK guard.
    throw new BadRequestException('Exam session is no longer available');
  }
  const examDate = new Date(dto.exam_date);
  if (examDate < session.start_date || examDate > session.end_date) {
    throw new BadRequestException(
      'exam_date must fall within the exam session date range',
    );
  }
  // Business-logic guard: reject a negative-duration slot (end at/before start).
  // Mirror university-exams.helpers parseSlotTimes.
  const startTime = timeToDate(dto.start_time);
  const endTime = timeToDate(dto.end_time);
  if (endTime <= startTime) {
    throw new BadRequestException('end_time must be after start_time');
  }
  const derivedDuration = (endTime.getTime() - startTime.getTime()) / 60_000;
  if (!Number.isInteger(derivedDuration)) {
    throw new BadRequestException(
      'Exam duration must be a whole number of minutes',
    );
  }
  if (dto.duration_minutes !== derivedDuration) {
    throw new BadRequestException(
      'duration_minutes must match the start_time and end_time interval',
    );
  }
  const data: Prisma.exam_timetable_entriesUncheckedCreateInput = {
    tenant_id: tenantId,
    exam_session_id: dto.exam_session_id,
    subject_id: dto.subject_id,
    // @db.Date column: coerce the date-only wire string ("2026-03-28") to a
    // Date so Prisma does not 500 with PrismaClientValidationError.
    exam_date: examDate,
    start_time: startTime,
    end_time: endTime,
    duration_minutes: derivedDuration,
    venue: dto.venue,
  };
  return prisma.exam_timetable_entries.create({ data });
}

/**
 * exam_timetable_entries.start_time / end_time are @db.Time(6) columns. Prisma
 * maps a Time column through a JS Date whose date part is ignored, so coerce the
 * HH:MM wire value to a Date on a fixed epoch day (UTC) — the same shape the
 * Prisma client expects for a bare time-of-day.
 */
function timeToDate(value: string): Date {
  const full = /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  const date = new Date(`1970-01-01T${full}Z`);
  // Defence in depth: an out-of-range HH:MM (e.g. '25:99') yields an Invalid
  // Date, whose NaN getTime() would slip past the endTime<=startTime guard and
  // 500 at the @db.Time(6) column. Reject it as a clean 400 instead.
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Invalid time value');
  }
  return date;
}
