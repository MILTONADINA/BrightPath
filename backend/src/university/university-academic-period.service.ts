import { beforeEffect } from '../tertiary/tertiary-authority.helper';
import { requireCalendarDuty } from './period-publication.helper';
import { resultOf, calendarYear } from './period-publication.helper';
import { saveDraft } from './period-draft.helper';
import {
  school,
  checkDraft,
  projectSemester,
} from './period-publication.helper';
import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  appendAcademicPeriodVersion,
  type AcademicPeriodVersion,
} from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { CreateAcademicPeriodVersionDto } from './dto/tertiary-academic-period.dto';
import {
  dayOf,
  periodInputOf,
  periodRefusalError,
  requiredDayOf,
  toPeriodVersion,
} from './university-academic-period.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export interface AcademicPeriodWriteResult {
  status: 'applied' | 'replayed';
  period_key: string;
  organization_id: string;
  version: number;
  model: string;
  calendar: { calendarPublished: true; resultsPublished: false };
}

/**
 * UniversityAcademicPeriodService — FR-002 / BP-BLUEPRINT-0504-001.
 * Appends one effective-dated version under the same school lock as drafts:
 * replay by intent, school scope, the caller's base version, the pure validation
 * (no default model, no inferred dates), then the row and an audit row. Prior
 * versions are never changed. Reads are scoped to the tenant and the school.
 */
@Injectable()
export class UniversityAcademicPeriodService {
  constructor(private readonly prisma: PrismaService) {}

  draft(
    ctx: UniversityAuthorizationContext,
    dto: CreateAcademicPeriodVersionDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await requireCalendarDuty(tx, ctx, dto.organization_id, 'draft');
      return saveDraft(tx, ctx, dto);
    });
  }

  async createVersion(
    context: UniversityAuthorizationContext,
    dto: CreateAcademicPeriodVersionDto,
  ): Promise<AcademicPeriodWriteResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.createInTransaction(tx, context, dto),
        // Reads after the school lock must see revocations committed while waiting.
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw beforeEffect(
          new ConflictException({
            code: 'ACADEMIC_PERIOD_CHANGED_CONCURRENTLY',
            message:
              'The academic period changed concurrently; re-read and retry',
          }),
        );
      }
      throw error;
    }
  }

  private async createInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: CreateAcademicPeriodVersionDto,
  ): Promise<AcademicPeriodWriteResult> {
    const tenantId = context.tenantId;
    await requireCalendarDuty(tx, context, dto.organization_id, 'publish');
    const prior = await tx.tertiary_academic_period_versions.findFirst({
      where: {
        ...school(context, dto.organization_id),
        intent_id: dto.intent_id,
      },
    });
    if (prior) {
      if (
        prior.actor_id !== context.userId ||
        prior.period_key !== dto.period_key ||
        prior.organization_id !== dto.organization_id
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different period version',
        });
      }
      await checkDraft(tx, context, dto, true);
      return resultOf(prior, 'replayed');
    }
    const institution = await tx.organizations.findFirst({
      where: { id: dto.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!institution) {
      throw new UnprocessableEntityException({
        code: 'ACADEMIC_PERIOD_SCHOOL_NOT_FOUND',
        message: 'The school is not defined for this tenant',
      });
    }
    const last = await tx.tertiary_academic_period_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        period_key: dto.period_key,
      },
      orderBy: { version: 'desc' },
    });
    if ((last?.version ?? 0) !== dto.base_version) {
      throw new ConflictException({
        code: 'STALE_PERIOD_BASE',
        message: 'The academic period changed since it was read',
      });
    }
    const history: AcademicPeriodVersion[] = last
      ? [toPeriodVersion(last)]
      : [];
    const appended = appendAcademicPeriodVersion(history, periodInputOf(dto));
    if (!appended.ok) throw periodRefusalError(appended.reason);
    const next = appended.version;
    const year = await calendarYear(
      tx,
      tenantId,
      requiredDayOf(next.startDate),
      requiredDayOf(next.endDate),
    );
    await checkDraft(tx, context, dto);

    const row = await tx.tertiary_academic_period_versions.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        period_key: dto.period_key,
        version: next.version,
        model: next.model,
        timezone: next.timezone,
        start_date: requiredDayOf(next.startDate),
        end_date: requiredDayOf(next.endDate),
        registration_start: requiredDayOf(next.registrationStart),
        registration_end: requiredDayOf(next.registrationEnd),
        add_drop_end: requiredDayOf(next.addDropEnd),
        mid_break_start: next.midBreakStart ? dayOf(next.midBreakStart) : null,
        mid_break_end: next.midBreakEnd ? dayOf(next.midBreakEnd) : null,
        exam_start: requiredDayOf(next.examStart),
        exam_end: requiredDayOf(next.examEnd),
        result_publication_date: requiredDayOf(next.resultPublicationDate),
        effective_from: requiredDayOf(next.effectiveFrom),
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await projectSemester(tx, row, year);
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: context.userId,
        action: 'tertiary.academic_period.version_published',
        resource_type: 'tertiary_academic_period_version',
        resource_id: row.id,
        school_id: dto.organization_id,
        changes: {
          period_key: dto.period_key,
          version: next.version,
          model: next.model,
          effective_from: next.effectiveFrom,
        },
        status: 'success',
      },
    });
    return resultOf(row, 'applied');
  }
}
