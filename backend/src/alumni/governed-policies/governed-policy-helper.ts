import { BadRequestException } from '@nestjs/common';
import { Prisma, type alumni_governed_policy_receipts } from '@prisma/client';
import { domainError, requestDigest } from '../alumni-domain-error.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { storedReceiptColumns } from './governed-policy-stored';
import type {
  PolicyActor,
  PolicyDeps,
  PolicyEvidence,
  PolicyFamily,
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

/** What a screen needs to prompt "invite and name an approver". */
const approverPrompt = (actor: PolicyActor, family: PolicyFamily) => ({
  prompt: 'INVITE_AND_NAME_APPROVER',
  family,
  organizationId: actor.organizationId,
});

export async function requireNamedApprover(
  deps: PolicyDeps,
  actor: PolicyActor,
  family: PolicyFamily,
) {
  if (
    !(await deps.ports.isNamedApprover(
      actor.organizationId,
      family,
      actor.userId,
    ))
  )
    await deny(
      deps,
      actor,
      'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
      approverPrompt(actor, family),
    );
}

/**
 * Only a school-named approver decides, never on their own draft; a one-person
 * school meets the self-approval refusal.
 */
export async function requireIndependentApprover(
  deps: PolicyDeps,
  actor: PolicyActor,
  draft: Pick<Receipt, 'actor_id'>,
  family: PolicyFamily,
) {
  if (draft.actor_id === actor.userId)
    await deny(
      deps,
      actor,
      'ALUMNI_POLICY_SELF_APPROVAL',
      approverPrompt(actor, family),
    );
  await requireNamedApprover(deps, actor, family);
}

export interface PolicyPage {
  limit?: number;
  after?: string;
}

/** Keyset page of one family's receipts, for its preparers and approvers only. */
export async function listReceipts(
  deps: PolicyDeps,
  actor: PolicyActor,
  family: PolicyFamily,
  operations: string[],
  page: PolicyPage,
) {
  if (
    !(await deps.ports.canPreparePolicy(actor, family)) &&
    !(await deps.ports.isNamedApprover(
      actor.organizationId,
      family,
      actor.userId,
    ))
  )
    await deny(deps, actor, 'ALUMNI_POLICY_PREPARER_REQUIRED');
  const limit = Math.min(Math.max(page.limit ?? 25, 1), 100);
  const rows = await deps.prisma.alumni_governed_policy_receipts.findMany({
    where: {
      ...scopeOf(actor),
      operation: { in: operations },
      ...(page.after ? { id: { gt: page.after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const data = rows.slice(0, limit);
  return {
    data,
    nextCursor: rows.length > limit ? data[data.length - 1].id : null,
  };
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
  /** Server-set facts stored with the payload; a replay may carry new ones. */
  stamp?: Prisma.InputJsonObject;
};

/**
 * Immutable version publication pattern; intent replay precedes CAS, never
 * authorization. With `approval`, the named-approver question is asked again on
 * the writing transaction, before the replay lookup, so a nomination withdrawn
 * meanwhile writes nothing (feature 30 FR-026).
 */
export async function appendReceipt(
  deps: PolicyDeps,
  actor: PolicyActor,
  input: AppendInput,
  work: (
    tx: Prisma.TransactionClient,
    previous: Receipt | null,
  ) => Promise<string | null>,
  approval?: PolicyFamily,
) {
  evidenceValid(input);
  if (!Number.isInteger(input.expectedVersion) || input.expectedVersion < 0)
    unavailable('ALUMNI_POLICY_VERSION_INVALID');
  const scope = scopeOf(actor);
  const { stamp, ...request } = input;
  const digest = requestDigest({ ...request, actorId: actor.userId });
  const attempt = () =>
    withNaturalKeyLock(
      deps.prisma,
      'alumni-policy',
      [actor.tenantId, actor.organizationId, input.stream],
      async (tx) => {
        // Returns before any statement writes; the refusal is audited outside.
        if (
          approval &&
          !(await deps.ports.isNamedApprover(
            actor.organizationId,
            approval,
            actor.userId,
            tx,
          ))
        )
          return null;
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
        const columns =
          storedReceiptColumns({ ...input.payload, ...stamp }) ??
          unavailable('ALUMNI_POLICY_VALUES_INVALID');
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
            ...columns,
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
  const appended = async () => {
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
  };
  const outcome = await appended();
  if (outcome) return outcome;
  return deny(
    deps,
    actor,
    'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED',
    approval && approverPrompt(actor, approval),
  );
}
