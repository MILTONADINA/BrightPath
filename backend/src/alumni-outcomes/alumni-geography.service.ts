import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import {
  assertPrecisionAllowed,
  GeographyProjection,
  projectGeography,
} from './alumni-geography.helper';
import { trackReportRead } from './alumni-report-differencing.helper';
import { requestDigest } from './alumni-outcomes-intent.helper';
import type { AlumniOutcomesGeographyQueryDto } from './dto/alumni-outcomes-geography.dto';
import { DomainException } from '../common/errors/domain.exception';
import { publishedRegions } from './governed-evidence/evidence-published';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';

/** FR-005 / FR-017: coarse, consented, minimum-cohort geography reads. */
@Injectable()
export class AlumniGeographyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evidence: GovernedAlumniEvidenceService,
  ) {}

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
    // Only the version in force: a withheld or expired one shows no cell, and
    // no older snapshot takes its place.
    const inForce = await this.evidence.findInForce(
      ctx,
      'GEOGRAPHY',
      `${query.level}:${filterKey}`,
    );
    const asOf = inForce?.as_of ?? null;
    const rows = inForce ? publishedRegions(inForce.data) : [];
    const projection = projectGeography(query.level, asOf, rows);
    const suppressed =
      projection.total === null || projection.regions.some((r) => r.suppressed);
    if (suppressed && inForce) {
      recordAlumniOutcomesSignal('alumni_report_suppressed_total', 'geography');
    }
    await this.prisma.$transaction(async (tx) => {
      await trackReportRead(tx, ctx, 'GEOGRAPHY', {
        base_digest: requestDigest({
          level: query.level,
          as_of: asOf,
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
