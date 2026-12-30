import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
  recordAlumniOutcomesSignal,
} from './alumni-outcomes-scope.helper';
import {
  assertFaithfulReplay,
  isUniqueViolation,
  requestDigest,
} from './alumni-outcomes-intent.helper';
import {
  assertCohortUnchanged,
  countEmployed,
  countIndustries,
  memberDigest,
  selectCohortMemberIds,
} from './alumni-outcome-cohort.helper';
import {
  buildEmploymentReport,
  EmploymentReport,
  FrozenCohort,
} from './alumni-employment-report.helper';
import {
  ALUMNI_OUTCOME_GRANT_READER,
  AlumniOutcomeGrantReader,
} from './alumni-outcome-grants.port';
import { trackReportRead } from './alumni-report-differencing.helper';
import type {
  AlumniOutcomesEmploymentQueryDto,
  AlumniOutcomesFreezeCohortDto,
} from './dto/alumni-outcomes-employment.dto';

/** FR-003 / FR-004 / US-49.2: frozen cohorts and honest-denominator reports. */
@Injectable()
export class AlumniEmploymentOutcomesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_OUTCOME_GRANT_READER)
    private readonly grants: AlumniOutcomeGrantReader,
  ) {}

  async freezeCohort(
    ctx: AlumniOutcomesContext,
    dto: AlumniOutcomesFreezeCohortDto,
  ): Promise<{ id: string; row_count: number; member_digest: string }> {
    const { intent_id, organization_id, ...cohort } = dto;
    void organization_id;
    const digest = requestDigest(cohort);
    const select = {
      id: true,
      row_count: true,
      member_digest: true,
      request_digest: true,
    };
    const prior = await this.prisma.alumni_outcome_cohorts.findFirst({
      where: { ...leafWhere(ctx), intent_id },
      select,
    });
    if (assertFaithfulReplay(prior, digest) && prior) return strip(prior);
    if (
      cohort.graduation_year_from > cohort.graduation_year_to ||
      new Date(cohort.period_start) > new Date(cohort.period_end)
    ) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Invalid cohort range.',
      );
    }
    const ids = await selectCohortMemberIds(this.prisma, ctx, cohort);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.alumni_outcome_cohorts.create({
          data: {
            ...leafWhere(ctx),
            purpose: cohort.purpose,
            period_start: new Date(cohort.period_start),
            period_end: new Date(cohort.period_end),
            graduation_year_from: cohort.graduation_year_from,
            graduation_year_to: cohort.graduation_year_to,
            provenance_ref: cohort.provenance_ref,
            selection_bias_note: cohort.selection_bias_note,
            row_count: ids.length,
            member_digest: memberDigest(ids),
            intent_id,
            request_digest: digest,
            created_by: ctx.actorId,
          },
          select,
        });
        await auditAlumniOutcomes(
          tx,
          ctx,
          'alumni.cohort.frozen',
          {
            type: 'alumni_outcome_cohort',
            id: row.id,
          },
          { purpose: cohort.purpose },
        );
        return strip(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.alumni_outcome_cohorts.findFirst({
        where: { ...leafWhere(ctx), intent_id },
        select,
      });
      if (!raced) throw error;
      assertFaithfulReplay(raced, digest);
      return strip(raced);
    }
  }

  async employmentReport(
    ctx: AlumniOutcomesContext,
    query: AlumniOutcomesEmploymentQueryDto,
  ): Promise<EmploymentReport> {
    const row = await this.prisma.alumni_outcome_cohorts.findFirst({
      where: { ...leafWhere(ctx), id: query.cohort_id },
    });
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Cohort not found.',
      );
    }
    const ids = await selectCohortMemberIds(this.prisma, ctx, row);
    assertCohortUnchanged(row.member_digest, memberDigest(ids));
    const purpose = row.purpose as FrozenCohort['purpose'];
    const employmentGranted = [
      ...(await this.grants.grantedAlumni(ctx, 'EMPLOYMENT', purpose, ids)),
    ];
    const industryGranted = [
      ...(await this.grants.grantedAlumni(ctx, 'INDUSTRY', purpose, ids)),
    ];
    const report = buildEmploymentReport(
      { ...row, purpose },
      {
        employmentGranted: employmentGranted.length,
        employed: await countEmployed(this.prisma, ctx, employmentGranted),
        industries: await countIndustries(this.prisma, ctx, industryGranted),
      },
      { claimCompletePopulation: query.claim_complete_population === true },
    );
    const suppressed =
      report.coverage === 'SUPPRESSED' ||
      [...report.categories, ...report.industries].some((c) => c.suppressed);
    if (suppressed) {
      recordAlumniOutcomesSignal(
        'alumni_report_suppressed_total',
        'min_cohort',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      await trackReportRead(tx, ctx, 'EMPLOYMENT', {
        base_digest: row.member_digest,
        filter_digest: requestDigest({ industry: true }),
      });
      await auditAlumniOutcomes(
        tx,
        ctx,
        'alumni.report.read',
        {
          type: 'alumni_outcome_cohort',
          id: row.id,
        },
        { report_class: 'EMPLOYMENT', suppressed },
      );
    });
    return report;
  }
}

function strip(row: { id: string; row_count: number; member_digest: string }): {
  id: string;
  row_count: number;
  member_digest: string;
} {
  return {
    id: row.id,
    row_count: row.row_count,
    member_digest: row.member_digest,
  };
}
