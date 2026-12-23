import { Prisma } from '@prisma/client';
import { governedPublicationCurrent } from './finance-governance-store.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canTransition,
  type OperationState,
  type ProviderEnvironment,
  type ProviderOperationDecisionFacts,
  type ProviderOperationFamily,
  type SeparatedOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';

/**
 * Feature 75 persistence for intents, effects and their append-only
 * transitions. Every query predicates tenant_id AND the leaf school
 * (organization_id): Prisma runs as service_role and bypasses RLS.
 */
export type ProviderOperationDb = Prisma.TransactionClient;

/** Upper bound on decision rows read for one exact key (bounded read). */
const DECISION_READ_LIMIT = 50;

export interface IntentRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  operation: string;
  intent_id: string;
  input_digest: string;
  state: string;
  decision_id: string;
  provider: string;
  account_ref: string;
  environment: string;
  country: string;
  amount_minor: bigint | null;
  currency: string | null;
  payer_id: string | null;
  recipient_ref: string | null;
  obligation_ref: string | null;
  requested_by: string;
  approved_by: string | null;
  version: number;
  created_at: Date;
  updated_at: Date;
}

export interface EffectRow {
  id: string;
  intent_ref: string;
  provider_ref: string | null;
  state: string;
  version: number;
}

export async function loadExactDecisions(
  db: ProviderOperationDb,
  tenantId: string,
  organizationId: string,
  family: ProviderOperationFamily,
  operation: string,
): Promise<ProviderOperationDecisionFacts[]> {
  const rows = await db.provider_operation_decisions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      family,
      operation,
    },
    orderBy: [{ valid_from: 'desc' }, { id: 'asc' }],
    take: DECISION_READ_LIMIT,
  });
  const current = [];
  for (const row of rows) {
    if (
      !row.governance_version_id ||
      (await governedPublicationCurrent(
        db,
        tenantId,
        organizationId,
        row.governance_version_id,
        new Date(),
      ))
    )
      current.push(row);
  }
  return current.map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    organizationId: r.organization_id,
    family: r.family as ProviderOperationFamily,
    operation: r.operation,
    provider: r.provider,
    accountRef: r.account_ref,
    environment: r.environment as ProviderEnvironment,
    country: r.country,
    currency: r.currency,
    validFrom: r.valid_from,
    validTo: r.valid_to,
    revokedAt: r.revoked_at,
  }));
}

export function findIntentByIntentId(
  db: ProviderOperationDb,
  tenantId: string,
  intentId: string,
): Promise<IntentRow | null> {
  return db.operation_intents.findUnique({
    where: {
      tenant_id_intent_id: { tenant_id: tenantId, intent_id: intentId },
    },
  });
}

/** Scoped lookup; another tenant's or school's id answers like an absent id. */
export async function findScopedIntent(
  db: ProviderOperationDb,
  tenantId: string,
  organizationIds: readonly string[] | 'tenant-wide',
  id: string,
): Promise<IntentRow> {
  const row: IntentRow | null = await db.operation_intents.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      ...(organizationIds === 'tenant-wide'
        ? {}
        : { organization_id: { in: [...organizationIds] } }),
    },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
      'Operation not found',
    );
  }
  return row;
}

export function findEffect(
  db: ProviderOperationDb,
  intent: Pick<IntentRow, 'tenant_id' | 'organization_id' | 'id'>,
): Promise<EffectRow | null> {
  return db.operation_effects.findFirst({
    where: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      intent_ref: intent.id,
    },
  });
}

export interface NewIntentData {
  tenantId: string;
  organizationId: string;
  operation: SeparatedOperation;
  intentId: string;
  inputDigest: string;
  decisionId: string;
  provider: string;
  accountRef: string;
  environment: ProviderEnvironment;
  country: string;
  amountMinor: bigint | null;
  currency: string | null;
  payerId: string | null;
  recipientRef: string | null;
  obligationRef: string | null;
  requestedBy: string;
}

/** Marker before effect (INV-CONC-002): intent + effect + first transition. */
export async function insertIntentWithEffect(
  tx: ProviderOperationDb,
  data: NewIntentData,
): Promise<{ intent: IntentRow; effect: EffectRow }> {
  const intent: IntentRow = await tx.operation_intents.create({
    data: {
      tenant_id: data.tenantId,
      organization_id: data.organizationId,
      operation: data.operation,
      intent_id: data.intentId,
      input_digest: data.inputDigest,
      state: 'REQUESTED',
      decision_id: data.decisionId,
      provider: data.provider,
      account_ref: data.accountRef,
      environment: data.environment,
      country: data.country,
      amount_minor: data.amountMinor,
      currency: data.currency,
      payer_id: data.payerId,
      recipient_ref: data.recipientRef,
      obligation_ref: data.obligationRef,
      requested_by: data.requestedBy,
    },
  });
  const effect = await tx.operation_effects.create({
    data: {
      tenant_id: data.tenantId,
      organization_id: data.organizationId,
      intent_ref: intent.id,
      state: 'REQUESTED',
      currency: data.currency,
    },
  });
  await tx.operation_effect_transitions.create({
    data: {
      tenant_id: data.tenantId,
      organization_id: data.organizationId,
      effect_ref: effect.id,
      sequence: 1,
      from_state: null,
      to_state: 'REQUESTED',
      actor_id: data.requestedBy,
    },
  });
  return { intent, effect };
}

/**
 * Conditional, monotonic transition of intent + effect. Returns false when
 * another request already moved it (the loser never dispatches).
 */
export async function transitionOperation(
  tx: ProviderOperationDb,
  intent: IntentRow,
  effect: EffectRow,
  to: OperationState,
  extra: { providerRef?: string | null; actorId?: string | null } = {},
): Promise<boolean> {
  const from = intent.state as OperationState;
  if (!canTransition(intent.operation as SeparatedOperation, from, to)) {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
      `An operation in state ${from} cannot become ${to}`,
    );
  }
  const now = new Date();
  const moved = await tx.operation_intents.updateMany({
    where: {
      id: intent.id,
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      state: from,
      version: intent.version,
    },
    data: { state: to, version: { increment: 1 }, updated_at: now },
  });
  if (moved.count !== 1) return false;
  await tx.operation_effects.updateMany({
    where: {
      id: effect.id,
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
    },
    data: {
      state: to,
      version: { increment: 1 },
      updated_at: now,
      ...(extra.providerRef ? { provider_ref: extra.providerRef } : {}),
    },
  });
  await tx.operation_effect_transitions.create({
    data: {
      tenant_id: intent.tenant_id,
      organization_id: intent.organization_id,
      effect_ref: effect.id,
      sequence: intent.version + 2,
      from_state: from,
      to_state: to,
      actor_id: extra.actorId ?? null,
    },
  });
  intent.state = to;
  intent.version += 1;
  effect.state = to;
  if (extra.providerRef) effect.provider_ref = extra.providerRef;
  return true;
}

/** Audit fact without payload: actor, tenant, school, operation, outcome. */
export function auditOperation(
  db: ProviderOperationDb,
  fact: {
    tenantId: string;
    organizationId: string | null;
    actorId: string | null;
    action: string;
    intentRef: string | null;
    operation: string;
    decisionId: string | null;
    outcome: string;
  },
): Promise<unknown> {
  return db.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      school_id: fact.organizationId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: 'provider_operation',
      resource_id: fact.intentRef,
      status: fact.outcome,
      changes: {
        operation: fact.operation,
        decision_id: fact.decisionId,
      },
    },
  });
}
