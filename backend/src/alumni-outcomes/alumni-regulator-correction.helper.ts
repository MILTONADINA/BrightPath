import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  leafWhere,
} from './alumni-outcomes-scope.helper';
import {
  assertFaithfulReplay,
  isUniqueViolation,
  requestDigest,
} from './alumni-outcomes-intent.helper';
import type { AlumniOutcomesRegulatorCorrectionDto } from './dto/alumni-outcomes-regulator.dto';

/** Body of AlumniRegulatorSubmissionsService.correct: an appended, retained receipt; the original is never edited. */
export async function correctRegulatorSubmission(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  submissionId: string,
  dto: AlumniOutcomesRegulatorCorrectionDto,
) {
  const { intent_id, organization_id, ...input } = dto;
  void organization_id;
  const digest = requestDigest({ submissionId, ...input });
  const select = {
    id: true,
    submission_id: true,
    receipt_ref: true,
    request_digest: true,
  };
  const prior = await prisma.alumni_regulator_correction_receipts.findFirst({
    where: { ...leafWhere(ctx), intent_id },
    select,
  });
  if (assertFaithfulReplay(prior, digest) && prior) return stripReceipt(prior);
  const submission = await prisma.alumni_regulator_submissions.findFirst({
    where: { ...leafWhere(ctx), id: submissionId },
    select: { id: true },
  });
  if (!submission) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Submission not found.',
    );
  }
  try {
    return await prisma.$transaction(async (tx) => {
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
      await auditAlumniOutcomes(
        tx,
        ctx,
        'alumni.regulator.corrected',
        {
          type: 'alumni_regulator_submission',
          id: submissionId,
        },
        { reason_code: input.reason_code },
      );
      return stripReceipt(row);
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await prisma.alumni_regulator_correction_receipts.findFirst({
      where: { ...leafWhere(ctx), intent_id },
      select,
    });
    if (!raced) throw error;
    assertFaithfulReplay(raced, digest);
    return stripReceipt(raced);
  }
}

function stripReceipt(row: {
  id: string;
  submission_id: string;
  receipt_ref: string;
}) {
  return {
    id: row.id,
    submission_id: row.submission_id,
    receipt_ref: row.receipt_ref,
  };
}
