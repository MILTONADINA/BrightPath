import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeRecordReceiptDto } from './dto/provider-data-exchange.dto';
import {
  assertSameIntent,
  canonicalJson,
  isUniqueViolation,
  writeExchangeAudit,
} from './provider-data-exchange.helper';
import { toReceiptView } from './provider-data-exchange-view.helper';

const RECEIPT_SELECT = {
  id: true,
  submission_id: true,
  kind: true,
  external_reference: true,
  corrections: true,
  received_at: true,
  recorded_at: true,
} as const;

/** Only a submission that actually left BrightPath can have a regulator receipt. */
const RECEIPTABLE_STATUSES = ['sent', 'indeterminate'];

/**
 * FR-003: a regulator acceptance, rejection or correction request is stored as
 * a typed, append-only receipt linked to the original submission. A later
 * rejection after an acceptance appends a second receipt; the earlier one is
 * never edited (the table refuses UPDATE/DELETE). A correction is a new
 * submission (`corrects_submission_id`), never an overwrite of this one.
 */
@Injectable()
export class ProviderDataExchangeReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    actorId: string,
    tenantId: string,
    roles: string[],
    submissionId: string,
    dto: ProviderDataExchangeRecordReceiptDto,
  ) {
    assertProviderDataExchangeCapability(roles, CAP.RECEIPT_RECORD);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const scope = { tenant_id: tenantId, organization_id: organizationId };
    const presented = canonicalJson({
      submission_id: submissionId,
      kind: dto.kind,
      external_reference: dto.external_reference ?? null,
      corrections: dto.corrections,
      received_at: new Date(dto.received_at).toISOString(),
    });
    const replay = async () => {
      const prior = await this.prisma.exchange_receipts.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: RECEIPT_SELECT,
      });
      if (!prior) return null;
      assertSameIntent(
        canonicalJson({
          submission_id: prior.submission_id,
          kind: prior.kind,
          external_reference: prior.external_reference,
          corrections: prior.corrections,
          received_at: prior.received_at.toISOString(),
        }),
        presented,
      );
      return toReceiptView(prior);
    };
    const replayed = await replay();
    if (replayed) return replayed;

    const submission = await this.prisma.exchange_submissions.findFirst({
      where: { ...scope, id: submissionId },
      select: { id: true, status: true },
    });
    if (!submission) {
      throw new DomainException(
        ErrorCode.EXCHANGE_SUBMISSION_NOT_FOUND,
        'Submission not found',
      );
    }
    if (!RECEIPTABLE_STATUSES.includes(submission.status)) {
      throw new DomainException(
        ErrorCode.EXCHANGE_SUBMISSION_NOT_SENT,
        'A receipt can only follow a submission that was transmitted',
        { status: submission.status },
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.exchange_receipts.create({
          data: {
            ...scope,
            submission_id: submission.id,
            intent_id: dto.intent_id,
            kind: dto.kind,
            external_reference: dto.external_reference ?? null,
            corrections: dto.corrections as unknown as Prisma.InputJsonValue,
            received_at: new Date(dto.received_at),
            recorded_by: actorId,
          },
          select: RECEIPT_SELECT,
        });
        await writeExchangeAudit(tx, {
          tenantId,
          organizationId,
          actorId,
          action: 'exchange.receipt.recorded',
          resourceType: 'exchange_receipt',
          resourceId: row.id,
          outcome: 'success',
          facts: {
            submission_id: submission.id,
            kind: dto.kind,
            correction_count: dto.corrections.length,
          },
        });
        return toReceiptView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await replay();
      if (!winner) throw error;
      return winner;
    }
  }
}
