import { Injectable } from '@nestjs/common';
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
import { assertRegulatorSubmissionValid } from './alumni-regulator-schema.helper';
import type {
  AlumniOutcomesRegulatorCorrectionDto,
  AlumniOutcomesRegulatorSubmissionDto,
} from './dto/alumni-outcomes-regulator.dto';

const SUBMISSION = {
  id: true,
  regulator: true,
  schema_version: true,
  dataset_digest: true,
  state: true,
  request_digest: true,
} as const;

/**
 * FR-010 / FR-011. A submission is validated against the approved, current
 * schema of THAT regulator; duplicates by (regulator, schema version, dataset
 * digest) return the same record; corrections append retained receipts and
 * never edit the original.
 */
@Injectable()
export class AlumniRegulatorSubmissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(ctx: AlumniOutcomesContext, dto: AlumniOutcomesRegulatorSubmissionDto) {
    const { intent_id, organization_id, ...input } = dto;
    void organization_id;
    const digest = requestDigest(input);
    const prior = await this.prisma.alumni_regulator_submissions.findFirst({
      where: { ...leafWhere(ctx), intent_id },
      select: SUBMISSION,
    });
    if (assertFaithfulReplay(prior, digest) && prior) return strip(prior);
    try {
      assertRegulatorSubmissionValid(input);
    } catch (error) {
      recordAlumniOutcomesSignal('alumni_regulator_rejected_total', 'validation');
      throw error;
    }
    const cohort = await this.prisma.alumni_outcome_cohorts.findFirst({
      where: { ...leafWhere(ctx), id: input.cohort_id, purpose: 'REGULATORY' },
      select: { member_digest: true },
    });
    if (!cohort) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Regulatory cohort not found.');
    }
    const datasetDigest = requestDigest({
      cohort: cohort.member_digest,
      fields: [...input.dataset_fields].sort(),
      regulator: input.regulator,
      version: input.schema_version,
    });
    const duplicate = await this.prisma.alumni_regulator_submissions.findFirst({
      where: {
        ...leafWhere(ctx),
        regulator: input.regulator,
        schema_version: input.schema_version,
        dataset_digest: datasetDigest,
      },
      select: SUBMISSION,
    });
    if (duplicate) return strip(duplicate);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.alumni_regulator_submissions.create({
          data: {
            ...leafWhere(ctx),
            regulator: input.regulator,
            schema_version: input.schema_version,
            authority_ref: input.authority_ref,
            cohort_id: input.cohort_id,
            dataset_digest: datasetDigest,
            state: 'PREPARED',
            intent_id,
            request_digest: digest,
            submitted_by: ctx.actorId,
          },
          select: SUBMISSION,
        });
        await auditAlumniOutcomes(tx, ctx, 'alumni.regulator.submitted', {
          type: 'alumni_regulator_submission',
          id: row.id,
        }, { schema_version: row.schema_version, dataset_digest: datasetDigest });
        return strip(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.alumni_regulator_submissions.findFirst({
        where: { ...leafWhere(ctx), intent_id },
        select: SUBMISSION,
      });
      if (!raced) throw error;
      assertFaithfulReplay(raced, digest);
      return strip(raced);
    }
  }

  async correct(
    ctx: AlumniOutcomesContext,
    submissionId: string,
    dto: AlumniOutcomesRegulatorCorrectionDto,
  ) {
    const { intent_id, organization_id, ...input } = dto;
    void organization_id;
    const digest = requestDigest({ submissionId, ...input });
    const select = { id: true, submission_id: true, receipt_ref: true, request_digest: true };
    const prior = await this.prisma.alumni_regulator_correction_receipts.findFirst({
      where: { ...leafWhere(ctx), intent_id },
      select,
    });
    if (assertFaithfulReplay(prior, digest) && prior) return stripReceipt(prior);
    const submission = await this.prisma.alumni_regulator_submissions.findFirst({
      where: { ...leafWhere(ctx), id: submissionId },
      select: { id: true },
    });
    if (!submission) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Submission not found.');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.alumni_regulator_correction_receipts.create({
          data: {
            ...leafWhere(ctx),
            submission_id: submissionId,
            reason_code: input.reason_code,
            receipt_ref: input.receipt_ref,
            correction_digest: input.correction_digest,
            intent_id,
            request_digest: digest,
            created_by: ctx.actorId,
          },
          select,
        });
        await auditAlumniOutcomes(tx, ctx, 'alumni.regulator.corrected', {
          type: 'alumni_regulator_submission',
          id: submissionId,
        }, { reason_code: input.reason_code });
        return stripReceipt(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.alumni_regulator_correction_receipts.findFirst({
        where: { ...leafWhere(ctx), intent_id },
        select,
      });
      if (!raced) throw error;
      assertFaithfulReplay(raced, digest);
      return stripReceipt(raced);
    }
  }
}

function strip(row: { id: string; regulator: string; schema_version: string; dataset_digest: string; state: string }) {
  const { id, regulator, schema_version, dataset_digest, state } = row;
  return { id, regulator, schema_version, dataset_digest, state };
}

function stripReceipt(row: { id: string; submission_id: string; receipt_ref: string }) {
  return { id: row.id, submission_id: row.submission_id, receipt_ref: row.receipt_ref };
}
