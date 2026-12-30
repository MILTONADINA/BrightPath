import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import {
  requirePolicyAuthority,
  policyAuthorityRefused,
  type PolicyActor,
  type PolicyApprovers,
} from './policy-authority.helper';
import {
  invalidPolicy,
  policyValues,
  type PolicyDraftInput,
  type PolicyDecisionInput,
} from './policy-contract';
import {
  projectPublishedPolicy,
  projectionVersion,
} from './policy-projection.helper';

export function policyConflict(): never {
  throw new ConflictException({ code: 'TERTIARY_POLICY_CHANGED' });
}
/** Canonical structural identity, not a hash or caller-controlled author claim. */
function canonical(value: unknown): string {
  if (Array.isArray(value))
    return `[${value.map((v) => canonical(v)).join(',')}]`;
  if (value !== null && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map(
        (k) =>
          `${JSON.stringify(k)}:${canonical(Object.getOwnPropertyDescriptor(value, k)?.value ?? null)}`,
      )
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}

export async function changePolicy(
  tx: Prisma.TransactionClient,
  actor: PolicyActor,
  kind: 'draft' | 'published' | 'withdrawn',
  input: PolicyDraftInput | PolicyDecisionInput,
  at: Date,
  approvers: PolicyApprovers,
) {
  if (input.organization_id !== actor.organizationId) policyAuthorityRefused();
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: input.organization_id,
    family: input.family,
    programme_key: input.programme_key,
  };
  await requirePolicyAuthority(
    tx,
    actor,
    input.family,
    kind === 'draft' ? 'draft' : kind === 'published' ? 'publish' : 'withdraw',
    approvers,
  );
  if (
    'effective_from' in input &&
    (!Number.isFinite(input.effective_from.getTime()) ||
      !Number.isFinite(input.effective_to.getTime()))
  )
    invalidPolicy();
  const request: Prisma.InputJsonObject = {
    kind,
    actor_id: actor.userId,
    ...input,
    ...('effective_from' in input
      ? {
          effective_from: input.effective_from.toISOString(),
          effective_to: input.effective_to.toISOString(),
        }
      : {}),
  };
  const prior = await tx.tertiary_policy_facts.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: input.organization_id,
      intent_id: input.intent_id,
    },
  });
  if (prior) {
    if (canonical(prior.request) !== canonical(request))
      throw new ConflictException({
        code: 'TERTIARY_POLICY_INTENT_REUSED',
      });
    return { fact: prior, replayed: true };
  }
  const head = await tx.tertiary_policy_facts.findFirst({
    where: { ...scope, kind: { not: 'draft' } },
    orderBy: { revision: 'desc' },
  });
  if ((head?.id ?? null) !== input.base_id) policyConflict();
  let from: Date;
  let to: Date;
  let values: Prisma.InputJsonObject;
  let draftId: string | null = null;
  if (kind === 'draft' && 'effective_from' in input) {
    from = input.effective_from;
    to = input.effective_to;
    if (
      !Number.isFinite(from.getTime()) ||
      !Number.isFinite(to.getTime()) ||
      to <= from ||
      from < at
    )
      invalidPolicy();
    // Date-based legacy projections cannot express sub-day windows.
    if (
      from.toISOString().slice(11) !== '00:00:00.000Z' ||
      to.toISOString().slice(11) !== '00:00:00.000Z'
    )
      invalidPolicy();
    values = policyValues(input.family, input.values);
    if (
      input.programme_key &&
      !(await tx.tertiary_programme_versions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: input.organization_id,
          programme_key: input.programme_key,
          // The programme is the academic_programs record (owner, 12-22).
          academic_program_id: { not: null },
        },
        select: { id: true },
      }))
    )
      invalidPolicy();
  } else if (kind === 'published' && 'draft_id' in input) {
    const draft = await tx.tertiary_policy_facts.findFirst({
      where: { ...scope, id: input.draft_id, kind: 'draft' },
    });
    if (!draft || draft.base_id !== input.base_id) policyConflict();
    if (draft.actor_id === actor.userId) policyAuthorityRefused();
    if (
      draft.effective_from < at ||
      (head && draft.effective_from <= head.effective_from)
    )
      policyConflict();
    from = draft.effective_from;
    to = draft.effective_to;
    values = policyValues(input.family, draft.values);
    draftId = draft.id;
  } else if (
    kind === 'withdrawn' &&
    head?.kind === 'published' &&
    'draft_id' in input &&
    input.draft_id === head.id
  ) {
    if (head.actor_id === actor.userId) policyAuthorityRefused();
    // A withdrawal is immediate; future scheduled publication must not
    // resurrect automatically after withdrawal.
    from = at;
    to = new Date(Math.max(head.effective_to.getTime(), from.getTime() + 1));
    values = policyValues(input.family, head.values);
  } else return invalidPolicy();
  const latest = await tx.tertiary_policy_facts.findFirst({
    where: scope,
    orderBy: { revision: 'desc' },
    select: { revision: true },
  });
  const revision =
    Math.max(latest?.revision ?? 0, await projectionVersion(tx, scope)) + 1;
  const fact = await tx.tertiary_policy_facts.create({
    data: {
      ...scope,
      kind,
      revision,
      base_id: input.base_id,
      draft_id: draftId,
      actor_id: actor.userId,
      reason: input.reason,
      evidence: input.evidence,
      effective_from: from,
      effective_to: to,
      values,
      intent_id: input.intent_id,
      request,
    },
  });
  if (kind === 'published') await projectPublishedPolicy(tx, fact);
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: input.organization_id,
      user_id: actor.userId,
      action: `tertiary.policy.${kind}`,
      resource_type: 'tertiary_policy_fact',
      resource_id: fact.id,
      changes: { family: input.family, revision },
      status: 'success',
    },
  });
  return { fact, replayed: false };
}
