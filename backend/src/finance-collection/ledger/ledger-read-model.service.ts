import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  FinanceLedgerObligationBalanceDto,
  FinanceLedgerReceiptDto,
  FinanceLedgerReconciliationDto,
  FinanceLedgerReconciliationQueryDto,
} from './dto/ledger-read-model.dto';
import {
  loadLedgerObligation,
  loadLedgerSettlement,
} from './ledger-headroom.helper';
import {
  reconcileByCurrency,
  toObligationBalance,
  toReceipt,
} from './ledger-read-model.helper';

/**
 * FR-010 read model. Balance, receipt and reconciliation are derived only
 * from ledger facts, inside the caller's tenant and schools, and each read
 * runs in one transaction so its numbers come from one snapshot.
 */
@Injectable()
export class FinanceLedgerReadModelService {
  constructor(private readonly prisma: PrismaService) {}

  balance(
    obligationId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ): Promise<FinanceLedgerObligationBalanceDto> {
    return this.prisma.$transaction(async (tx) =>
      toObligationBalance(
        await loadLedgerObligation(tx, {
          tenantId,
          obligationId,
          scope,
          requireOpen: false,
        }),
      ),
    );
  }

  receipt(
    settlementId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ): Promise<FinanceLedgerReceiptDto> {
    return this.prisma.$transaction(async (tx) =>
      toReceipt(
        await loadLedgerSettlement(tx, { tenantId, settlementId, scope }),
      ),
    );
  }

  reconciliation(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceLedgerReconciliationQueryDto,
  ): Promise<FinanceLedgerReconciliationDto> {
    return this.prisma.$transaction((tx) =>
      reconcileByCurrency(tx, {
        tenantId,
        scope,
        organizationId: query.organization_id,
        currency: query.currency,
      }),
    );
  }
}
