import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { parseLocalDate, toDateOnly } from './academic-version-intent.helper';
import { CalendarTermDto } from './dto/calendar-version.dto';
import { pageWindow } from './academic-version-scope.helper';
import { ListCalendarVersionsQueryDto } from './dto/calendar-version.dto';
import { PrismaService } from '../prisma/prisma.service';

type Db = Prisma.TransactionClient;

/** Parse one term; refuses invalid local dates and an end before the start. */
export function validateCalendarTerm(term: CalendarTermDto) {
  const startsOn = parseLocalDate(term.starts_on);
  const endsOn = parseLocalDate(term.ends_on);
  if (!startsOn || !endsOn) {
    throw new BadRequestException('academic.invalid_local_date');
  }
  if (endsOn < startsOn) {
    throw new BadRequestException('academic.term_range_invalid');
  }
  return { term_no: term.term_no, label: term.label, startsOn, endsOn };
}

/**
 * One calendar version with its terms. Both reads carry the tenant and school
 * predicates; a version id from another school or tenant reads as not found.
 */
export async function loadCalendarVersion(
  db: Db,
  tenantId: string,
  organizationId: string,
  versionId: string,
) {
  const version = await db.academic_calendar_versions.findFirst({
    where: {
      id: versionId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: {
      id: true,
      organization_id: true,
      academic_year_id: true,
      version_no: true,
      status: true,
      created_at: true,
      published_at: true,
    },
  });
  if (!version) throw new NotFoundException('academic.calendar_not_found');
  const terms = await db.academic_calendar_terms.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      version_id: versionId,
    },
    orderBy: { term_no: 'asc' },
    select: { term_no: true, label: true, starts_on: true, ends_on: true },
  });
  return {
    id: version.id,
    organization_id: version.organization_id,
    academic_year_id: version.academic_year_id,
    version_no: version.version_no,
    status: version.status,
    created_at: version.created_at.toISOString(),
    published_at: version.published_at?.toISOString() ?? null,
    terms: terms.map((term) => ({
      term_no: term.term_no,
      label: term.label,
      starts_on: toDateOnly(term.starts_on),
      ends_on: toDateOnly(term.ends_on),
    })),
  };
}

/** Paginated calendar version history for one school year (no terms; max 100 per page). */
export async function listCalendarVersions(
  prisma: PrismaService,
  tenantId: string,
  query: ListCalendarVersionsQueryDto,
) {
  const where = {
    tenant_id: tenantId,
    organization_id: query.organization_id,
    academic_year_id: query.academic_year_id,
  };
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  const [rows, total] = await Promise.all([
    prisma.academic_calendar_versions.findMany({
      where,
      orderBy: { version_no: 'desc' },
      ...pageWindow(page, limit),
      select: {
        id: true,
        version_no: true,
        status: true,
        created_at: true,
        published_at: true,
      },
    }),
    prisma.academic_calendar_versions.count({ where }),
  ]);
  return {
    items: rows.map((row) => ({
      id: row.id,
      version_no: row.version_no,
      status: row.status,
      created_at: row.created_at.toISOString(),
      published_at: row.published_at?.toISOString() ?? null,
    })),
    total,
    page,
    limit,
  };
}
