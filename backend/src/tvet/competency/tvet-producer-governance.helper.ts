import {
  ConflictException,
  ForbiddenException,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requestDigest } from '../../alumni-outcomes/alumni-outcomes-intent.helper';
import { auditAlumniOutcomes } from '../../alumni-outcomes/alumni-outcomes-scope.helper';

/** A2: the shared grant issuer supplies this port; role labels supply no authority. */
export interface NamedProducerApprovers {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
  ): Promise<boolean>;
}
export const refusingProducerApprovers: NamedProducerApprovers = {
  isNamedApprover: () => Promise.resolve(false),
};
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
export interface ProducerStore {
  $transaction<T>(work: (tx: ProducerTx) => Promise<T>): Promise<T>;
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
export async function requireProducerApprover(
  ctx: ProducerContext,
  family: string,
  authorId: string,
  approvers: NamedProducerApprovers,
): Promise<void> {
  if (ctx.actorId === authorId) {
    producerLogger.warn(
      'producer approval denied code=PRODUCER.SELF_APPROVAL.REFUSED',
    );
    throw new ForbiddenException({ code: 'PRODUCER.SELF_APPROVAL.REFUSED' });
  }
  if (
    !(await approvers.isNamedApprover(ctx.organizationId, family, ctx.actorId))
  ) {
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
