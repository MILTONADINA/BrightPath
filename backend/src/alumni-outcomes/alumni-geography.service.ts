import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import {
  assertPrecisionAllowed,
  GeographyLevel,
  GeographyProjection,
  projectGeography,
} from './alumni-geography.helper';
import { trackReportRead } from './alumni-report-differencing.helper';
import { requestDigest } from './alumni-outcomes-intent.helper';
import type { AlumniOutcomesGeographyQueryDto } from './dto/alumni-outcomes-geography.dto';
import { DomainException } from '../common/errors/domain.exception';

/** Levels at least as fine as `level` (a REGION count needs REGION consent). */
function consentLevelsCovering(level: GeographyLevel): GeographyLevel[] {
  return level === 'COUNTRY' ? ['COUNTRY', 'REGION'] : ['REGION'];
}

/** Bounded: a projection has at most this many region rows. */
const MAX_REGIONS = 500;

/** FR-005 / FR-017: coarse, consented, minimum-cohort geography reads. */
@Injectable()
export class AlumniGeographyService {
  constructor(private readonly prisma: PrismaService) {}

  async project(
    ctx: AlumniOutcomesContext,
    query: AlumniOutcomesGeographyQueryDto,
  ): Promise<GeographyProjection> {
    try {
      // Coarse ceiling first: CITY/PRECISE never reach a query.
      assertPrecisionAllowed(query.level, 'REGION');
    } catch (error) {
      if (error instanceof DomainException) {
        recordAlumniOutcomesSignal(
          'alumni_geography_refused_total',
          query.level,
        );
      }
      throw error;
    }
    const filterKey = query.filter_key ?? '';
    const latest = await this.prisma.alumni_geography_projection.findFirst({
      where: { ...leafWhere(ctx), level: query.level, filter_key: filterKey },
      orderBy: { as_of: 'desc' },
      select: { as_of: true },
    });
    const rows = latest
      ? await this.prisma.alumni_geography_projection.findMany({
          where: {
            ...leafWhere(ctx),
            level: query.level,
            filter_key: filterKey,
            as_of: latest.as_of,
            consent_level: { in: consentLevelsCovering(query.level) },
          },
          select: { region_code: true, count: true },
          orderBy: { region_code: 'asc' },
          take: MAX_REGIONS,
        })
      : [];
    const projection = projectGeography(
      query.level,
      latest?.as_of ?? null,
      rows,
    );
    const suppressed =
      projection.total === null || projection.regions.some((r) => r.suppressed);
    if (suppressed && rows.length > 0) {
      recordAlumniOutcomesSignal('alumni_report_suppressed_total', 'geography');
    }
    await this.prisma.$transaction(async (tx) => {
      await trackReportRead(tx, ctx, 'GEOGRAPHY', {
        base_digest: requestDigest({
          level: query.level,
          as_of: latest?.as_of ?? null,
        }),
        filter_digest: requestDigest({ filter_key: filterKey }),
      });
      await auditAlumniOutcomes(
        tx,
        ctx,
        'alumni.geography.read',
        {
          type: 'alumni_geography_projection',
        },
        { level: query.level, suppressed },
      );
    });
    return projection;
  }
}
