import { BadRequestException } from '@nestjs/common';
import { Prisma, type alumni_governed_policy_receipts } from '@prisma/client';
import {
  domainError,
  requestDigest,
} from '../alumni-onboarding-events-contribution.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import type {
  PolicyActor,
  PolicyDeps,
  PolicyEvidence,
} from './governed-policy.ports';

export type Receipt = alumni_governed_policy_receipts;
export const scopeOf = (actor: PolicyActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});

/** A refusal decided before any write; the error filter may pass its details on. */
class PolicyPromptRefusal extends BadRequestException {
  readonly provenNoEffect = true as const;
}

export function unavailable(
  code: string,
  message = 'This operation is not available',
  details?: Record<string, string>,
): never {
  // A code the platform already owns keeps its shared status and envelope.
  const shared = Object.values(ErrorCode).find((value) => `${value}` === code);
  if (shared) throw domainError(shared);
  if (details) throw new PolicyPromptRefusal({ code, message, details });
  throw new BadRequestException({ code, message });
}

export async function deny(
  deps: PolicyDeps,
  actor: PolicyActor,
  code: string,
  details?: Record<string, string>,
): Promise<never> {
  await deps.audit.logAwait(
    {
      tenantId: actor.tenantId,
      userId: actor.userId,
      schoolId: actor.organizationId,
      action: 'CREATE',
      resourceType: 'alumni.policy.refused',
      changes: { code },
    },
    { failClosed: true },
  );
  return unavailable(code, undefined, details);
}

export async function admitted(
  deps: PolicyDeps,
  actor: PolicyActor,
  operation: string,
) {
  if (!(await deps.ports.admitted(actor, operation)))
    await deny(deps, actor, ErrorCode.RELEASE_OPERATION_DISABLED);
}

export function evidenceValid(input: PolicyEvidence) {
  if (
    [input.intentId, input.reason, input.evidenceRef, input.provenance].some(
      (v) => !v?.trim(),
    )
  )
    unavailable('ALUMNI_POLICY_EVIDENCE_REQUIRED');
}

type AppendInput = PolicyEvidence & {
  stream: string;
  operation: string;
  expectedVersion: number;
  subjectId: string;
  payload: Prisma.InputJsonObject;
};

/** Immutable version publication pattern; intent replay precedes CAS, never authorization. */
export async function appendReceipt(
  deps: PolicyDeps,
  actor: PolicyActor,
  input: AppendInput,
  work: (
    tx: Prisma.TransactionClient,
    previous: Receipt | null,
  ) => Promise<string | null>,
) {
  evidenceValid(input);
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 0)
    unavailable('ALUMNI_POLICY_VERSION_INVALID');
  const scope = scopeOf(actor);
  const digest = requestDigest({ ...input, actorId: actor.userId });
  const attempt = () =>
    withNaturalKeyLock(
      deps.prisma,
      'alumni-policy',
      [actor.tenantId, actor.organizationId, input.stream],
      async (tx) => {
        const prior = await tx.alumni_governed_policy_receipts.findFirst({
          where: { ...scope, intent_id: input.intentId },
        });
        if (prior) {
          if (prior.intent_digest !== digest)
            unavailable(ErrorCode.ALUMNI_INTENT_REUSED);
          return { receipt: prior, replayed: true };
        }
        const previous = await tx.alumni_governed_policy_receipts.findFirst({
          where: { ...scope, stream: input.stream },
          orderBy: { version_no: 'desc' },
        });
        if ((previous?.version_no ?? 0) !== input.expectedVersion)
          unavailable('ALUMNI_POLICY_VERSION_CONFLICT');
        const targetId = await work(tx, previous);
        const row = await tx.alumni_governed_policy_receipts.create({
          data: {
            ...scope,
            stream: input.stream,
            operation: input.operation,
            version_no: input.expectedVersion + 1,
            supersedes_id: previous?.id ?? null,
            actor_id: actor.userId,
            subject_id: input.subjectId,
            target_id: targetId,
            reason: input.reason,
            evidence_ref: input.evidenceRef,
            provenance: input.provenance,
            intent_id: input.intentId,
            intent_digest: digest,
            payload: input.payload,
          },
        });
        await deps.audit.logAwait(
          {
            tenantId: actor.tenantId,
            userId: actor.userId,
            schoolId: actor.organizationId,
            action: 'CREATE',
            resourceType: 'alumni.policy.receipt',
            resourceId: row.id,
            changes: { operation: input.operation, version: row.version_no },
          },
          { tx },
        );
        return { receipt: row, replayed: false };
      },
    );
  try {
    return await attempt();
  } catch (error) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      !['P2002', 'P2034'].includes(error.code)
    )
      throw error;
    // A concurrent duplicate replays; a different stale writer receives the CAS refusal.
    return attempt();
  }
}
