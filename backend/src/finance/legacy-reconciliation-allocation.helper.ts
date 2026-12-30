import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ModuleRef } from '@nestjs/core';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FinanceLedgerAllocationService } from '../finance-collection/ledger/ledger-allocation.service';
import { LEDGER_CAPABILITY } from '../finance-collection/ledger/ledger.constants';
import type {
  FinanceLedgerAllocateDto,
  FinanceLedgerAllocateResponseDto,
} from '../finance-collection/ledger/dto/ledger-allocation.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { financeForbidden } from './finance-refusal';

/**
 * FR-028: the legacy explicit reconciliation writers
 * (`POST /finance/reconciliation`, `POST /finance/reconciliation/match`) wrote
 * `invoices.amount_paid`/`balance` themselves. They now carry the effect of
 * their list-A replacement `POST /finance/settlements/:id/allocations`: one
 * explicit allocation fact through FinanceLedgerAllocationService, with the
 * settlement's exact currency, an intent-shaped idempotency id and the
 * `finance.settlement.allocate` capability read from the grant store.
 *
 * They can only delegate when the legacy payment has a ledger settlement
 * identity. `collection_settlements.source_payment_id` is that link (the same
 * identity `refund-approval-headroom.helper.ts` reads). A payment with no
 * linked settlement — every payment until the spec's step-2 backfill runs — has
 * no authoritative ledger value to allocate, so the route answers the standard
 * disabled response instead of writing an invoice. Amount, student or reference
 * inference is never used: a manual fact may not impersonate an unproven
 * provider receipt (FR-021, BP-BLUEPRINT-0259-R01-AC-001).
 */

const logger = new Logger('finance.access.denied');

/** Ledger port with the exact shape of FinanceLedgerAllocationService. */
export interface LegacyLedgerAllocationPort {
  allocate(
    settlementId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceLedgerAllocateDto,
  ): Promise<FinanceLedgerAllocateResponseDto>;
}

/** Capability port with the shape of FinanceCollectionCapabilityService. */
export interface LegacyAllocationCapability {
  organizationsWith(
    tenantId: string,
    actorId: string,
    capability: typeof LEDGER_CAPABILITY.SETTLEMENT_ALLOCATE,
  ): Promise<string[]>;
}

/** Settlement lookup surface (a Prisma delegate), narrowed to what it reads. */
export interface LegacySettlementLookup {
  collection_settlements: Pick<
    PrismaService['collection_settlements'],
    'findFirst'
  >;
}

export interface LegacySettlementIdentity {
  settlementId: string;
  amount: Prisma.Decimal;
  currency: string;
}

/** One request of a legacy explicit writer. */
export interface LegacyAllocationRequest {
  tenantId: string;
  actorId?: string;
  paymentId: string;
  obligationId: string;
  /** Omitted by the full-amount match route: the settlement's amount applies. */
  amount?: string;
}

/** Deny with the registered 404 and log the reason only (no identifiers). */
function deny(reason: string): never {
  logger.warn(
    JSON.stringify({
      event: 'finance.access.denied',
      operationId: 'finance.settlement.allocate',
      reason,
    }),
  );
  throw disabledOperation();
}

/**
 * A money delegation is only ever leaf-scoped: an empty or tenant-wide list
 * would let one school's settlement value reach another. The capability read
 * yields an explicit school list, so an empty one is a refusal, never a scope
 * widened to the tenant.
 */
function leafScope(organizationIds: string[]): ActorOrganizationScope {
  if (organizationIds.length === 0) {
    logger.warn(
      JSON.stringify({
        event: 'finance.access.denied',
        operationId: 'finance.settlement.allocate',
        reason: 'allocator_capability_missing',
      }),
    );
    throw financeForbidden(
      'The finance capability for this operation is required.',
    );
  }
  return { tenantWide: false, organizationIds: [...organizationIds] };
}

/**
 * The ledger settlement carrying this legacy payment in the caller's schools.
 * Null means no authoritative ledger identity exists, which the caller refuses.
 */
