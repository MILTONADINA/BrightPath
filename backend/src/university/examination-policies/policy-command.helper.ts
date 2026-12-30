import { isUUID } from 'class-validator';
import type { Prisma } from '@prisma/client';
import {
  POLICY_FAMILIES,
  policyRefusal,
  policyValues,
  text,
  type PolicyFamily,
} from './policy-values.helper';

export interface PolicyCommand {
  organizationId: string;
  programmeId: string;
  family: PolicyFamily;
  intentId: string;
  transition: 'draft' | 'publish' | 'withdraw';
  expectedHeadId: string | null;
  draftId: string | null;
  values: unknown;
  reason: string;
  evidence: { reference: string; provenance: string }[];
  validFrom: Date;
  validTo: Date | null;
}

export function canonicalCommand(
  command: PolicyCommand,
): Prisma.InputJsonObject {
  for (const id of [
    command.organizationId,
    command.programmeId,
    command.intentId,
  ]) {
    if (!isUUID(id))
      policyRefusal('RESEARCH.POLICY.INVALID', 'Invalid scoped identifier');
  }
  for (const id of [command.expectedHeadId, command.draftId]) {
    if (id !== null && !isUUID(id))
      policyRefusal('RESEARCH.POLICY.INVALID', 'Invalid lineage identifier');
  }
  if (
    !POLICY_FAMILIES.includes(command.family) ||
    !['draft', 'publish', 'withdraw'].includes(command.transition)
  )
    policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'Unknown policy family or transition',
    );
  if (
    !(command.validFrom instanceof Date) ||
    !Number.isFinite(command.validFrom.getTime()) ||
    (command.validTo !== null &&
      (!(command.validTo instanceof Date) ||
        !Number.isFinite(command.validTo.getTime()) ||
        command.validTo <= command.validFrom))
  )
    policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'An explicit valid effective window is required',
    );
  if (
    !Array.isArray(command.evidence) ||
    !command.evidence.length ||
    command.evidence.length > 100
  )
    policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'Evidence and provenance are required',
    );
  if ((command.transition === 'publish') !== (command.draftId !== null))
    policyRefusal(
      'RESEARCH.POLICY.INVALID',
      'Only publication references an exact draft',
    );
  return {
    organizationId: command.organizationId,
    programmeId: command.programmeId,
    family: command.family,
    intentId: command.intentId,
    transition: command.transition,
    expectedHeadId: command.expectedHeadId,
    draftId: command.draftId,
    values:
      command.transition === 'draft'
        ? { ...policyValues(command.family, command.values) }
        : null,
    reason: text(command.reason),
    evidence: command.evidence.map((item) => ({
      reference: text(item.reference),
      provenance: text(item.provenance),
    })),
    validFrom: command.validFrom.toISOString(),
    validTo: command.validTo?.toISOString() ?? null,
  };
}
