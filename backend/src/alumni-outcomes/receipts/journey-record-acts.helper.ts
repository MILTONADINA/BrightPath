/** Feature 49 FR-021: enter, verify, end and page the journey records. */
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OutcomeRunner } from '../alumni-outcome-act.helper';
import {
  AlumniOutcomesContext,
  auditAlumniOutcomes,
  boundedLimit,
  leafWhere,
} from '../alumni-outcomes-scope.helper';
import type { NamedEvidenceApprover } from '../governed-evidence/evidence-contract';
import { EvidenceApprovalRefusal } from '../governed-evidence/evidence-guard';
import { serializableStep } from '../governed-evidence/evidence-history';
import { refused } from './act-guard.helper';
import {
  EVIDENCE_KINDS,
  JOURNEY_SURFACE,
  journeyDigest,
} from './journey-record-evidence.helper';
import type {
  AlumniJourneyRecordEndDto,
  AlumniJourneyRecordEnterDto,
} from './journey-records.dto';

type Db = Prisma.TransactionClient;

const audit = (
  tx: Db,
  ctx: AlumniOutcomesContext,
  action: string,
  id: string,
) =>
  auditAlumniOutcomes(tx, ctx, action, { type: 'alumni_journey_record', id });

export async function journeyRecordView(
  tx: Db,
  ctx: AlumniOutcomesContext,
  id: string,
) {
  const where = { ...leafWhere(ctx), record_id: id };
  const row = await tx.alumni_journey_records.findFirst({
    where: { ...leafWhere(ctx), id },
  });
  if (!row) refused('ALUMNI.EVIDENCE.UNAVAILABLE', 'No such record here.');
  const verified = await tx.alumni_journey_record_verifications.findFirst({
    where,
  });
  const endings = await tx.alumni_journey_record_endings.findMany({
    where,
    orderBy: { evidence: 'asc' },
    take: EVIDENCE_KINDS.length,
  });
  const submitted = await tx.alumni_evidence_submissions.findFirst({
    where: { ...leafWhere(ctx), id, family: 'JOURNEY' },
  });
  const published = await tx.alumni_evidence_publications.findFirst({
    where: { ...leafWhere(ctx), submission_id: id },
  });
  const status = published
    ? 'PUBLISHED'
    : submitted
      ? 'SUBMITTED'
      : verified
        ? 'VERIFIED'
        : 'ENTERED';
  return {
    id: row.id,
    journey: row.journey,
    consent_statement: row.consent_statement,
    privacy_statement: row.privacy_statement,
    recovery_statement: row.recovery_statement,
    valid_until: row.valid_until,
    record_digest: row.record_digest,
    status,
    ended: endings.map((e) => ({ evidence: e.evidence, reason: e.reason })),
  };
}

