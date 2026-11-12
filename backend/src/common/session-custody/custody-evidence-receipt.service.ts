import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertReceiptHasNoSecret } from './evidence-receipt-filter.helper';
import {
  assertAuditFactsSafe,
  writeCustodyAuditEvent,
  type CustodyAuditInput,
} from './session-custody-audit.helper';
import { observeCustodyReceipt } from './session-custody-metrics.helper';

/**
 * BPA-SESSION-CUSTODY - append-only custody evidence receipts (FR-001, FR-007).
 *
 * Closed control-plane catalogue class: platform-level, never tenant-keyed,
 * written only by the backend operator path (spec Data Ownership). A replayed
 * or concurrent run converges on one row through UNIQUE (run_id) and UNIQUE
 * (claim, evidence_digest): the second writer reads the first.
 *
 * With an `audit` input the receipt and its control-plane audit event are
 * written in ONE transaction (BP-AUDIT-ATOMICITY-001). A converged replay
 * writes neither a second receipt nor a second audit event.
 */
export const CUSTODY_RECEIPT_STATUSES = [
  'PROPOSAL',
  'ACCEPTED',
  'REJECTED',
  'NO_CLAIM',
  'RECORDED',
] as const;
export type CustodyReceiptStatus = (typeof CUSTODY_RECEIPT_STATUSES)[number];

export interface CustodyReceiptInput {
  readonly runId: string;
  readonly claim: string;
  readonly status: CustodyReceiptStatus;
  readonly evidenceIds: readonly string[];
  readonly evidenceDigest: string;
}

@Injectable()
export class CustodyEvidenceReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: CustodyReceiptInput, audit?: CustodyAuditInput) {
    // Refuse, never redact: a secret-shaped field stops the write.
    assertReceiptHasNoSecret({
      claim: input.claim,
      status: input.status,
      evidence_ids: input.evidenceIds,
      evidence_digest: input.evidenceDigest,
    });
    if (audit) assertAuditFactsSafe(audit);
    const data = {
      run_id: input.runId,
      claim: input.claim,
      status: input.status,
      evidence_ids: [...input.evidenceIds],
      evidence_digest: input.evidenceDigest,
    };
    try {
      const row = audit
        ? await this.prisma.$transaction(async (tx) => {
            const created = await tx.custody_evidence_receipts.create({ data });
            await writeCustodyAuditEvent(tx, created, audit);
            return created;
          })
        : await this.prisma.custody_evidence_receipts.create({ data });
      observeCustodyReceipt(row?.created_at);
      return row;
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') throw error;
      const existing = await this.prisma.custody_evidence_receipts.findFirst({
        where: {
          OR: [
            { run_id: input.runId },
            { claim: input.claim, evidence_digest: input.evidenceDigest },
          ],
        },
      });
      if (!existing) throw error;
      return existing;
    }
  }

  /** Newest receipt for a claim (bounded to one row). */
  latest(claim: string) {
    return this.prisma.custody_evidence_receipts.findFirst({
      where: { claim },
      orderBy: { created_at: 'desc' },
    });
  }
}
