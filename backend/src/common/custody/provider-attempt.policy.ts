/**
 * Feature 26 FR-003 (BP-AUDIT-ATOMICITY-001).
 *
 * Before an irreversible provider request the reservation/attempt fact is
 * durable (written with its audit fact through runAtomicAuditedMutation).
 * After initiation an audit/outcome failure never undoes or relabels the
 * external world: the attempt keeps its last durable state, new effects for
 * that capability stop (deny), and a least-privileged reconciler records the
 * eventual outcome from provider evidence. Reconciliation is never disabled.
 *
 * No live provider is called here: the request goes through an injected
 * sandbox/adapter port (IrreversibleProviderAdapter).
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { isProvenNoEffect } from '../errors/proven-no-effect-conflict.exception';
import {
  runAtomicAuditedMutation,
  type AuditScope,
} from './audit-atomicity.helper';

export const PROVIDER_ATTEMPT_AUDIT_CLASS = 'ProviderAttempt';

/** RESERVED is the durable pre-attempt fact; ACCEPTED/REJECTED are terminal. */
export type ProviderAttemptStatus =
  'RESERVED' | 'INDETERMINATE' | 'ACCEPTED' | 'REJECTED';

const TERMINAL: ReadonlySet<ProviderAttemptStatus> = new Set([
  'ACCEPTED',
  'REJECTED',
]);

export interface ProviderAttemptRequest {
  scope: AuditScope & { schoolId: string };
  /** Catalogue capability the effect belongs to (kill-switch unit). */
  capability: string;
  intentId: string;
  /** Server-issued effect id (FR-016); never caller-selected. */
  effectId: string;
  actorId: string | null;
}

export interface ReservedAttempt {
  attemptId: string;
  generation: number;
}

/** Provider answer as reported by the sandbox/adapter. */
export interface ProviderInitiationResult {
  outcome: 'ACCEPTED' | 'REJECTED';
  providerReference: string | null;
}

export interface IrreversibleProviderAdapter {
  initiate(ctx: {
    attemptId: string;
    effectId: string;
  }): Promise<ProviderInitiationResult>;
}

export interface ProviderAttemptStore {
  /** Durable reservation + audit fact in one transaction. */
  reserve(request: ProviderAttemptRequest): Promise<ReservedAttempt>;
  /** Compare-and-set from `expected`; resolves false when it lost the CAS. */
  recordOutcome(
    request: ProviderAttemptRequest,
    attempt: ReservedAttempt,
    expected: ProviderAttemptStatus,
    next: ProviderAttemptStatus,
    providerReference: string | null,
  ): Promise<boolean>;
}

export interface CapabilityEffectHalt {
  isHalted(tenantId: string, capability: string): Promise<boolean>;
  halt(tenantId: string, capability: string, reason: HaltReason): Promise<void>;
}

export type HaltReason = 'AUDIT_AFTER_INITIATION_FAILED';

export type ProviderAttemptResult =
  | { kind: 'RECORDED'; attemptId: string; status: ProviderAttemptStatus }
  | {
      kind: 'PENDING_RECONCILIATION';
      attemptId: string;
      /**
       * RECORDED: the outcome write failed and the capability is halted.
       * NOT_REQUIRED: a concurrent reconciler won the CAS; nothing failed.
       * FAILED: even the halt could not be persisted (alert-worthy).
       */
      halt: 'RECORDED' | 'NOT_REQUIRED' | 'FAILED';
    };

/** Pure: may a new irreversible effect start? Unknown halt state denies. */
export function decideNewEffect(
  halted: boolean | 'UNKNOWN',
): 'PROCEED' | 'DENY_HALTED' {
  return halted === false ? 'PROCEED' : 'DENY_HALTED';
}

/** Pure: what an audit failure after initiation does (FR-003). */
export const AFTER_INITIATION_AUDIT_FAILURE = Object.freeze({
  undoExternalEffect: false,
  relabelAttempt: false,
  stopNewEffects: true,
  reconcile: true,
});

export function effectsStopped(): DomainException {
  return new DomainException(
    ErrorCode.PROVIDER_EFFECTS_STOPPED,
    'New requests for this capability are paused while earlier ones are reconciled',
  );
}

function attemptUnrecorded(cause: unknown): DomainException {
  const ex = new DomainException(
    ErrorCode.PROVIDER_ATTEMPT_UNRECORDED,
    'The request could not be recorded and was not sent',
  );
  // No provider call happened; the marker passes through only when the
  // reservation transaction itself proved it rolled back.
  if (isProvenNoEffect(cause))
    Object.assign(ex, { provenNoEffect: true as const });
  return ex;
}

