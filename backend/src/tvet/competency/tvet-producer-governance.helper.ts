import {
  ConflictException,
  ForbiddenException,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requestDigest } from '../../alumni-outcomes/alumni-outcomes-intent.helper';
import { auditAlumniOutcomes } from '../../alumni-outcomes/alumni-outcomes-scope.helper';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import type { ProducerFamily } from './tvet-producer-submission.types';

/** The last two join the closed list with approver-grants round 4 (feature 30). */
export type ProducerApproverFamily =
  ApproverFamily | 'competency_assessor_qualifications' | 'placement_records';

/**
 * The nomination family that approves each producer family (feature 91 FR-022,
 * feature 92 FR-018). The first two rows are UNCONFIRMED by an owner document.
 */
export const PRODUCER_APPROVER_FAMILY: Readonly<
  Record<ProducerFamily, ProducerApproverFamily>
> = {
  competency_rule_versions: 'tvet.competency_rules',
  competency_outcome_invalidations: 'tvet.evidence_invalidation',
  competency_assessor_qualifications: 'competency_assessor_qualifications',
  placement_records: 'placement_records',
};

/**
 * A2: the shared grant issuer supplies this port; role labels supply no
 * authority. A caller that writes on the answer passes its own transaction
 * (feature 30 FR-026).
 */
export interface NamedProducerApprovers<Tx = Prisma.TransactionClient> {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: ProducerApproverFamily,
    personId: string,
    tx?: Tx,
  ): Promise<boolean>;
}
const producerLogger = new Logger('GovernedProducer');
export interface ProducerContext {
  tenantId: string;
  organizationId: string;
  actorId: string;
}
export type ProducerTx = Pick<
  Prisma.TransactionClient,
  '$queryRaw' | '$executeRaw' | 'audit_logs'
>;
export const refusingProducerApprovers: NamedProducerApprovers<ProducerTx> = {
  isNamedApprover: () => Promise.resolve(false),
};
export interface ProducerStore<Tx extends ProducerTx = ProducerTx> {
  $transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}
export interface ProducerDecision {
  intentId: string;
  authorId: string;
  reason: string;
  evidenceRef: string;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
}
export function producerRefusal(code: string): never {
  throw new UnprocessableEntityException({
    code,
    message:
      'Not available until the institution supplies the required evidence.',
  });
}
export async function requireProducerApprover<Tx extends ProducerTx>(
  ctx: ProducerContext,
  family: ProducerFamily,
  authorId: string,
  approvers: NamedProducerApprovers<Tx>,
  tx?: Tx,
): Promise<void> {
  if (ctx.actorId === authorId) {
    producerLogger.warn(
      'producer approval denied code=PRODUCER.SELF_APPROVAL.REFUSED',
    );
    throw new ForbiddenException({ code: 'PRODUCER.SELF_APPROVAL.REFUSED' });
  }
  const named = await approvers.isNamedApprover(
    ctx.organizationId,
    PRODUCER_APPROVER_FAMILY[family],
    ctx.actorId,
    tx,
  );
  if (!named) {
    producerLogger.warn(
      'producer approval denied code=PRODUCER.NAMED_APPROVER.REQUIRED',
    );
    throw new ForbiddenException({
      code: 'PRODUCER.NAMED_APPROVER.REQUIRED',
      message:
        'Invite and name an institution approver for this policy family.',
    });
  }
}
export function validateProducerDecision(input: ProducerDecision): void {
  if (
    !input.reason.trim() ||
    !input.evidenceRef.trim() ||
    !Number.isFinite(input.effectiveFrom.getTime()) ||
    (input.effectiveUntil !== null &&
      (!Number.isFinite(input.effectiveUntil.getTime()) ||
        input.effectiveUntil <= input.effectiveFrom))
  ) {
    producerRefusal('PRODUCER.PROVENANCE.REQUIRED');
  }
}
export async function lockProducer(
  tx: ProducerTx,
  ctx: ProducerContext,
  family: string,
): Promise<void> {
  const identity = JSON.stringify([ctx.tenantId, ctx.organizationId, family]);
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${identity}, 0))`,
  );
}
export function producerConflict(): never {
  throw new ConflictException({ code: 'PRODUCER.VERSION.CONFLICT' });
}
export function producerDigest(ctx: ProducerContext, input: unknown): string {
  // The shared stable serializer handles objects, not Date.toJSON. Normalize
  // instants first so a changed effective window cannot replay an old receipt.
  return requestDigest(JSON.parse(JSON.stringify({ ...ctx, input })));
}
export async function auditProducer(
  tx: ProducerTx,
  ctx: ProducerContext,
  family: string,
  id: string,
  evidence: Prisma.InputJsonValue,
): Promise<void> {
  await auditAlumniOutcomes(
    tx,
    ctx,
    'CREATE',
    { type: family, id },
    { evidence },
  );
}
