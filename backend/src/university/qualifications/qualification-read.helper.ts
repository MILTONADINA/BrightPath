import type { Prisma } from '@prisma/client';
import {
  QualificationApproverPort,
  requireApprover,
  requireProgramme,
} from './qualification-authority.helper';
import {
  QUALIFICATION_FAMILIES,
  refuse,
  type FactInput,
  type QualificationScope,
} from './qualification-contract';

export type QualificationSelector = Pick<
  FactInput,
  | 'family'
  | 'programme_id'
  | 'subject_id'
  | 'criterion'
  | 'purpose'
  | 'related_person_id'
>;

/** Only the closed selector is forwarded; structural extra fields cannot replace server scope. */
export async function readQualificationFact(
  tx: Prisma.TransactionClient,
  approvers: QualificationApproverPort,
  scope: QualificationScope,
  actorId: string,
  selector: QualificationSelector,
  now: Date,
) {
  if (
    !scope.tenant_id ||
    !scope.organization_id ||
    !actorId ||
    !QUALIFICATION_FAMILIES.includes(selector.family) ||
    !selector.programme_id ||
    !selector.subject_id ||
    !selector.criterion
  )
    refuse('QUALIFICATION_INPUT_INVALID');
  await requireProgramme(tx, scope, selector.family, selector.programme_id);
  await requireApprover(
    approvers,
    tx,
    scope,
    `${selector.family}.read`,
    actorId,
  );
  const row = await tx.university_qualification_facts.findFirst({
    where: {
      ...scope,
      family: selector.family,
      programme_id: selector.programme_id,
      subject_id: selector.subject_id,
      criterion: selector.criterion,
      purpose: selector.purpose,
      related_person_id: selector.related_person_id,
      effective_from: { lte: now },
    },
    orderBy: { version: 'desc' },
  });
  if (!row || row.effective_to <= now || row.state === 'declared')
    return {
      state: 'unknown' as const,
      code: 'QUALIFICATION_CURRENT_EVIDENCE_REQUIRED',
      fact: null,
    };
  return { state: row.state, code: null, fact: row };
}

export function qualificationFactData(input: FactInput) {
  return {
    family: input.family,
    programme_id: input.programme_id,
    subject_id: input.subject_id,
    criterion: input.criterion,
    purpose: input.purpose,
    related_person_id: input.related_person_id,
    version: input.version,
    supersedes_id: input.supersedes_id,
    policy_id: input.policy_id,
    declaration_id: input.declaration_id,
    state: input.state,
    effective_from: input.effective_from,
    effective_to: input.effective_to,
    reason: input.reason,
    evidence: input.evidence.map((e) => ({ ...e })),
    details: input.details,
    intent_id: input.intent_id,
  };
}
