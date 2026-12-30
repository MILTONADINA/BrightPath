import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SERIALIZABLE,
  withRecordSchema,
} from '../record-boundary-common.helper';
import {
  NO_APPROVED_SETTLEMENT_EVIDENCE,
  assertStatementReceiptProfileApproved,
  type SettlementEvidenceReader,
} from './statement-receipt-settlement.helper';
import {
  RECEIPTS_MIGRATION,
  correctReceipt,
  issueReceipt,
  receiptView,
  scopedReceipt,
} from './statement-receipt-write.helper';
import {
  deliverReceipt,
  retrieveDeliveredReceipt,
} from './statement-receipt-delivery.helper';
import type {
  RecordBoundaryReceiptCorrectDto,
  RecordBoundaryReceiptDeliverDto,
  RecordBoundaryReceiptIssueDto,
} from './dto/statement-receipt.dto';

/**
 * Statement receipts (FR-034, BP-BLUEPRINT-0267-R01-AC-001). Issue, correction
 * and delivery are refused by the release profile before any domain read
 * (LB-05). Reads re-prove the reader's current authority every time.
 */
@Injectable()
export class RecordBoundaryStatementReceiptService {
  /** No approved source of authenticated settlement evidence exists (LB-05). */
  private readonly evidence: SettlementEvidenceReader =
    NO_APPROVED_SETTLEMENT_EVIDENCE;

  constructor(private readonly prisma: PrismaService) {}

  issue(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: RecordBoundaryReceiptIssueDto,
  ) {
    assertStatementReceiptProfileApproved();
    return withRecordSchema(RECEIPTS_MIGRATION, () =>
      this.prisma.$transaction(
        (tx) => issueReceipt(tx, actorId, tenantId, scope, dto, this.evidence),
        SERIALIZABLE,
      ),
    );
  }

  correct(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    receiptId: string,
    dto: RecordBoundaryReceiptCorrectDto,
  ) {
    assertStatementReceiptProfileApproved();
    return withRecordSchema(RECEIPTS_MIGRATION, () =>
      this.prisma.$transaction(
        (tx) =>
          correctReceipt(
            tx,
            actorId,
            tenantId,
            scope,
            receiptId,
            dto,
            this.evidence,
          ),
        SERIALIZABLE,
      ),
    );
  }

  deliver(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    receiptId: string,
    dto: RecordBoundaryReceiptDeliverDto,
  ) {
    assertStatementReceiptProfileApproved();
    return withRecordSchema(RECEIPTS_MIGRATION, () =>
      this.prisma.$transaction(
        (tx) => deliverReceipt(tx, actorId, tenantId, scope, receiptId, dto),
        SERIALIZABLE,
      ),
    );
  }

  /** Staff read: tenant AND the receipt's leaf school, proved at read time. */
  get(tenantId: string, scope: ActorOrganizationScope, receiptId: string) {
    return withRecordSchema(RECEIPTS_MIGRATION, () =>
      this.prisma.$transaction(async (tx) =>
        receiptView(
          tx,
          await scopedReceipt(tx, tenantId, scope, { id: receiptId }),
        ),
      ),
    );
  }

  /** Recipient read through a delivery: the recipient's authority is re-proved now. */
  getDelivered(actorId: string, tenantId: string, deliveryId: string) {
    return withRecordSchema(RECEIPTS_MIGRATION, () =>
      this.prisma.$transaction((tx) =>
        retrieveDeliveredReceipt(tx, actorId, tenantId, deliveryId),
      ),
    );
  }
}
