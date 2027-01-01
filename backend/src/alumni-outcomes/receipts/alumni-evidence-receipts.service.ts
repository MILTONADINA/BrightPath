/** Feature 49 FR-019: one person enters a receipt, another verifies it. */
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  auditAlumniOutcomes,
  leafWhere,
} from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { EvidenceApprovalRefusal } from '../governed-evidence/evidence-guard';
import { latestPublication } from '../governed-evidence/evidence-history';
import type { NamedEvidenceApprover } from '../governed-evidence/evidence-contract';
import { actOnce, refused, type ActRequest } from './act-guard.helper';
import { entryRecords } from './receipt-entry.helper';
import { dataDigest, type ReceiptFamily } from './receipt-data.helper';
import { receiptView } from './receipt-view.helper';

export interface EnterReceipt {
  family: ReceiptFamily;
  definition_id: string;
  reason_code: string;
}

export const subjectOf = (family: string, definitionId: string): string =>
  family === 'METRIC_VALUES' ? definitionId : 'COUNTRY:ALL';

@Injectable()
export class AlumniEvidenceReceiptsService {
  constructor(private readonly prisma: PrismaService) {}

  enter(request: ActRequest, input: EnterReceipt) {
    const { ctx } = request;
    return this.prisma.$transaction((tx) =>
      actOnce(
        tx,
        request,
        async () => {
          const { definition, members } = await entryRecords(tx, ctx, input);
          const inForce = await latestPublication(
            tx,
            ctx,
            input.family,
            subjectOf(input.family, definition.id),
          );
          const row = await tx.alumni_evidence_receipts.create({
            data: {
              ...leafWhere(ctx),
              family: input.family,
              definition_id: definition.id,
              definition_version: definition.version,
              supersedes_submission_id: inForce?.submission_id ?? null,
              snapshot_at: new Date(),
              reason_code: input.reason_code,
              data_digest: dataDigest(definition, members),
              entered_by: ctx.actorId,
            },
          });
          await this.audit(tx, ctx, 'alumni.evidence.entered', row.id);
          return {
            resultId: row.id,
            value: await receiptView(tx, ctx, row.id),
          };
        },
        (id) => receiptView(tx, ctx, id),
      ),
    );
  }

  /** `reviewed` is the digest the verifier was shown. */
  verify(
    request: ActRequest,
    receiptId: string,
    reviewed: string,
    approvers: NamedEvidenceApprover,
  ) {
    const { ctx } = request;
    return this.prisma.$transaction((tx) =>
      actOnce(
        tx,
        request,
        async () => {
          const row = await tx.alumni_evidence_receipts.findFirst({
            where: { ...leafWhere(ctx), id: receiptId },
          });
          if (!row) {
            refused('ALUMNI.EVIDENCE.UNAVAILABLE', 'No such receipt here.');
          }
          const family = row.family as ReceiptFamily;
          const { definition, members } = await entryRecords(tx, ctx, {
            family,
            definition_id: row.definition_id,
          });
          const named = await approvers.isNamedApprover(
            ctx.organizationId,
            family,
            ctx.actorId,
            tx,
          );
          if (
            !named ||
            row.entered_by === ctx.actorId ||
            definition.created_by === ctx.actorId
          ) {
            throw new EvidenceApprovalRefusal(
              named
                ? 'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED'
                : 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
              ctx,
              family,
            );
          }
          const newest = await tx.alumni_evidence_receipts.findFirst({
            where: {
              ...leafWhere(ctx),
              family,
              ...(family === 'METRIC_VALUES' && {
                definition_id: row.definition_id,
              }),
            },
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          });
          if (
            newest?.id !== row.id ||
            reviewed !== row.data_digest ||
            dataDigest(definition, members) !== row.data_digest
          ) {
            refused(
              'ALUMNI.EVIDENCE.SOURCE_CHANGED',
              'The records or a newer receipt changed this. Enter it again.',
            );
          }
          const done = await tx.alumni_evidence_receipt_verifications.findFirst(
            { where: { ...leafWhere(ctx), receipt_id: row.id } },
          );
          if (done) {
            refused('ALUMNI.EVIDENCE.VERSION_CONFLICT', 'Already verified.');
          }
          await tx.alumni_evidence_receipt_verifications.create({
            data: {
              ...leafWhere(ctx),
              receipt_id: row.id,
              entered_by: row.entered_by,
              verified_by: ctx.actorId,
              verified_at: new Date(),
            },
          });
          await this.audit(tx, ctx, 'alumni.evidence.verified', row.id);
          return {
            resultId: row.id,
            value: await receiptView(tx, ctx, row.id),
          };
        },
        (id) => receiptView(tx, ctx, id),
      ),
    );
  }

  private audit(
    tx: Prisma.TransactionClient,
    ctx: AlumniOutcomesContext,
    action: string,
    id: string,
  ) {
    return auditAlumniOutcomes(tx, ctx, action, {
      type: 'alumni_evidence_receipt',
      id,
    });
  }
}
