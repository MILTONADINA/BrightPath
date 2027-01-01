import { findSemester, institutionCalendar } from './school-semester.helper';
import {
  beforeEffect,
  requireTertiaryDuty,
} from '../tertiary/tertiary-authority.helper';
import { secondFactorProven } from '../auth/role-grants/session-second-factor';
import { publishCalendarDate } from '../academic/tertiary-registration.helper';
import { tenantCalendarDate } from '../common/tenant-timezone.util';
import type { AcademicPeriodWriteResult } from './university-academic-period.service';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma, tertiary_academic_period_versions } from '@prisma/client';
import { isDeepStrictEqual } from 'node:util';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CreateAcademicPeriodVersionDto } from './dto/tertiary-academic-period.dto';

export function periodContext(
  req: RoleScopedRequest,
): UniversityAuthorizationContext {
  return {
    tenantId: requestTenantId(req),
    userId: requestActorId(req),
    roleRows: [],
    sessionId: req.user?.sessionId,
    secondFactorVerified: secondFactorProven(req),
    organizationScope: requestRoleScope(req),
  };
}

export function school(
  ctx: UniversityAuthorizationContext,
  organization_id: string,
) {
  if (!scopeCoversOrganization(ctx.organizationScope, organization_id))
    throw new ForbiddenException();
  return { tenant_id: ctx.tenantId, organization_id };
}

export function requireCalendarDuty(
  tx: Prisma.TransactionClient,
  ctx: UniversityAuthorizationContext,
  organizationId: string,
  action: 'draft' | 'publish',
) {
  school(ctx, organizationId);
  return requireTertiaryDuty(
    tx,
    {
      tenantId: ctx.tenantId,
      actorId: ctx.userId,
      organizationId,
      sessionId: ctx.sessionId,
    },
    `tertiary.academic_period.${action}`,
  );
}

export function latestDraft(
  tx: Pick<Prisma.TransactionClient, 'tertiary_period_drafts'>,
  scope: { tenant_id: string; organization_id: string },
  period_key: string,
) {
  return tx.tertiary_period_drafts.findFirst({
    where: { ...scope, period_key },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { intent_id: true, published: true },
  });
}

export async function checkDraft(
  tx: Prisma.TransactionClient,
  ctx: UniversityAuthorizationContext,
  dto: CreateAcademicPeriodVersionDto,
  replay = false,
) {
  const where = {
    ...school(ctx, dto.organization_id),
    intent_id: dto.intent_id,
  };
  const draft = await tx.tertiary_period_drafts.findFirst({ where });
  if (!draft?.author_id || draft.author_id === ctx.userId)
    throw beforeEffect(
      new ForbiddenException('A different person must publish the draft.'),
    );
  if (
    !isDeepStrictEqual(
      JSON.parse(draft.payload),
      JSON.parse(JSON.stringify(dto)),
    )
  )
    throw beforeEffect(
      new ConflictException('Review the saved draft before publishing.'),
    );
  if (replay) return;
  const latest = await latestDraft(
    tx,
    school(ctx, dto.organization_id),
    dto.period_key,
  );
  if (latest?.intent_id !== dto.intent_id || latest.published)
    throw beforeEffect(
      new ConflictException('Review the newest draft before publishing.'),
    );
  const claimed = await tx.tertiary_period_drafts.updateMany({
    where: { ...where, published: false },
    data: { published: true },
  });
  if (claimed.count !== 1)
    throw beforeEffect(new ConflictException('Draft changed.'));
}

/** Validate year coverage before claiming the draft or appending a version. */
export async function calendarYear(
  tx: Prisma.TransactionClient,
  tenant_id: string,
  start_date: Date,
  end_date: Date,
) {
  const years = await tx.academic_years.findMany({
    where: {
      tenant_id,
      start_date: { lte: start_date },
      end_date: { gte: end_date },
    },
    select: { id: true },
    take: 2,
  });
  if (years.length !== 1)
    throw beforeEffect(
      new ConflictException('Exactly one academic year must cover the period.'),
    );
  return years[0].id;
}

export async function projectSemester(
  tx: Prisma.TransactionClient,
  row: tertiary_academic_period_versions,
  academic_year_id: string,
) {
  const {
    tenant_id,
    organization_id,
    period_key,
    start_date,
    end_date,
    registration_start,
    registration_end,
  } = row;
  const scope = { tenant_id, organization_id };
  const overlap = await tx.tertiary_semester_links.findFirst({
    where: {
      ...scope,
      period_model: row.model,
      period_key: { not: period_key },
      start_date: { lte: end_date },
      end_date: { gte: start_date },
    },
    select: { semester_id: true },
  });
  if (overlap)
    throw new ConflictException(
      'Another period of this kind overlaps these dates.',
    );
  const where = { ...scope, period_key };
  const link = await tx.tertiary_semester_links.findFirst({ where });
  const previous = link
    ? await findSemester(tx, tenant_id, organization_id, {
        id: link.semester_id,
      })
    : null;
  if (link && !previous)
    throw new ConflictException('Semester reference is not valid.');
  const last = await findSemester(tx, tenant_id, institutionCalendar, {
    academic_year_id,
  });
  const today = new Date(tenantCalendarDate(row.timezone));
  const data = {
    is_current: start_date <= today && today <= end_date,
    academic_year_id,
    semester_name: period_key,
    start_date,
    end_date,
    registration_start,
    registration_end,
    add_drop_deadline: row.add_drop_end,
    semester_number:
      previous?.academic_year_id === academic_year_id
        ? previous.semester_number
        : (last?.semester_number ?? 0) + 1,
    updated_at: new Date(),
  };
  const projection = {
    period_model: row.model,
    period_version: row.version,
    start_date,
    end_date,
  };
  if (previous) {
    await tx.semesters.updateMany({
      where: { tenant_id, id: previous.id },
      data,
    });
    await tx.tertiary_semester_links.updateMany({
      where: { ...where, semester_id: previous.id },
      data: projection,
    });
  } else {
    const created = await tx.semesters.create({ data: { tenant_id, ...data } });
    await tx.tertiary_semester_links.create({
      data: { ...where, ...projection, semester_id: created.id },
    });
  }
}
export function resultOf(
  row: {
    period_key: string;
    organization_id: string;
    version: number;
    model: string;
  },
  status: 'applied' | 'replayed',
): AcademicPeriodWriteResult {
  return {
    status,
    period_key: row.period_key,
    organization_id: row.organization_id,
    version: row.version,
    model: row.model,
    calendar: publishCalendarDate(),
  };
}
