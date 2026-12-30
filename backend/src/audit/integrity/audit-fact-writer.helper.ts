import { randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException, ErrorCode } from '../../common/errors';
import {
  assertAuditFactIsMetadataOnly,
  canonicalAuditValue,
  computeAuditFactHash,
  type AuditValueCanonicalizer,
} from './audit-fact-canonical.helper';
import {
  AUDIT_CHAIN_GENESIS_HASH,
  type AuditFactInput,
  type AuditFactRow,
} from './audit-fact.types';

/**
 * The transaction surface an audit append needs: the advisory lock, the chain
 * head and corrected-fact reads, and the append. A Prisma tx client satisfies
 * it; a unit fake only has to supply these members.
 */
export type AuditFactTx = {
  $executeRaw: Prisma.TransactionClient['$executeRaw'];
  audit_facts: Pick<
    Prisma.TransactionClient['audit_facts'],
    'findFirst' | 'create'
  >;
};

/**
 * Seams a mutation-proof case may replace (FR-004). Production always uses
 * DEFAULT_AUDIT_CHAIN_DEPS; a mutant swaps ONE seam to prove a spec fails.
 */
export interface AuditChainDeps {
  /** The chain namespace: the head of THIS tenant's chain only. */
  headWhere: (tenantId: string) => Prisma.audit_factsWhereInput;
  canonicalize: AuditValueCanonicalizer;
  now: () => Date;
  newId: () => string;
}

export const DEFAULT_AUDIT_CHAIN_DEPS: AuditChainDeps = {
  headWhere: (tenantId) => ({ tenant_id: tenantId }),
  canonicalize: canonicalAuditValue,
  now: () => new Date(),
  newId: () => randomUUID(),
};

const logger = new Logger('AuditFactWriter');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isChainTarget(target: unknown): boolean {
  return (
    target === 'audit_facts_tenant_sequence_key' ||
    (Array.isArray(target) &&
      target.length === 2 &&
      target.includes('tenant_id') &&
      target.includes('sequence'))
  );
}

function isAuditChainCollision(
  error: Prisma.PrismaClientKnownRequestError,
): boolean {
  if (error.code !== 'P2002') return false;
  if (
    error.meta?.modelName !== undefined &&
    error.meta.modelName !== 'audit_facts'
  )
    return false;
  const target = error.meta?.target;
  if (target !== undefined && !isChainTarget(target)) return false;
  const driver = error.meta?.driverAdapterError;
  if (driver === undefined) return isChainTarget(target);
  if (!isRecord(driver) || !isRecord(driver.cause)) return false;
  const cause = driver.cause;
  if (
    cause.kind !== 'UniqueConstraintViolation' ||
    cause.table !== 'audit_facts' ||
    !isRecord(cause.constraint)
  )
    return false;
  // adapter-pg supplies the exact index when PostgreSQL names it, otherwise
  // the column set. Never infer the table from generic tenant/sequence fields.
  const constraint = cause.constraint;
  return (
    constraint.index === 'audit_facts_tenant_sequence_key' ||
    (constraint.index === undefined &&
      Array.isArray(constraint.fields) &&
      isChainTarget(constraint.fields))
  );
}

function writeFailed(cause: unknown): DomainException {
  // Metric name from the spec's Observability section; the fact content is
  // never logged, only the failure class.
  logger.error(
    JSON.stringify({
      metric: 'audit_write_failed_total',
      reason: (cause as Error)?.name ?? 'unknown',
    }),
  );
  return new DomainException(
    ErrorCode.AUDIT_WRITE_FAILED,
    'The required audit fact could not be recorded',
  );
}

/**
 * Append one server-authored audit fact INSIDE the caller's transaction
 * (FR-003). It throws on any failure, so the caller's business, outbox and
 * idempotency writes in the same transaction roll back with it: a failed
 * audit insert can never be acknowledged as success.
 *
 * The chain is per tenant. A transaction-scoped advisory lock serialises
 * appends for one tenant; the unique (tenant_id, sequence) constraint is the
 * second line if the lock is ever bypassed.
 */
