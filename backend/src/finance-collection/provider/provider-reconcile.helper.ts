import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  ProviderEvidenceConflict,
  ProviderIntentState,
} from './dto/finance-collection-provider.dto';
import {
  PROVIDER_RECONCILE_DEFAULT_LIMIT,
  PROVIDER_RECONCILE_MAX_LIMIT,
  type FinanceCollectionProviderReconcileIntentDto,
  type FinanceCollectionProviderReconcileListQueryDto,
  type FinanceCollectionProviderReconcilePageDto,
} from './dto/provider-reconcile.dto';
import type {
  ProviderAdapter,
  VerifiedProviderEvent,
} from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { writeProviderAudit } from './provider-audit.helper';
import {
  applyEvidence,
  classifyEvidence,
  markReplayConflict,
} from './provider-callback-evidence.helper';
import { PROVIDER_CALL_TIMEOUT_MS } from './provider-intent-dispatch.helper';
import {
  isConclusiveSettlementEvidence,
  recognizeSettlementInTx,
} from './provider-settlement.helper';

type Tx = Prisma.TransactionClient;

/** Audit action of one reconciliation check (opaque ids only). */
export const RECONCILE_AUDIT_ACTION = 'payment.intent.reconcile_checked';
/** Recorded evidence rows read per reconcile; more fails closed. */
const EVIDENCE_READ_BOUND = 50;
const EXACT = /^(0|[1-9]\d{0,12})\.\d{2}$/;
const CURRENCY = /^[A-Z]{3}$/;

/**
 * Optional authenticated status query of an adapter (FR-026). The adapter owns
 * its authenticated channel to the provider; the answer it returns is
 * authenticated status, never a client redirect, SMS or prompt. No live
 * adapter exists and the sandbox adapter does not implement it, so by default
 * no status can be learned and an intent stays indeterminate.
 */
export interface ProviderStatusQueryRequest {
  readonly admission: ProviderOperationAdmission;
  readonly effect_id: string;
  readonly provider_reference: string | null;
}
export type ProviderStatusAnswer =
  | { readonly authenticated: true; readonly event: VerifiedProviderEvent }
  | { readonly authenticated: false };
export interface ProviderStatusQueryCapable {
  queryStatus(
    request: ProviderStatusQueryRequest,
  ): Promise<ProviderStatusAnswer>;
}

export function supportsStatusQuery(
  adapter: ProviderAdapter,
): adapter is ProviderAdapter & ProviderStatusQueryCapable {
  return (
    typeof (adapter as Partial<ProviderStatusQueryCapable>).queryStatus ===
    'function'
  );
}

export type StatusOutcome =
  | { kind: 'unknown' }
  | { kind: 'event'; event: VerifiedProviderEvent; digest: string };

export interface ReconcileIntentRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  effect_id: string;
  catalogue_operation_id: string;
  provider_account_ref: string;
  provider_reference: string | null;
  state: string;
  reserved_amount: Prisma.Decimal;
  currency: string;
  evidence_conflict: string | null;
  version: number;
  created_at: Date;
}

/** Digest of the authenticated status answer (stable key order). */
export function statusDigest(event: VerifiedProviderEvent): string {
  const canonical = Object.keys(event)
    .sort()
    .map((key) => [key, event[key as keyof VerifiedProviderEvent] ?? null]);
  return createHash('sha256')
    .update(JSON.stringify(['provider.status', canonical]))
    .digest('hex');
}

/**
 * Ask the adapter once, bounded. A thrown error, timeout, unauthenticated
 * answer or an answer about another effect is `unknown`: nothing changes.
 * This never calls `initiate`, so reconciliation can never create a charge.
 */
