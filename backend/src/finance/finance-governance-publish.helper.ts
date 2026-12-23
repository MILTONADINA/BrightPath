import { randomUUID } from 'node:crypto';
import { ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { requestDigest } from '../auth/principal-capabilities.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import {
  type FinanceGovernanceActor,
  type FinanceGovernanceFamily,
  type GovernanceDraft,
  type GovernancePublication,
  type GovernanceVersion,
  governanceConflict,
  governanceText,
  governanceUnavailable,
  invalidGovernance,
  policyAllows,
} from './finance-governance-contract.helper';
import {
  assertFundNotLive,
  latestGovernanceVersion,
  lockGovernanceSchool,
  requireGovernanceGrant,
} from './finance-governance-store.helper';

const logger = new Logger('finance.governance.denied');

export async function publishGovernanceVersion(
  tx: Prisma.TransactionClient,
  actor: FinanceGovernanceActor,
  input: GovernancePublication,
  now: Date,
): Promise<GovernanceVersion> {
  const from = new Date(input.effective_from);
  const to = new Date(input.effective_to);
  if (
    !Number.isFinite(from.getTime()) ||
    !Number.isFinite(to.getTime()) ||
    to <= from ||
    !['PUBLISH', 'RETIRE'].includes(input.event_kind) ||
    [input.reason, input.evidence_ref, input.provenance_ref].some(
      (value) => !value.trim() || value.length > 500,
    )
  )
    invalidGovernance();
  const digest = requestDigest(input);
  await lockGovernanceSchool(tx, actor);
  const drafts = await tx.$queryRaw<GovernanceDraft[]>`
    SELECT * FROM public.finance_governance_drafts
    WHERE tenant_id = ${actor.tenantId}::uuid
      AND organization_id = ${actor.organizationId}::uuid
      AND id = ${input.draft_id}::uuid`;
  const draft = drafts[0];
  if (!draft) governanceUnavailable();
  await requireGovernanceGrant(tx, actor, draft.family, 'publish', now);
  // Subject is the persisted drafter, never a caller-named "not me" field.
  if (draft.created_by === actor.userId) {
    logger.warn('denied reason=self_approval');
    throw new ForbiddenException({
      code: ErrorCode.FINANCE_SEPARATION_OF_DUTIES,
    });
  }
  const replay = await tx.$queryRaw<
    (GovernanceVersion & { request_digest: string })[]
  >`
    SELECT * FROM public.finance_governance_versions
    WHERE tenant_id = ${actor.tenantId}::uuid
      AND organization_id = ${actor.organizationId}::uuid
      AND created_by = ${actor.userId}::uuid
      AND intent_id = ${input.intent_id}::uuid`;
  if (replay[0]) {
    if (replay[0].request_digest !== digest) governanceConflict();
    return replay[0];
  }
  if (from < now) invalidGovernance();
  const previous = await latestGovernanceVersion(
    tx,
    actor,
    draft.family,
    draft.subject_ref,
  );
  if ((previous?.id ?? null) !== input.expected_previous_id)
    governanceConflict();
  // A version dated ahead never freezes the record: any later version may
  // replace it, and a retirement may still name the version in force.
  const retiring =
    input.event_kind === 'RETIRE'
      ? await retirementTarget(tx, actor, draft, previous, from)
      : null;
  const isPolicy = ['FUND_POLICY', 'PROVIDER_POLICY'].includes(draft.family);
  let policyId: string | null = null;
  if (!isPolicy && retiring) {
    policyId = retiring.policy_version_id;
    if (!policyId) governanceConflict();
  } else if (!isPolicy) {
    const policy = await latestGovernanceVersion(
      tx,
      actor,
      draft.family === 'FUND' ? 'FUND_POLICY' : 'PROVIDER_POLICY',
      'policy',
      from,
    );
    if (
      !policy ||
      policy.event_kind !== 'PUBLISH' ||
      policy.effective_to < to ||
      !policyAllows(policy, draft.content)
    )
      governanceUnavailable();
    policyId = policy.id;
  }
  if (draft.family === 'FUND' && input.event_kind === 'PUBLISH')
    await assertFundNotLive(tx, actor, draft, previous, from);
  const id = randomUUID();
  const materialize = input.event_kind === 'PUBLISH';
  const fundId =
    draft.family === 'FUND'
      ? materialize
        ? randomUUID()
        : retiring!.fund_id
      : null;
  const providerId =
    draft.family === 'PROVIDER'
      ? materialize && draft.content.evidence_state === 'CLEAR'
        ? randomUUID()
        : null
      : null;
  const rows = await tx.$queryRaw<GovernanceVersion[]>`
    INSERT INTO public.finance_governance_versions
      (id,tenant_id,organization_id,family,subject_ref,version,draft_id,
       policy_version_id,supersedes_id,event_kind,content,effective_from,
       effective_to,created_by,reason,evidence_ref,provenance_ref,intent_id,
       request_digest,fund_id,provider_decision_id)
    VALUES (${id}::uuid,${actor.tenantId}::uuid,${actor.organizationId}::uuid,
      ${draft.family},${draft.subject_ref},${(previous?.version ?? 0) + 1},
      ${draft.id}::uuid,${policyId}::uuid,${previous?.id ?? null}::uuid,
      ${input.event_kind},${JSON.stringify(draft.content)}::jsonb,${from},${to},
      ${actor.userId}::uuid,${input.reason},${input.evidence_ref},${input.provenance_ref},
      ${input.intent_id}::uuid,${digest},${fundId}::uuid,${providerId}::uuid)
    RETURNING *`;
  const version = rows[0];
  if (materialize && fundId) {
    await tx.$executeRaw`
      INSERT INTO public.restricted_funds
        (id,tenant_id,organization_id,purpose_ref,currency,status,version,created_by,governance_version_id)
      VALUES (${fundId}::uuid,${actor.tenantId}::uuid,${actor.organizationId}::uuid,
        ${governanceText(draft.content.purpose_ref)},${governanceText(draft.content.currency)},
        'ACTIVE',${version.version},${actor.userId}::uuid,${id}::uuid)`;
  }
  if (materialize && providerId) {
    const c = draft.content;
    await tx.$executeRaw`
      INSERT INTO public.provider_operation_decisions
        (id,tenant_id,organization_id,family,operation,provider,product_version,
         account_ref,environment,country,currency,evidence_digest,valid_from,
         valid_to,created_by,governance_version_id)
      VALUES (${providerId}::uuid,${actor.tenantId}::uuid,${actor.organizationId}::uuid,
        'MONEY',${governanceText(c.operation)},${governanceText(c.provider)},${governanceText(c.product_version)},
        ${governanceText(c.account_ref)},${governanceText(c.environment)},${governanceText(c.country)},
        ${c.currency === null ? null : governanceText(c.currency)},${requestDigest(
          {
            evidence_ref: input.evidence_ref,
            provenance_ref: input.provenance_ref,
          },
        )},${from},${to},${actor.userId}::uuid,${id}::uuid)`;
  }
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.organizationId,
      user_id: actor.userId,
      action: `finance.governance.${input.event_kind.toLowerCase()}`,
      status: 'success',
      resource_type: 'finance_governance_version',
      resource_id: id,
    },
  });
  return version;
}

/**
 * The publication a retirement ends: the one made from the named draft that is
 * the latest version, or the one in force when the retirement takes effect.
 */
async function retirementTarget(
  tx: Prisma.TransactionClient,
  actor: FinanceGovernanceActor,
  draft: { id: string; family: FinanceGovernanceFamily; subject_ref: string },
  previous: GovernanceVersion | null | undefined,
  from: Date,
): Promise<GovernanceVersion> {
  const inForce =
    previous && previous.effective_from > from
      ? await latestGovernanceVersion(
          tx,
          actor,
          draft.family,
          draft.subject_ref,
          from,
        )
      : null;
  const target = [previous, inForce].find(
    (v) => v?.event_kind === 'PUBLISH' && v.draft_id === draft.id,
  );
  if (!target) governanceConflict();
  return target;
}