/**
 * Orchestrates one irreversible attempt: halt check → durable reservation →
 * provider initiation → outcome CAS. Throws only BEFORE initiation; after
 * initiation it always resolves, because the external world may have changed.
 */
export async function runIrreversibleProviderAttempt(
  deps: {
    store: ProviderAttemptStore;
    halt: CapabilityEffectHalt;
    adapter: IrreversibleProviderAdapter;
  },
  request: ProviderAttemptRequest,
): Promise<ProviderAttemptResult> {
  let halted: boolean | 'UNKNOWN';
  try {
    halted = await deps.halt.isHalted(
      request.scope.tenantId,
      request.capability,
    );
  } catch {
    halted = 'UNKNOWN';
  }
  if (decideNewEffect(halted) !== 'PROCEED') throw effectsStopped();

  let attempt: ReservedAttempt;
  try {
    attempt = await deps.store.reserve(request);
  } catch (cause) {
    throw attemptUnrecorded(cause);
  }

  // ---- initiation boundary: nothing below may throw or relabel ----
  let next: ProviderAttemptStatus;
  let reference: string | null = null;
  try {
    const answer = await deps.adapter.initiate({
      attemptId: attempt.attemptId,
      effectId: request.effectId,
    });
    next = answer.outcome;
    reference = answer.providerReference;
  } catch {
    // Timeout or lost response: the provider may have acted.
    next = 'INDETERMINATE';
  }

  let write: 'RECORDED' | 'CAS_LOST' | 'FAILED';
  try {
    const won = await deps.store.recordOutcome(
      request,
      attempt,
      'RESERVED',
      next,
      reference,
    );
    write = won ? 'RECORDED' : 'CAS_LOST';
  } catch {
    write = 'FAILED';
  }
  if (write === 'RECORDED') {
    return { kind: 'RECORDED', attemptId: attempt.attemptId, status: next };
  }
  if (write === 'CAS_LOST') {
    return {
      kind: 'PENDING_RECONCILIATION',
      attemptId: attempt.attemptId,
      halt: 'NOT_REQUIRED',
    };
  }
  // Audit/outcome write failed after initiation: stop new effects, keep the
  // RESERVED fact as-is, and leave the outcome to reconciliation.
  let halt: 'RECORDED' | 'FAILED' = 'RECORDED';
  try {
    await deps.halt.halt(
      request.scope.tenantId,
      request.capability,
      'AUDIT_AFTER_INITIATION_FAILED',
    );
  } catch {
    halt = 'FAILED';
  }
  return { kind: 'PENDING_RECONCILIATION', attemptId: attempt.attemptId, halt };
}

// ---------------------------------------------------------------- reconcile

/** Closed permission set of the least-privileged reconciler. */
export const RECONCILER_PERMISSIONS = Object.freeze([
  'provider.status.read',
  'provider_attempt.outcome.record',
] as const);
export type ReconcilerPermission = (typeof RECONCILER_PERMISSIONS)[number];

export function reconcilerMay(
  operation: string,
): operation is ReconcilerPermission {
  return (RECONCILER_PERMISSIONS as readonly string[]).includes(operation);
}

/** What the reconciler observed from the provider's status API. */
export type ProviderObservation =
  'ACCEPTED' | 'REJECTED' | 'NOT_FOUND' | 'UNAVAILABLE';

export type ReconciliationDecision =
  | { action: 'RECORD'; next: 'ACCEPTED' | 'REJECTED' }
  | { action: 'NO_CHANGE' }
  | { action: 'ESCALATE_CONFLICT' };

/**
 * Pure. Records only evidence-backed terminal outcomes; never initiates,
 * never resends, never relabels a terminal state. NOT_FOUND/UNAVAILABLE keep
 * the attempt open (no blind resend, BP-BLUEPRINT-0288-R02-AC-001).
 */
export function decideReconciliation(
  current: ProviderAttemptStatus,
  observed: ProviderObservation,
): ReconciliationDecision {
  if (observed === 'NOT_FOUND' || observed === 'UNAVAILABLE')
    return { action: 'NO_CHANGE' };
  if (TERMINAL.has(current)) {
    return current === observed
      ? { action: 'NO_CHANGE' }
      : { action: 'ESCALATE_CONFLICT' };
  }
  return { action: 'RECORD', next: observed };
}

/**
 * Apply one reconciliation observation through the store's CAS. Runs even
 * while the capability is halted; it can only record, never initiate.
 */