export async function findLegacyPaymentSettlement(
  db: LegacySettlementLookup,
  args: {
    tenantId: string;
    paymentId: string;
    scope: ActorOrganizationScope;
  },
): Promise<LegacySettlementIdentity | null> {
  const row = await db.collection_settlements.findFirst({
    where: {
      tenant_id: args.tenantId,
      source_payment_id: args.paymentId,
      organization_id: { in: args.scope.organizationIds },
    },
    select: { id: true, amount: true, currency: true },
  });
  if (!row) return null;
  return {
    settlementId: row.id,
    amount: new Prisma.Decimal(row.amount),
    currency: row.currency,
  };
}

/**
 * The legacy routes carry no client intent id, so the intent is derived from
 * the request itself: one (settlement, obligation, amount) triple is one
 * ZERO_OR_ONE effect and its replay returns the recorded allocation instead of
 * a second one. Returns a version-5-shaped UUID.
 */
export function legacyAllocationIntentId(args: {
  tenantId: string;
  settlementId: string;
  obligationId: string;
  amount: string;
}): string {
  const digest = createHash('sha256')
    .update(
      JSON.stringify([
        'finance.settlement.allocate',
        args.tenantId,
        args.settlementId,
        args.obligationId,
        args.amount,
      ]),
    )
    .digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/** Exact `\d+\.\d{2}` transport value; never rounded and never zero. */
export function ledgerAllocationAmount(value: Prisma.Decimal.Value): string {
  const amount = new Prisma.Decimal(value);
  if (!amount.isFinite() || amount.lessThanOrEqualTo(0)) {
    throw new DomainException(
      ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      'Amount must be greater than zero',
    );
  }
  if (amount.decimalPlaces() > 2) {
    throw new DomainException(
      ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
      'Amount is not exactly representable in the settlement currency',
    );
  }
  return amount.toFixed(2);
}

/**
 * The ledger allocation service and the capability store live in modules the
 * legacy finance module does not import. Resolve them from the running
 * application graph; an unresolved or empty answer refuses, it never falls back
 * to a legacy writer.
 */
function resolveFromGraph<T>(
  moduleRef: Pick<ModuleRef, 'get'>,
  token: new (...args: never[]) => T,
): T | null {
  try {
    return moduleRef.get(token, { strict: false });
  } catch {
    return null;
  }
}

async function allocatorScope(
  moduleRef: Pick<ModuleRef, 'get'>,
  tenantId: string,
  actorId: string,
): Promise<ActorOrganizationScope> {
  const capability = resolveFromGraph(
    moduleRef,
    FinanceCollectionCapabilityService,
  );
  const organizationIds = capability
    ? await capability.organizationsWith(
        tenantId,
        actorId,
        LEDGER_CAPABILITY.SETTLEMENT_ALLOCATE,
      )
    : [];
  return leafScope(organizationIds);
}

/**
 * Delegate one legacy explicit reconciliation/match to the ledger. Returns the
 * allocation response; writes no invoice, payment, refund or credit row.
 */
export async function delegateLegacyAllocation(
  db: LegacySettlementLookup,
  moduleRef: Pick<ModuleRef, 'get'>,
  request: LegacyAllocationRequest,
): Promise<FinanceLedgerAllocateResponseDto> {
  const tenantId = requireTenantId(request.tenantId);
  const actorId = requireActorId(request.actorId);
  const scope = await allocatorScope(moduleRef, tenantId, actorId);
  const settlement = await findLegacyPaymentSettlement(db, {
    tenantId,
    paymentId: request.paymentId,
    scope,
  });
  if (!settlement) deny('legacy_settlement_unmapped');
  const amount = ledgerAllocationAmount(request.amount ?? settlement.amount);
  const allocations = resolveFromGraph(
    moduleRef,
    FinanceLedgerAllocationService,
  );
  if (!allocations) deny('ledger_allocation_unavailable');
  return allocations.allocate(
    settlement.settlementId,
    tenantId,
    scope,
    actorId,
    {
      intent_id: legacyAllocationIntentId({
        tenantId,
        settlementId: settlement.settlementId,
        obligationId: request.obligationId,
        amount,
      }),
      currency: settlement.currency,
      lines: [{ obligation_id: request.obligationId, amount }],
    },
  );
}