export async function queryStatusOnce(
  adapter: ProviderAdapter,
  admission: ProviderOperationAdmission,
  row: ReconcileIntentRow,
): Promise<StatusOutcome> {
  if (!supportsStatusQuery(adapter)) return { kind: 'unknown' };
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<ProviderStatusAnswer>((resolve) => {
    timer = setTimeout(
      () => resolve({ authenticated: false }),
      PROVIDER_CALL_TIMEOUT_MS,
    );
  });
  try {
    const call = adapter
      .queryStatus({
        admission,
        effect_id: row.effect_id,
        provider_reference: row.provider_reference,
      })
      .catch((): ProviderStatusAnswer => ({ authenticated: false }));
    const answer = await Promise.race([call, timeout]);
    if (!answer.authenticated) return { kind: 'unknown' };
    const { event } = answer;
    if (event.merchant_reference !== row.effect_id) return { kind: 'unknown' };
    return { kind: 'event', event, digest: statusDigest(event) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function scopeOf(row: ReconcileIntentRow) {
  return {
    id: row.id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
  };
}

async function quarantine(
  tx: Tx,
  row: ReconcileIntentRow,
  conflict: ProviderEvidenceConflict,
) {
  await tx.provider_intents.updateMany({
    where: { ...scopeOf(row), state: 'indeterminate' },
    data: {
      evidence_conflict: conflict,
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
}

/**
 * Record an authenticated status answer as evidence, exactly like a callback
 * (FR-023): the replay guard is (account, provider event id); an identical
 * replay is a no-op, a different answer under the same event id quarantines
 * both referenced intents within the admission. The evidence is then applied
 * by the shared evidence helper.
 */
export async function recordStatusEvidenceInTx(
  tx: Tx,
  admission: ProviderOperationAdmission,
  row: ReconcileIntentRow,
  event: VerifiedProviderEvent,
  digest: string,
  settleActive: boolean,
): Promise<void> {
  const prior = await tx.provider_evidence.findFirst({
    where: {
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      provider_account_ref: admission.merchant_account_ref,
      provider_event_id: event.provider_event_id,
    },
  });
  if (prior) {
    if (prior.canonical_digest !== digest) {
      await markReplayConflict(tx, admission, prior.provider_intent_id, row);
    }
    return; // the recorded event already resolved this intent once
  }
  const verification = classifyEvidence(event, admission, row);
  const evidence = await tx.provider_evidence.create({
    data: {
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      catalogue_operation_id: admission.catalogue_operation_id,
      provider_account_ref: admission.merchant_account_ref,
      reported_account_ref: event.account_ref.slice(0, 120),
      provider_event_id: event.provider_event_id,
      provider_intent_id: row.id,
      canonical_digest: digest,
      verification,
      kind: event.status,
      reported_amount:
        event.amount && EXACT.test(event.amount)
          ? new Prisma.Decimal(event.amount)
          : null,
      reported_currency:
        event.currency && CURRENCY.test(event.currency) ? event.currency : null,
    },
  });
  await writeProviderAudit(tx, {
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    actorId: null,
    action:
      verification === 'verified'
        ? 'payment.evidence.accepted'
        : 'payment.evidence.rejected',
    resourceType: 'FinanceProviderEvidence',
    resourceId: evidence.id,
    reasonClass: verification === 'verified' ? undefined : verification,
  });
  await applyEvidence(
    tx,
    row,
    evidence,
    verification,
    event.status,
    settleActive,
  );
}

/**
 * Resolve an indeterminate, unquarantined intent from evidence already
 * recorded for it (authenticated callbacks or status answers). Success and
 * failure together quarantine it; conclusive success settles once (only when
 * the settle row is active); authenticated failure alone fails and releases
 * the reservation. Anything else, including more evidence than the bound,
 * leaves the intent indeterminate with its reservation held.
 */
export async function resolveFromRecordedEvidenceInTx(
  tx: Tx,
  row: ReconcileIntentRow,
  settleActive: boolean,
  actorId: string,
): Promise<void> {
  if (row.state !== 'indeterminate' || row.evidence_conflict !== null) return;
  const evidence = await tx.provider_evidence.findMany({
    where: {
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      provider_intent_id: row.id,
      verification: 'verified',
      kind: { in: ['succeeded', 'failed'] },
    },
    orderBy: { received_at: 'asc' },
    take: EVIDENCE_READ_BOUND + 1,
  });
  if (evidence.length === 0 || evidence.length > EVIDENCE_READ_BOUND) return;
  const successes = evidence.filter((e) => e.kind === 'succeeded');
  const failures = evidence.filter((e) => e.kind === 'failed');
  if (successes.length > 0 && failures.length > 0) {
    return quarantine(tx, row, 'contradictory_evidence');
  }
  const conclusive = successes.find((e) =>
    isConclusiveSettlementEvidence(row, e),
  );
  if (conclusive) {
    if (settleActive) await recognizeSettlementInTx(tx, row, conclusive);
    return;
  }
  if (successes.length > 0) return;
  const failed = await tx.provider_intents.updateMany({
    where: { ...scopeOf(row), state: 'indeterminate', evidence_conflict: null },
    data: {
      state: 'failed',
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
  if (failed.count !== 1) return;
  await writeProviderAudit(tx, {
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    actorId,
    action: 'payment.intent.failed',
    resourceType: 'FinanceProviderIntent',
    resourceId: row.id,
    reasonClass: 'reconciled_provider_failure',
  });
}

/** Closed outcome class of one reconcile check (audit reason, no payload). */
export function reconcileOutcomeClass(row: ReconcileIntentRow): string {
  if (row.evidence_conflict !== null) return 'quarantined';
  if (row.state === 'settled') return 'settled';
  if (row.state === 'failed') return 'failed';
  if (row.state === 'reserved') return 'not_dispatched';
  return 'still_indeterminate';
}

/** In-transaction audit of the check itself: opaque ids, closed outcome. */
export function writeReconcileAudit(
  tx: Tx,
  row: ReconcileIntentRow,
  actorId: string,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: row.tenant_id,
      school_id: row.organization_id,
      user_id: actorId,
      action: RECONCILE_AUDIT_ACTION,
      resource_type: 'FinanceProviderIntent',
      resource_id: row.id,
      status: 'success',
      error_message: reconcileOutcomeClass(row),
    },
  });
}

export function isConclusive(row: ReconcileIntentRow): boolean {
  return (
    (row.state === 'settled' || row.state === 'failed') &&
    row.evidence_conflict === null
  );
}

export function toReconcileIntent(
  row: ReconcileIntentRow,
  settlementId: string | null,
  lastCheckedAt: Date | null,
): FinanceCollectionProviderReconcileIntentDto {
  return {
    id: row.id,
    effect_id: row.effect_id,
    state: row.state as ProviderIntentState,
    reserved: {
      amount: new Prisma.Decimal(row.reserved_amount).toFixed(2),
      currency: row.currency,
    },
    ledger_settlement_id: settlementId,
    evidence_conflict: (row.evidence_conflict ??
      null) as ProviderEvidenceConflict | null,
    created_at: row.created_at.toISOString(),
    last_checked_at: lastCheckedAt ? lastCheckedAt.toISOString() : null,
    version: row.version,
  };
}

/** Settlement fact ids and last check times for a bounded set of intents. */
export async function decorateIntents(
  db: Tx,
  tenantId: string,
  organizationIds: string[],
  rows: ReconcileIntentRow[],
): Promise<FinanceCollectionProviderReconcileIntentDto[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [settlements, checks] = await Promise.all([
    db.provider_settlements.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: organizationIds },
        provider_intent_id: { in: ids },
      },
      select: { id: true, provider_intent_id: true },
      take: ids.length,
    }),
    db.audit_logs.groupBy({
      by: ['resource_id'],
      where: {
        tenant_id: tenantId,
        school_id: { in: organizationIds },
        action: RECONCILE_AUDIT_ACTION,
        resource_type: 'FinanceProviderIntent',
        resource_id: { in: ids },
      },
      _max: { created_at: true },
    }),
  ]);
  const settled = new Map(settlements.map((s) => [s.provider_intent_id, s.id]));
  const checked = new Map(
    checks.map((c) => [c.resource_id, c._max?.created_at ?? null]),
  );
  return rows.map((row) =>
    toReconcileIntent(
      row,
      settled.get(row.id) ?? null,
      checked.get(row.id) ?? null,
    ),
  );
}

/** Bounded cursor page (≤100) in the caller's schools, declared completeness. */
export async function listReconcileIntents(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FinanceCollectionProviderReconcileListQueryDto,
): Promise<FinanceCollectionProviderReconcilePageDto> {
  const limit = Math.min(
    query.limit ?? PROVIDER_RECONCILE_DEFAULT_LIMIT,
    PROVIDER_RECONCILE_MAX_LIMIT,
  );
  const rows = await prisma.provider_intents.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
      state: query.state ?? 'indeterminate',
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    items: await decorateIntents(prisma, tenantId, scope.organizationIds, page),
    next_cursor: hasMore ? page[page.length - 1].id : null,
    complete: !hasMore,
  };
}
