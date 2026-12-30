import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameCurrency,
  assertSameIntent,
  exactMoney,
} from '../finance-collection-intent.helper';
import { toAdjustmentResponse } from './ledger-adjustment.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import {
  assertConclusiveSettlement,
  loadLedgerSettlement,
  rethrowLedgerConstraint,
} from './ledger-headroom.helper';
import {
  assertReversalConserves,
  reversalDigest,
} from './ledger-reversal.helper';

/**
 * Authenticated provider reversal evidence. Only a provider-group verifier
 * that has checked the raw callback bytes, account routing, timestamp and
 * nonce may mint one (FR-023 / FR-028). A plain object is never accepted.
 */
export interface AuthenticatedProviderReversalEvidence {
  readonly tenantId: string;
  /** School the admitted merchant account routes to (FR-001 leaf scope). */
  readonly organizationId: string;
  readonly settlementId: string;
  readonly providerAccountRef: string;
  readonly providerEventId: string;
  readonly amount: string;
  readonly currency: string;
}

const minted = new WeakSet<object>();

/** For the provider verifier only, after authenticating the raw evidence. */
export function mintAuthenticatedProviderReversalEvidence(
  fields: AuthenticatedProviderReversalEvidence,
): AuthenticatedProviderReversalEvidence {
  const evidence = Object.freeze({ ...fields });
  minted.add(evidence);
  return evidence;
}

/** Verifier seam the provider group implements; no import of its files here. */
export abstract class ProviderReversalEvidenceVerifier {
  abstract verify(raw: unknown): Promise<AuthenticatedProviderReversalEvidence>;
}

/**
 * Default verifier: deny by default. No provider operation is admitted by an
 * approved release profile, so no provider reversal evidence is authentic.
 */
@Injectable()
export class DenyAllProviderReversalEvidenceVerifier extends ProviderReversalEvidenceVerifier {
  verify(): Promise<AuthenticatedProviderReversalEvidence> {
    return Promise.reject(
      new DomainException(
        ErrorCode.FINANCE_PROVIDER_EVIDENCE_REQUIRED,
        'No authenticated provider evidence source is admitted',
      ),
    );
  }
}

/** Deterministic intent id for one provider event on one account. */
function providerIntentId(e: AuthenticatedProviderReversalEvidence): string {
  const h = createHash('sha256')
    .update(`provider-reversal:${e.providerAccountRef}:${e.providerEventId}`)
    .digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Record one provider reversal as an applied ledger transition against its
 * captured source settlement, from authenticated evidence only. A replayed
 * event returns the prior fact. Without an approved allocation policy there
 * is no rule for which allocations a provider reversal unwinds, so a reversal
 * larger than the unallocated value is refused here and must be routed to
 * reconciliation by the provider group (open question in notes.md).
 */
export async function recordProviderReversal(
  prisma: PrismaService,
  evidence: AuthenticatedProviderReversalEvidence,
) {
  if (!minted.has(evidence)) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVIDER_EVIDENCE_REQUIRED,
      'Provider reversal requires authenticated evidence',
    );
  }
  const amount = exactMoney(evidence.amount);
  const intentId = providerIntentId(evidence);
  const digest = reversalDigest({
    settlement_id: evidence.settlementId,
    amount: evidence.amount,
    currency: evidence.currency,
    reason: 'Provider reversal',
    unwind: [],
    origin: 'provider',
    evidence_ref: evidence.providerEventId,
  });
  try {
    return await prisma.$transaction(async (tx) => {
      await lockFinanceTenantWriter(tx, evidence.tenantId);
      const replay = await tx.ledger_adjustments.findFirst({
        where: {
          tenant_id: evidence.tenantId,
          organization_id: evidence.organizationId,
          intent_id: intentId,
        },
      });
      if (replay) {
        assertSameIntent(replay.semantic_digest, digest);
        return toAdjustmentResponse(replay);
      }
      const settlement = await loadLedgerSettlement(tx, {
        tenantId: evidence.tenantId,
        settlementId: evidence.settlementId,
        scope: {
          tenantWide: false,
          organizationIds: [evidence.organizationId],
        },
      });
      if (
        settlement.origin !== 'provider' ||
        settlement.providerAccountRef !== evidence.providerAccountRef
      ) {
        throw new DomainException(
          ErrorCode.FINANCE_PROVIDER_EVIDENCE_REQUIRED,
          'The evidence is not bound to this settlement account',
        );
      }
      assertConclusiveSettlement(settlement);
      assertSameCurrency(settlement.currency, evidence.currency);
      await assertReversalConserves(tx, {
        tenantId: evidence.tenantId,
        settlement,
        amount,
        plan: [],
      });
      const now = new Date();
      const row = await tx.ledger_adjustments.create({
        data: {
          tenant_id: evidence.tenantId,
          organization_id: settlement.organizationId,
          kind: 'reversal',
          origin: 'provider',
          source_id: settlement.id,
          settlement_id: settlement.id,
          student_id: settlement.studentId,
          payer_ref: settlement.payerRef,
          amount,
          currency: evidence.currency,
          status: 'applied',
          reason: 'Provider reversal',
          evidence_ref: evidence.providerEventId,
          headroom_ref: `settlement:${settlement.id}`,
          intent_id: intentId,
          semantic_digest: digest,
          requested_by: null,
          decided_at: now,
        },
      });
      await writeLedgerAudit(tx, {
        tenantId: evidence.tenantId,
        actorId: null,
        resourceType: 'LedgerReversal',
        resourceId: row.id,
        action: 'finance.reversal.provider_recorded',
      });
      return toAdjustmentResponse(row);
    });
  } catch (error) {
    return rethrowLedgerConstraint(error);
  }
}
