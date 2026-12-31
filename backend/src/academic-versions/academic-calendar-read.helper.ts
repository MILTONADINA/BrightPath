import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  ACADEMIC_VERSION_PAGE_MAX,
  fromDbDate,
} from './academic-version-common.helper';
import type { RecordBoundaryCalendarListQueryDto } from './dto/record-boundary-calendar.dto';

type Db = PrismaService | Prisma.TransactionClient;

export const CALENDAR_SELECT = {
  id: true,
  academic_year_id: true,
  version_no: true,
  status: true,
  published_at: true,
  intent_id: true,
  intent_digest: true,
  publish_intent_id: true,
} as const;

export interface CalendarRow {
  id: string;
  academic_year_id: string;
  version_no: number;
  status: string;
  published_at: Date | null;
  intent_id: string | null;
  intent_digest: string | null;
  publish_intent_id: string | null;
}

export interface CalendarView {
  id: string;
  academic_year_id: string;
  version_no: number;
  status: string;
  published_at: string | null;
  terms: {
    term_no: number;
    label: string;
    starts_on: string;
    ends_on: string;
  }[];
}

/** One calendar version of this school with its terms; null when absent here. */
export async function loadCalendarView(
  db: Db,
  tenantId: string,
  organizationId: string,
  where: { id: string } | { intent_id: string },
): Promise<{ row: CalendarRow; view: CalendarView } | null> {
  const row = await db.academic_calendar_versions.findFirst({
    where: { ...where, tenant_id: tenantId, organization_id: organizationId },
    select: CALENDAR_SELECT,
  });
  if (!row) return null;
  const terms = await calendarTerms(db, tenantId, organizationId, [row.id]);
  return { row, view: toCalendarView(row, terms.get(row.id) ?? []) };
}

async function calendarTerms(
  db: Db,
  tenantId: string,
  organizationId: string,
  versionIds: string[],
): Promise<Map<string, CalendarView['terms']>> {
  const rows = await db.academic_calendar_terms.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      version_id: { in: versionIds },
    },
    select: {
      version_id: true,
      term_no: true,
      label: true,
      starts_on: true,
      ends_on: true,
    },
    orderBy: [{ version_id: 'asc' }, { term_no: 'asc' }],
    // At most 12 terms per version (DTO bound) and at most one page of versions.
    take: versionIds.length * 12,
  });
  const byVersion = new Map<string, CalendarView['terms']>();
  for (const term of rows) {
    const list = byVersion.get(term.version_id) ?? [];
    list.push({
      term_no: term.term_no,
      label: term.label,
      starts_on: fromDbDate(term.starts_on),
      ends_on: fromDbDate(term.ends_on),
    });
    byVersion.set(term.version_id, list);
  }
  return byVersion;
}

export function toCalendarView(
  row: CalendarRow,
  terms: CalendarView['terms'],
): CalendarView {
  return {
    id: row.id,
    academic_year_id: row.academic_year_id,
    version_no: row.version_no,
    status: row.status,
    published_at: row.published_at ? row.published_at.toISOString() : null,
    terms,
  };
}

/** Full version history of one academic year at this school, newest first. */
export async function listCalendarViews(
  db: Db,
  tenantId: string,
  organizationId: string,
  query: RecordBoundaryCalendarListQueryDto,
): Promise<{
  pagination: 'LIVE_KEYSET';
  data: CalendarView[];
  meta: { limit: number; hasMore: boolean };
}> {
  const limit = Math.min(query.limit ?? 50, ACADEMIC_VERSION_PAGE_MAX);
  const rows = await db.academic_calendar_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      academic_year_id: query.academic_year_id,
      ...(query.before_version_no
        ? { version_no: { lt: query.before_version_no } }
        : {}),
    },
    select: CALENDAR_SELECT,
    orderBy: { version_no: 'desc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const terms = await calendarTerms(
    db,
    tenantId,
    organizationId,
    page.map((r) => r.id),
  );
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: page.map((r) => toCalendarView(r, terms.get(r.id) ?? [])),
    meta: { limit, hasMore },
  };
}
