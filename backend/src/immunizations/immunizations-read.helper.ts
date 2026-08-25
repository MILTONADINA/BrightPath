import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { healthOrganizationSql } from '../health/health-organization-scope.helper';

type ImmunizationRow = Prisma.immunization_recordsGetPayload<
  Record<string, never>
>;

function boundedLimit(limit = 100): number {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer from 1 to 100');
  }
  return limit;
}

export function immunizationResponse(row: ImmunizationRow) {
  const date = (value: Date | null) =>
    value?.toISOString().slice(0, 10) ?? null;
  return {
    ...row,
    administration_date: date(row.administration_date),
    next_dose_date: date(row.next_dose_date),
    created_at: row.created_at?.toISOString() ?? null,
    updated_at: row.updated_at?.toISOString() ?? null,
  };
}

export async function findStudentImmunizations(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  limitValue = 100,
  after?: string,
) {
  const limit = boundedLimit(limitValue);
  const where: Prisma.immunization_recordsWhereInput = {
    tenant_id: tenantId,
    student_id: studentId,
  };
  const cursor = decodeCreatedAtCursor(after);
  const [total, rows] = await Promise.all([
    prisma.immunization_records.count({ where }),
    prisma.immunization_records.findMany({
      where,
      orderBy: [{ administration_date: 'desc' }, { id: 'desc' }],
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return {
    success: true,
    data: page.data.map(immunizationResponse),
    meta: page.meta,
  };
}

interface DueCursor {
  date: string;
  id: string;
}

function isDueCursor(value: unknown): value is DueCursor & { version: 1 } {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === 1 &&
    typeof candidate.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(candidate.date) &&
    !Number.isNaN(new Date(`${candidate.date}T00:00:00Z`).getTime()) &&
    typeof candidate.id === 'string' &&
    candidate.id.length > 0
  );
}

function decodeDueCursor(after?: string): DueCursor | null {
  if (!after) return null;
  if (after.length > 2048)
    throw new BadRequestException('Invalid pagination cursor');
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(after, 'base64url').toString('utf8'),
    );
    if (!isDueCursor(parsed)) throw new Error();
    return { date: parsed.date, id: parsed.id };
  } catch {
    throw new BadRequestException('Invalid pagination cursor');
  }
}

function encodeDueCursor(row: { id: string; next_dose_date: Date | string }) {
  const date =
    row.next_dose_date instanceof Date
      ? row.next_dose_date.toISOString().slice(0, 10)
      : String(row.next_dose_date).slice(0, 10);
  return Buffer.from(JSON.stringify({ version: 1, date, id: row.id })).toString(
    'base64url',
  );
}

export async function findUpcomingImmunizations(
  prisma: PrismaService,
  tenantId: string,
  start: Date,
  end: Date,
  limitValue = 100,
  after?: string,
  scope?: ActorOrganizationScope,
) {
  const limit = boundedLimit(limitValue);
  const cursor = decodeDueCursor(after);
  const organizationClause = healthOrganizationSql(scope);
  const cursorClause = cursor
    ? Prisma.sql`AND (
        due.next_dose_date > ${new Date(`${cursor.date}T00:00:00Z`)}::date OR
        (due.next_dose_date = ${new Date(`${cursor.date}T00:00:00Z`)}::date
         AND due.id >= ${cursor.id}::uuid)
      )`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<
    {
      id: string;
      student_id: string;
      vaccine_name: string;
      next_dose_date: Date | string;
      total: bigint | number;
    }[]
  >(Prisma.sql`
    WITH latest AS (
      SELECT DISTINCT ON (r.student_id, lower(trim(r.vaccine_name)))
        r.id, r.student_id, r.vaccine_name, r.next_dose_date
      FROM public.immunization_records r
      JOIN public.students s
        ON s.id = r.student_id
       AND s.tenant_id = r.tenant_id
       AND s.deleted_at IS NULL
      WHERE r.tenant_id = ${tenantId}::uuid
        ${organizationClause}
      ORDER BY r.student_id, lower(trim(r.vaccine_name)),
               r.dose_number DESC NULLS LAST,
               r.administration_date DESC, r.id DESC
    ), due AS (
      SELECT latest.*, COUNT(*) OVER ()::bigint AS total
      FROM latest
      WHERE next_dose_date >= ${start}::date
        AND next_dose_date <= ${end}::date
    )
    SELECT * FROM due
    WHERE TRUE ${cursorClause}
    ORDER BY due.next_dose_date ASC, due.id ASC
    LIMIT ${limit + 1}
  `);
  const hasMore = rows.length > limit;
  const dataRows = hasMore ? rows.slice(0, limit) : rows;
  const firstUnseen = hasMore ? rows[limit] : undefined;
  return {
    success: true,
    data: dataRows.map((row) => ({
      student_id: row.student_id,
      vaccine_name: row.vaccine_name,
      next_dose_date:
        row.next_dose_date instanceof Date
          ? row.next_dose_date.toISOString().slice(0, 10)
          : String(row.next_dose_date).slice(0, 10),
    })),
    meta: {
      total: Number(rows[0]?.total ?? 0),
      limit,
      hasMore,
      nextCursor: firstUnseen ? encodeDueCursor(firstUnseen) : null,
    },
  };
}
