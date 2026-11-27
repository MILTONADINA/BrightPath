import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthorityGenerationService } from '../tenancy-lifecycle/authority-generation.service';
import type { AuthorityScope } from '../tenancy-lifecycle/authority-generation.helper';
import {
  assertQueuedIntentAuthority,
  type QueuedIntentState,
  stampQueuedIntent,
} from '../tenancy-lifecycle/revocation-replay.helper';

/**
 * Feature 36 FR-003 / FR-001 / US-36.1 (BP-BLUEPRINT-0139-R01-AC-001):
 * revocation between queueing and effect.
 *
 * A job whose payload names a tenant principal (the user who asked for it) is
 * stamped at enqueue with the committed authority generation. Immediately
 * before the drain hands the job to its processor (the single point that
 * precedes every processor's external effect, and before the at-most-once
 * `dispatching` marker of job-external-effect.helper), the stamp and the grant
 * are re-checked. A missing/stale stamp or a withdrawn grant marks the job
 * failed with AUTHORITY_INTENT_REVOKED and no retry; nothing is sent.
 *
 * System jobs (no principal in the payload: OTP, system notifications, cron
 * fan-out) keep their existing path unchanged: they carry no revocable human
 * authority, and their own producers are catalogued separately.
 */

/** Payload key holding the enqueue-time authority envelope. */
export const QUEUED_INTENT_AUTHORITY_KEY = '_authority';

/** last_error value for a denied job; carries no identifiers. */
export const QUEUED_INTENT_REVOKED_ERROR = ErrorCode.AUTHORITY_INTENT_REVOKED;

export interface QueuedIntentEnvelope {
  principalId: string;
  scope: AuthorityScope;
  generationStamp: string;
}

export type QueuedIntentAdmission =
  'execute' | 'denied' | 'reconcile_only' | 'already_settled';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** tenant_id is a uuid column; coerce empty/invalid strings to null. */
