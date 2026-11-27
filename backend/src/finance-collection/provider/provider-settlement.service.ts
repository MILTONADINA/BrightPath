import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ProviderAdmissionService,
  PROVIDER_ROW,
} from './provider-admission.service';
import { recognizeSettlementInTx } from './provider-settlement.helper';

export interface ProviderSettlementFact {
  id: string;
  provider_intent_id: string;
  organization_id: string;
  provider_account_ref: string;
  /** Exact decimal string; never summed across currencies. */
  amount: string;
  currency: string;
  evidence_id: string;
  recognized_at: Date;
}

type SettlementRow = {
  id: string;
  provider_intent_id: string;
  organization_id: string;
  provider_account_ref: string;
  amount: Prisma.Decimal;
  currency: string;
  evidence_id: string;
  recognized_at: Date;
};

function toFact(row: SettlementRow): ProviderSettlementFact {
  return {
    id: row.id,
    provider_intent_id: row.provider_intent_id,
    organization_id: row.organization_id,
    provider_account_ref: row.provider_account_ref,
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    evidence_id: row.evidence_id,
    recognized_at: row.recognized_at,
  };
}

/**
 * FR-029 narrow surface for the ledger group. A settlement fact is distinct
 * from evidence and from initiation: it exists only from conclusive,
 * authenticated, account-bound evidence, one per intent. The ledger group
 * calls `recordFromEvidence` (idempotent) and `readForLedger`; it never
 * writes `provider_settlements` itself. Both take explicit tenant AND school.
 */
@Injectable()
export class ProviderSettlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly admissions: ProviderAdmissionService,
  ) {}

  /**
   * Recognize the settlement a recorded evidence row proves, or return null
   * when it is not conclusive (or the settle row is not activatable). Replays
   * return the intent's single existing fact.
   */
  async recordFromEvidence(
    tenantId: string,
    organizationId: string,
    evidenceId: string,
  ): Promise<ProviderSettlementFact | null> {
    if (!this.admissions.rowActive(PROVIDER_ROW.SETTLE)) return null;
    const row = await this.prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, tenantId);
      const evidence = await tx.provider_evidence.findFirst({
        where: {
          id: evidenceId,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
      });
      if (!evidence?.provider_intent_id) return null;
      const intent = await tx.provider_intents.findFirst({
        where: {
          id: evidence.provider_intent_id,
          tenant_id: tenantId,
          organization_id: organizationId,
        },
      });
      if (!intent) return null;
      return recognizeSettlementInTx(tx, intent, evidence);
    });
    return row ? toFact(row) : null;
  }

  /** Read one settlement fact inside one tenant and school (uniform 404). */
  async readForLedger(
    tenantId: string,
    organizationId: string,
    settlementId: string,
  ): Promise<ProviderSettlementFact> {
    const row = await this.prisma.provider_settlements.findFirst({
      where: {
        id: settlementId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
    });
    if (!row) throw new NotFoundException('Settlement not found');
    return toFact(row);
  }
}