export async function appendAuditFact(
  tx: AuditFactTx,
  input: AuditFactInput,
  deps: AuditChainDeps = DEFAULT_AUDIT_CHAIN_DEPS,
): Promise<AuditFactRow> {
  assertAuditFactIsMetadataOnly(input);
  try {
    const lockKey = `audit_facts:${input.tenantId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    if (input.correctsId) {
      // History link (BP-BLUEPRINT-0593): the corrected fact must exist in the
      // same tenant chain; a correction never replaces or edits it.
      const original = await tx.audit_facts.findFirst({
        where: { tenant_id: input.tenantId, audit_event_id: input.correctsId },
        select: { audit_event_id: true },
      });
      if (!original) {
        throw new DomainException(
          ErrorCode.AUDIT_CORRECTION_LINK_INVALID,
          'The corrected audit fact does not exist in this tenant',
        );
      }
    }
    const head = await tx.audit_facts.findFirst({
      where: deps.headWhere(input.tenantId),
      orderBy: { sequence: 'desc' },
      select: { sequence: true, hash: true },
    });
    const unsigned = {
      audit_event_id: deps.newId(),
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      sequence: (head?.sequence ?? BigInt(0)) + BigInt(1),
      fact_class: input.factClass,
      catalogue_operation_id: input.catalogueOperationId,
      intent_id: input.intentId ?? null,
      outcome_version: input.outcomeVersion ?? 1,
      principal_type: input.principalType,
      principal_id: input.principalId,
      decision: input.decision,
      reason_category: input.reasonCategory,
      purpose: input.purpose ?? null,
      policy_version: input.policyVersion ?? null,
      target_ref: input.targetRef ?? null,
      corrects_id: input.correctsId ?? null,
      occurred_at: deps.now(),
      prev_hash: head?.hash ?? AUDIT_CHAIN_GENESIS_HASH,
    };
    const row: AuditFactRow = {
      ...unsigned,
      hash: computeAuditFactHash(unsigned, deps.canonicalize),
    };
    await tx.audit_facts.create({ data: row });
    return row;
  } catch (err) {
    if (err instanceof DomainException) throw err;
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === 'P2034') throw err;
      if (isAuditChainCollision(err)) {
        // The advisory lock cannot refresh a Serializable snapshot. Replay the
        // WHOLE caller unit, never just the append in an aborted transaction.
        throw Object.assign(
          new Prisma.PrismaClientKnownRequestError(
            'Audit chain changed concurrently; replay the transaction',
            {
              code: 'P2034',
              clientVersion: Prisma.prismaVersion.client,
              meta: { ...err.meta, cause: err },
            },
          ),
          { cause: err },
        );
      }
    }
    throw writeFailed(err);
  }
}

/** Business work run inside one transaction, returning its mandatory facts. */
export type AuditedWork<T> = (
  tx: Prisma.TransactionClient,
) => Promise<{ result: T; facts: AuditFactInput[] }>;

/**
 * Run a reversible internal mutation and its minimum audit facts as ONE
 * transaction (BP-AUDIT-WRITE-001, BP-BLUEPRINT-0431). The work performs its
 * business, outbox and idempotency writes through `tx`; the facts are then
 * appended through the same `tx`. Any throw — in the work or in an audit
 * append — rolls every write back. A work unit that returns no fact is refused:
 * a protected mutation without its audit fact cannot commit.
 */
export async function runAuditedTransaction<T>(
  prisma: Pick<PrismaService, '$transaction'>,
  work: AuditedWork<T>,
  deps: AuditChainDeps = DEFAULT_AUDIT_CHAIN_DEPS,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const { result, facts } = await work(tx);
    if (facts.length === 0) {
      throw new DomainException(
        ErrorCode.AUDIT_WRITE_FAILED,
        'A protected mutation must record its audit fact',
      );
    }
    for (const fact of facts) await appendAuditFact(tx, fact, deps);
    return result;
  });
}