export function toUuidOrNull(value?: string | null): string | null {
  if (!value) return null;
  return UUID.test(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * The human principal a payload was produced for, or null for a system job.
 * Recognised producer fields: `userId` (imports, bulk report cards),
 * `initiatedBy` (broadcast email) and an SMS governance context whose actor
 * kind is `route` (an authenticated route caller). OTP and system
 * notification SMS actors are system jobs.
 */
export function queuedPrincipalOf(payload: unknown): string | null {
  const data = asRecord(payload);
  if (!data) return null;
  for (const key of ['userId', 'initiatedBy']) {
    const value = data[key];
    if (typeof value === 'string' && UUID.test(value)) return value;
  }
  const governance = asRecord(data.governance);
  if (
    governance?.actorKind === 'route' &&
    typeof governance.actorId === 'string'
  ) {
    return UUID.test(governance.actorId) ? governance.actorId : null;
  }
  return null;
}

function scopeOf(
  payload: Record<string, unknown>,
  tenantId: string,
): AuthorityScope {
  const org = payload.organizationId ?? payload.schoolId;
  return typeof org === 'string' && UUID.test(org)
    ? { kind: 'leaf', tenantId, organizationId: org }
    : { kind: 'tenant', tenantId };
}

function envelopeOf(payload: unknown): QueuedIntentEnvelope | null {
  const raw = asRecord(asRecord(payload)?.[QUEUED_INTENT_AUTHORITY_KEY]);
  if (
    !raw ||
    typeof raw.principalId !== 'string' ||
    typeof raw.generationStamp !== 'string'
  ) {
    return null;
  }
  const scope = asRecord(raw.scope);
  if (!scope || typeof scope.tenantId !== 'string') return null;
  if (scope.kind === 'leaf' && typeof scope.organizationId === 'string') {
    return {
      principalId: raw.principalId,
      generationStamp: raw.generationStamp,
      scope: {
        kind: 'leaf',
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
      },
    };
  }
  if (scope.kind !== 'tenant') return null;
  return {
    principalId: raw.principalId,
    generationStamp: raw.generationStamp,
    scope: { kind: 'tenant', tenantId: scope.tenantId },
  };
}

const DECIDED_REVOCATION_CODES: ReadonlySet<string> = new Set([
  ErrorCode.AUTHORITY_INTENT_REVOKED,
  ErrorCode.AUTHORITY_GENERATION_STALE,
  ErrorCode.RESOURCE_NOT_FOUND,
]);

/** A decided refusal (revoked, stale, foreign scope, tenant no longer live). */
function isDecidedRevocation(error: unknown): boolean {
  if (error instanceof UnauthorizedException) return true;
  return (
    error instanceof DomainException && DECIDED_REVOCATION_CODES.has(error.code)
  );
}

export interface AdmissionJob {
  id: string;
  queue: string;
  payload: unknown;
  tenant_id: string | null;
}

@Injectable()
export class QueuedIntentAuthorityGate {
  private readonly logger = new Logger(QueuedIntentAuthorityGate.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly generations: AuthorityGenerationService,
  ) {}

  /**
   * Stamp a principal-bearing payload. Authority must be current now: a
   * principal that is already revoked cannot enqueue (the stamp call throws).
   */
  async stampPayload(
    payload: unknown,
    tenantId: string | null,
  ): Promise<unknown> {
    const principalId = queuedPrincipalOf(payload);
    const data = asRecord(payload);
    if (!principalId || !data) return payload; // system job: unchanged path
    if (!tenantId) {
      throw new DomainException(
        ErrorCode.AUTHORITY_INTENT_REVOKED,
        'Authority is not current',
      );
    }
    const scope = scopeOf(data, tenantId);
    const generationStamp = await stampQueuedIntent(
      this.generations,
      { userId: principalId, tenantId },
      scope,
    );
    const envelope: QueuedIntentEnvelope = {
      principalId,
      scope,
      generationStamp,
    };
    return { ...data, [QUEUED_INTENT_AUTHORITY_KEY]: envelope };
  }

  /**
   * Re-check before effect. `state` is the effect state of the intent: the
   * drain only claims `pending` rows, so it passes 'queued'; a caller holding
   * an intent whose provider effect was initiated or is indeterminate passes
   * that state and gets reconcile_only (the row is moved to the
   * `dispatching` manual-reconciliation set, never re-executed or relabelled
   * as denied).
   */
  async admit(
    job: AdmissionJob,
    state: QueuedIntentState = 'queued',
  ): Promise<QueuedIntentAdmission> {
    const principalId = queuedPrincipalOf(job.payload);
    const envelope = envelopeOf(job.payload);
    if (!principalId && !envelope) return 'execute'; // system job
    try {
      if (
        !envelope ||
        envelope.principalId !== principalId ||
        envelope.scope.tenantId !== job.tenant_id
      ) {
        throw new DomainException(
          ErrorCode.AUTHORITY_INTENT_REVOKED,
          'Authority is not current',
        );
      }
      const decision = await assertQueuedIntentAuthority(
        this.generations,
        { ...envelope, state },
        () => this.grantStillHeld(envelope),
      );
      if (decision.kind === 'execute') return 'execute';
      if (decision.kind === 'already_settled') return 'already_settled';
      await this.toReconciliation(job.id);
      return 'reconcile_only';
    } catch (error) {
      // A transient read failure (generation unavailable, DB error) does no
      // effect and is retried by the drain's normal backoff; only a decided
      // revocation is permanent.
      if (!isDecidedRevocation(error)) throw error;
      await this.deny(job);
      return 'denied';
    }
  }

  /**
   * The grant itself, re-read (never cached): the principal still holds a role
   * in this tenant and, for a leaf scope, in that school (a tenant-wide role
   * row has organization_id null). Explicit tenant and school predicates.
   */
  private async grantStillHeld(
    envelope: QueuedIntentEnvelope,
  ): Promise<boolean> {
    const where: Prisma.user_rolesWhereInput = {
      user_id: envelope.principalId,
      tenant_id: envelope.scope.tenantId,
    };
    if (envelope.scope.kind === 'leaf') {
      where.OR = [
        { organization_id: envelope.scope.organizationId },
        { organization_id: null },
      ];
    }
    const row = await this.prisma.user_roles.findFirst({
      where,
      select: { id: true },
    });
    return row !== null;
  }

  /** Permanent failure, no retry; the log names the queue only. */
  private async deny(job: AdmissionJob): Promise<void> {
    await this.prisma.job_queue.update({
      where: { id: job.id },
      data: {
        status: 'failed',
        last_error: QUEUED_INTENT_REVOKED_ERROR,
        locked_at: null,
        updated_at: new Date(),
      },
    });
    this.logger.warn(
      `Queued ${job.queue} intent denied before effect: authority withdrawn`,
    );
  }

  private async toReconciliation(jobId: string): Promise<void> {
    await this.prisma.job_queue.update({
      where: { id: jobId },
      data: { status: 'dispatching', updated_at: new Date() },
    });
  }
}

/** Durable enqueue used by PgQueueService; stamps principal-bearing payloads. */
export async function enqueueStampedJob(
  prisma: PrismaService,
  gate: Pick<QueuedIntentAuthorityGate, 'stampPayload'>,
  job: {
    queue: string;
    name: string;
    payload: unknown;
    maxAttempts: number;
    tenantId?: string;
  },
): Promise<{ id: string }> {
  const tenantId = toUuidOrNull(job.tenantId);
  const payload = await gate.stampPayload(job.payload, tenantId);
  const row = await prisma.job_queue.create({
    data: {
      queue: job.queue,
      name: job.name,
      payload: payload as Prisma.InputJsonValue,
      max_attempts: job.maxAttempts,
      tenant_id: tenantId,
    },
    select: { id: true },
  });
  return { id: row.id };
}
