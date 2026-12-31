import type { Prisma, tertiary_policy_facts } from '@prisma/client';
import {
  invalidPolicy,
  POLICY_FAMILIES,
  type PolicyDraftInput,
  type PolicyDecisionInput,
} from './policy-contract';
import { storedValues } from './policy-columns.helper';

/** The declared fields of a command, and no others: the shape the ledger can
 * answer back from its typed columns.
 */
export function commandRequest(
  actorId: string,
  kind: 'draft' | 'published' | 'withdrawn',
  input: PolicyDraftInput | PolicyDecisionInput,
): Prisma.InputJsonObject {
  const command = {
    kind,
    actor_id: actorId,
    organization_id: input.organization_id,
    family: input.family,
    programme_key: input.programme_key,
    base_id: input.base_id,
    intent_id: input.intent_id,
    reason: input.reason,
    evidence: input.evidence,
  };
  if ('draft_id' in input && kind !== 'draft')
    return { ...command, draft_id: input.draft_id };
  if (!('effective_from' in input)) return command;
  return {
    ...command,
    effective_from: input.effective_from.toISOString(),
    effective_to: input.effective_to.toISOString(),
    values: input.values,
  };
}

/** Rebuilds the command a stored fact answered, so that a repeated intent is
 * compared on typed columns. A withdrawal names the head it ends, which is its
 * base.
 */
export function storedRequest(
  row: tertiary_policy_facts,
): Prisma.InputJsonObject {
  const family = POLICY_FAMILIES.find((value) => value === row.family);
  if (!family) return invalidPolicy();
  const command = {
    kind: row.kind,
    actor_id: row.actor_id,
    organization_id: row.organization_id,
    family,
    programme_key: row.programme_key,
    base_id: row.base_id,
    intent_id: row.intent_id,
    reason: row.reason,
    evidence: row.evidence,
  };
  if (row.kind !== 'draft')
    return {
      ...command,
      draft_id: row.kind === 'published' ? row.draft_id : row.base_id,
    };
  return {
    ...command,
    effective_from: row.effective_from.toISOString(),
    effective_to: row.effective_to.toISOString(),
    values: storedValues(family, row),
  };
}
