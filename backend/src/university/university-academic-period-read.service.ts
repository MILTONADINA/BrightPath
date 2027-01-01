import { keysetPage } from '../tertiary/tertiary-page.helper';
import type { TertiaryPageQueryDto } from '../tertiary/dto/tertiary-base.dto';
import { draftView } from './period-draft.helper';
import { latestDraft, school } from './period-publication.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  periodVersionEffectiveOn,
  type AcademicPeriodVersion,
} from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { AcademicPeriodQueryDto } from './dto/tertiary-academic-period.dto';
import {
  dayOf,
  periodNotEffective,
  toPeriodVersion,
} from './university-academic-period.helper';

/**
 * UniversityAcademicPeriodReadService — FR-002 / BP-BLUEPRINT-0504-001.
 * Reads one period's versions or the version effective on a date. Every query
 * is predicated on the tenant and on the school the caller's scope covers.
 */
@Injectable()
export class UniversityAcademicPeriodReadService {
  constructor(private readonly prisma: PrismaService) {}

  async drafts(
    ctx: UniversityAuthorizationContext,
    query: TertiaryPageQueryDto,
  ) {
    const scope = school(ctx, query.organization_id);
    const where = { ...scope, published: false };
    const page = await keysetPage(
      (p) =>
        this.prisma.tertiary_period_drafts.findMany({
          ...p,
          where,
          take: p.take,
        }),
      query.limit,
      query.after,
    );
    const current = await Promise.all(
      page.data.map(async (row) => {
        const latest = await latestDraft(this.prisma, scope, row.period_key);
        return latest?.intent_id === row.intent_id && !latest.published;
      }),
    );
    return {
      pagination: 'LIVE_KEYSET',
      items: page.data.filter((_, i) => current[i]).map(draftView),
      next_cursor: page.next_cursor,
    };
  }

  /** Latest 100 versions of one period for one school, oldest first. */
  async listVersions(
    context: UniversityAuthorizationContext,
    periodKey: string,
    query: AcademicPeriodQueryDto,
  ): Promise<AcademicPeriodVersion[]> {
    assertSchool(context, query.organization_id);
    const rows = await this.prisma.tertiary_academic_period_versions.findMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: query.organization_id,
        period_key: periodKey,
      },
      orderBy: { version: 'desc' },
      take: 100,
    });
    return rows.reverse().map((row) => toPeriodVersion(row));
  }

  /** The version that governs one calendar date. Past dates keep their model. */
  async effectiveOn(
    context: UniversityAuthorizationContext,
    periodKey: string,
    query: AcademicPeriodQueryDto,
  ): Promise<AcademicPeriodVersion> {
    assertSchool(context, query.organization_id);
    // With no date given, use the tenant's calendar day, not the UTC one.
    const on =
      query.on ?? (await resolveTenantLocalDate(this.prisma, context.tenantId));
    const rows = await this.prisma.tertiary_academic_period_versions.findMany({
      where: {
        tenant_id: context.tenantId,
        organization_id: query.organization_id,
        period_key: periodKey,
        effective_from: { lte: dayOf(on) },
      },
      orderBy: { effective_from: 'desc' },
      take: 1,
    });
    const governing = periodVersionEffectiveOn(
      rows.map((row) => toPeriodVersion(row)),
      on,
    );
    if (!governing) throw periodNotEffective();
    return governing;
  }
}

function assertSchool(
  context: UniversityAuthorizationContext,
  organizationId: string,
): void {
  if (!scopeCoversOrganization(context.organizationScope, organizationId)) {
    throw new ForbiddenException({
      code: 'ACADEMIC_PERIOD_SCHOOL_SCOPE_REFUSED',
      message: 'Your role is not scoped to this school',
    });
  }
}