export async function reconcileAttempt(
  store: Pick<ProviderAttemptStore, 'recordOutcome'>,
  request: ProviderAttemptRequest,
  attempt: ReservedAttempt,
  current: ProviderAttemptStatus,
  observed: ProviderObservation,
): Promise<ReconciliationDecision & { recorded: boolean }> {
  const decision = decideReconciliation(current, observed);
  if (decision.action !== 'RECORD') return { ...decision, recorded: false };
  const recorded = await store.recordOutcome(
    request,
    attempt,
    current,
    decision.next,
    null,
  );
  return { ...decision, recorded };
}

// ------------------------------------------------- Prisma-backed store port

/**
 * Structural view of the proposed custody_provider_attempts delegate
 * (models.prisma in the stage dir). Remove the cast once the model exists.
 */
interface AttemptDelegate {
  create(args: {
    data: Record<string, unknown>;
    select: { id: true; generation: true };
  }): Promise<{ id: string; generation: number }>;
  updateMany(args: {
    where: Record<string, unknown>;
    data: Record<string, unknown>;
  }): Promise<{ count: number }>;
}

function attempts(tx: Prisma.TransactionClient): AttemptDelegate {
  return (tx as unknown as { custody_provider_attempts: AttemptDelegate })
    .custody_provider_attempts;
}

/** Thrown inside the outcome transaction so a lost CAS writes no audit row. */
class AttemptCasLost extends Error {}

export function prismaProviderAttemptStore(
  prisma: Pick<PrismaClient, '$transaction'>,
): ProviderAttemptStore {
  return {
    reserve: (request) =>
      runAtomicAuditedMutation(prisma, {
        auditClass: PROVIDER_ATTEMPT_AUDIT_CLASS,
        scope: request.scope,
        mutate: async (tx) => {
          const row = await attempts(tx).create({
            data: {
              tenant_id: request.scope.tenantId,
              school_id: request.scope.schoolId,
              capability: request.capability,
              intent_id: request.intentId,
              effect_id: request.effectId,
              status: 'RESERVED',
            },
            select: { id: true, generation: true },
          });
          return { attemptId: row.id, generation: row.generation };
        },
        fact: (row) => ({
          userId: request.actorId,
          action: 'CREATE',
          resourceId: row.attemptId,
          changes: { capability: request.capability, status: 'RESERVED' },
        }),
      }),
    recordOutcome: (request, attempt, expected, next, providerReference) =>
      runAtomicAuditedMutation(prisma, {
        auditClass: PROVIDER_ATTEMPT_AUDIT_CLASS,
        scope: request.scope,
        mutate: async (tx) => {
          const { count } = await attempts(tx).updateMany({
            where: {
              id: attempt.attemptId,
              tenant_id: request.scope.tenantId,
              school_id: request.scope.schoolId,
              generation: attempt.generation,
              status: expected,
            },
            data: {
              status: next,
              ...(providerReference !== null
                ? { provider_reference: providerReference }
                : {}),
              generation: attempt.generation + 1,
            },
          });
          if (count !== 1) throw new AttemptCasLost();
          return true;
        },
        fact: () => ({
          userId: request.actorId,
          action: 'UPDATE',
          resourceId: attempt.attemptId,
          changes: { from: expected, to: next },
        }),
      }).catch((error: unknown) => {
        if (error instanceof AttemptCasLost) return false;
        throw error;
      }),
  };
}

/**
 * Structural view of the proposed custody_capability_effect_halts delegate.
 * A halt is tenant + capability wide (wider than one school, so it fails
 * safe). Clearing a halt is an operator action that is not built here.
 */
interface HaltDelegate {
  findFirst(args: {
    where: { tenant_id: string; capability: string };
    select: { tenant_id: true };
  }): Promise<{ tenant_id: string } | null>;
  upsert(args: {
    where: { tenant_id_capability: { tenant_id: string; capability: string } };
    create: Record<string, unknown>;
    update: Record<string, unknown>;
  }): Promise<unknown>;
}

export function prismaCapabilityEffectHalt(
  prisma: PrismaClient,
): CapabilityEffectHalt {
  const halts = (
    prisma as unknown as { custody_capability_effect_halts: HaltDelegate }
  ).custody_capability_effect_halts;
  return {
    isHalted: async (tenantId, capability) =>
      (await halts.findFirst({
        where: { tenant_id: tenantId, capability },
        select: { tenant_id: true },
      })) !== null,
    halt: async (tenantId, capability, reason) => {
      await halts.upsert({
        where: { tenant_id_capability: { tenant_id: tenantId, capability } },
        create: { tenant_id: tenantId, capability, reason },
        update: { reason },
      });
    },
  };
}
