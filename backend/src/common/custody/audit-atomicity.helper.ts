/**
 * Feature 26 FR-001 (BP-AUDIT-ATOMICITY-001).
 *
 * A protected reversible mutation whose audit is required commits its
 * business transition and its minimum append-only audit (and, when declared,
 * outbox) fact in ONE Prisma interactive transaction. If the fact cannot be
 * built, written or retained, the whole transaction rolls back and the caller
 * receives the typed AUDIT.FACT.UNAVAILABLE outcome. The audit class must be
 * declared in audit-required-class.registry.ts; an undeclared class is refused
 * before any write (audit is declared, never opted into).
 *
 * Failure boundaries (BP-AUDIT-WRITE-AC-001):
 *  - BEFORE_WRITE: class/scope invalid or the transaction cannot start;
 *  - AUDIT_WRITE: the fact builder or the audit_logs insert fails/returns no row;
 *  - OUTBOX_WRITE: the declared outbox writer fails or retains no row;
 *  - COMMIT: both writes succeeded but the commit itself failed.
 * The first three are raised inside the transaction before commit, so they
 * carry the proven-no-effect marker (IdempotencyInterceptor may release the
 * key). A COMMIT failure cannot prove nothing committed and never carries it.
 * A business error thrown by `mutate` itself is rethrown unchanged.
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { resolveAuditClass } from './audit-required-class.registry';

export type AuditFactBoundary =
  'BEFORE_WRITE' | 'AUDIT_WRITE' | 'OUTBOX_WRITE' | 'COMMIT';

/** Typed unavailable outcome. Details carry no protected identifier. */
export class AuditFactUnavailableException extends DomainException {
  readonly provenNoEffect?: true;

  constructor(
    readonly boundary: AuditFactBoundary,
    auditClass: string,
  ) {
    super(
      ErrorCode.AUDIT_FACT_UNAVAILABLE,
      'The audit record could not be retained; the change was not applied',
      { boundary, auditClass },
    );
    if (boundary !== 'COMMIT') this.provenNoEffect = true;
  }
}

export interface AuditScope {
  tenantId: string;
  /** School (organization) id; required when the class is school-scoped. */
  schoolId: string | null;
}

/** The minimum fact the caller describes from the business result. */
export interface MinimumAuditFact {
  userId: string | null;
  action: 'CREATE' | 'UPDATE' | 'DELETE';
  /** UUID of the changed resource (audit_logs.resource_id is @db.Uuid). */
  resourceId?: string;
  /** Minimal non-secret change summary; never tokens or payload bodies. */
  changes?: Record<string, unknown>;
}

export interface AtomicAuditedMutation<T> {
  auditClass: string;
  scope: AuditScope;
  /** Business write; must read and write only through `tx`. */
  mutate: (tx: Prisma.TransactionClient) => Promise<T>;
  /** Builds the minimum audit fact from the committed-to-be result. */
  fact: (result: T) => MinimumAuditFact;
  /**
   * Optional outbox write in the same transaction. Returns the number of rows
   * retained; 0 means the fact was not retained and the transaction rolls back.
   */
  outbox?: (tx: Prisma.TransactionClient, result: T) => Promise<number>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class FactNotRetained extends Error {
  constructor(readonly boundary: 'AUDIT_WRITE' | 'OUTBOX_WRITE') {
    super(`audit fact not retained at ${boundary}`);
  }
}

/** Pure: the audit_logs row for a fact. Tenant and school come from scope. */
export function auditRowData(
  auditClass: string,
  scope: AuditScope,
  fact: MinimumAuditFact,
): Prisma.audit_logsUncheckedCreateInput {
  return {
    tenant_id: scope.tenantId,
    school_id: scope.schoolId,
    user_id: fact.userId,
    action: fact.action,
    resource_type: auditClass,
    resource_id: fact.resourceId,
    changes: (fact.changes ?? {}) as Prisma.InputJsonValue,
    status: 'success',
  };
}

/** Pre-write validation. Throws before any transaction is opened. */
export function assertAtomicAuditable(
  auditClass: string,
  scope: AuditScope,
): void {
  const resolved = resolveAuditClass(auditClass);
  if (
    !resolved.declared ||
    (resolved.declaration.treatment !== 'ATOMIC_WITH_MUTATION' &&
      resolved.declaration.treatment !== 'PRE_ATTEMPT_REQUIRED')
  ) {
    throw new DomainException(
      ErrorCode.AUDIT_CLASS_UNDECLARED,
      'This change has no declared audit class and was refused',
      { auditClass: typeof auditClass === 'string' ? auditClass : '' },
    );
  }
  const tenantOk =
    typeof scope.tenantId === 'string' && UUID.test(scope.tenantId);
  const schoolOk = resolved.declaration.schoolScoped
    ? typeof scope.schoolId === 'string' && UUID.test(scope.schoolId)
    : scope.schoolId === null || UUID.test(scope.schoolId);
  if (!tenantOk || !schoolOk) {
    throw new AuditFactUnavailableException('BEFORE_WRITE', auditClass);
  }
}

/**
 * Run `mutate` and its audit/outbox fact atomically. Resolves with the
 * business result only after the transaction committed both.
 */
export async function runAtomicAuditedMutation<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  input: AtomicAuditedMutation<T>,
): Promise<T> {
  const { auditClass, scope } = input;
  assertAtomicAuditable(auditClass, scope);
  // Held in an object so the closure's writes are visible to the catch.
  const state: { phase: 'BEGIN' | 'MUTATE' | 'FACT' | 'DONE' } = {
    phase: 'BEGIN',
  };
  try {
    return await prisma.$transaction(async (tx) => {
      state.phase = 'MUTATE';
      const result = await input.mutate(tx);
      state.phase = 'FACT';
      let row: { id?: unknown } | null | undefined;
      try {
        row = await tx.audit_logs.create({
          data: auditRowData(auditClass, scope, input.fact(result)),
          select: { id: true },
        });
      } catch {
        throw new FactNotRetained('AUDIT_WRITE');
      }
      if (!row || typeof row.id !== 'string') {
        throw new FactNotRetained('AUDIT_WRITE');
      }
      if (input.outbox) {
        let retained: number;
        try {
          retained = await input.outbox(tx, result);
        } catch {
          throw new FactNotRetained('OUTBOX_WRITE');
        }
        if (!Number.isInteger(retained) || retained < 1) {
          throw new FactNotRetained('OUTBOX_WRITE');
        }
      }
      state.phase = 'DONE';
      return result;
    });
  } catch (error) {
    if (error instanceof FactNotRetained) {
      throw new AuditFactUnavailableException(error.boundary, auditClass);
    }
    if (state.phase === 'BEGIN') {
      throw new AuditFactUnavailableException('BEFORE_WRITE', auditClass);
    }
    if (state.phase === 'DONE') {
      throw new AuditFactUnavailableException('COMMIT', auditClass);
    }
    // A business error from `mutate`: the transaction rolled back; rethrow.
    throw error;
  }
}