export async function journeyRecordPage(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  query: { limit?: number; after?: string },
) {
  const limit = boundedLimit(query.limit);
  const rows = await prisma.alumni_journey_records.findMany({
    where: {
      ...leafWhere(ctx),
      ...(query.after && { id: { gt: query.after } }),
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  return {
    pagination: 'LIVE_KEYSET' as const,
    data: await Promise.all(
      page.map((row) => journeyRecordView(prisma, ctx, row.id)),
    ),
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}

export function enterJourneyRecord(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  dto: AlumniJourneyRecordEnterDto,
  run: OutcomeRunner,
) {
  return serializableStep(prisma, (tx) =>
    run(
      tx,
      async () => {
        const validUntil = new Date(dto.valid_until);
        if (validUntil <= new Date()) {
          refused('ALUMNI.EVIDENCE.POLICY_REQUIRED', 'Give a future end date.');
        }
        const inForce = await tx.alumni_evidence_publications.findFirst({
          where: {
            ...leafWhere(ctx),
            family: 'JOURNEY',
            subject_key: `${dto.journey}:${JOURNEY_SURFACE}`,
          },
          orderBy: { version: 'desc' },
        });
        const content = {
          journey: dto.journey,
          consent_statement: dto.consent_statement?.trim() || null,
          privacy_statement: dto.privacy_statement?.trim() || null,
          recovery_statement: dto.recovery_statement?.trim() || null,
          valid_until: validUntil,
        };
        const row = await tx.alumni_journey_records.create({
          data: {
            ...leafWhere(ctx),
            ...content,
            supersedes_submission_id: inForce?.submission_id ?? null,
            record_digest: journeyDigest(content),
            entered_by: ctx.actorId,
          },
        });
        await audit(tx, ctx, 'alumni.journey_record.entered', row.id);
        return {
          resultId: row.id,
          value: await journeyRecordView(tx, ctx, row.id),
        };
      },
      (id) => journeyRecordView(tx, ctx, id),
    ),
  );
}

/** Read committed, so a nomination withdrawn before the commit is seen. */
export function verifyJourneyRecord(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  request: { id: string; reviewed: string },
  approvers: NamedEvidenceApprover,
  run: OutcomeRunner,
) {
  return prisma.$transaction((tx) =>
    run(
      tx,
      async () => {
        const row = await tx.alumni_journey_records.findFirst({
          where: { ...leafWhere(ctx), id: request.id },
        });
        if (!row) {
          refused('ALUMNI.EVIDENCE.UNAVAILABLE', 'No such record here.');
        }
        const named = await approvers.isNamedApprover(
          ctx.organizationId,
          'JOURNEY',
          ctx.actorId,
          tx,
        );
        if (!named || row.entered_by === ctx.actorId) {
          throw new EvidenceApprovalRefusal(
            named
              ? 'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED'
              : 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
            ctx,
            'JOURNEY',
          );
        }
        const newest = await tx.alumni_journey_records.findFirst({
          where: { ...leafWhere(ctx), journey: row.journey },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          select: { id: true },
        });
        if (newest?.id !== row.id || request.reviewed !== row.record_digest) {
          refused(
            'ALUMNI.EVIDENCE.SOURCE_CHANGED',
            'A newer or different record exists. Review it again.',
          );
        }
        const done = await tx.alumni_journey_record_verifications.findFirst({
          where: { ...leafWhere(ctx), record_id: row.id },
        });
        if (done) {
          refused('ALUMNI.EVIDENCE.VERSION_CONFLICT', 'Already verified.');
        }
        await tx.alumni_journey_record_verifications.create({
          data: {
            ...leafWhere(ctx),
            record_id: row.id,
            entered_by: row.entered_by,
            verified_by: ctx.actorId,
            verified_at: new Date(),
          },
        });
        await audit(tx, ctx, 'alumni.journey_record.verified', row.id);
        return {
          resultId: row.id,
          value: await journeyRecordView(tx, ctx, row.id),
        };
      },
      (id) => journeyRecordView(tx, ctx, id),
    ),
  );
}

/** Ending only shows less, so one holder may do it. */
export function endJourneyEvidence(
  prisma: PrismaService,
  ctx: AlumniOutcomesContext,
  id: string,
  dto: AlumniJourneyRecordEndDto,
  run: OutcomeRunner,
) {
  return serializableStep(prisma, (tx) =>
    run(
      tx,
      async () => {
        const row = await tx.alumni_journey_records.findFirst({
          where: { ...leafWhere(ctx), id },
        });
        if (!row) {
          refused('ALUMNI.EVIDENCE.UNAVAILABLE', 'No such record here.');
        }
        const done = await tx.alumni_journey_record_endings.findFirst({
          where: { ...leafWhere(ctx), record_id: id, evidence: dto.evidence },
        });
        if (done) {
          refused('ALUMNI.EVIDENCE.VERSION_CONFLICT', 'Already ended.');
        }
        await tx.alumni_journey_record_endings.create({
          data: {
            ...leafWhere(ctx),
            record_id: id,
            evidence: dto.evidence,
            reason: dto.reason,
            ended_by: ctx.actorId,
          },
        });
        await audit(tx, ctx, 'alumni.journey_record.ended', id);
        return { resultId: id, value: await journeyRecordView(tx, ctx, id) };
      },
      (recordId) => journeyRecordView(tx, ctx, recordId),
    ),
  );
}
