import { Prisma, type PrismaClient } from '@prisma/client';
import { APPROVER_FAMILIES } from '../../approver-grants/approver-families';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import type { NamedEvidenceApprover } from './evidence-contract';

/** The families this module may ask for; no other listed family is reachable. */
const EVIDENCE_FAMILIES: ReadonlySet<string> = new Set([
  'METRIC_VALUES',
  'GEOGRAPHY',
  'JOURNEY',
  'WIRE_PREREQUISITE',
]);

/** Longer than the write it guards can live (the client's 5 s default). */
const GUARD_TIMEOUT_MS = 15_000;

/**
 * Binds the FR-018 approver port to the school-named grant. A family not yet on
 * the closed list is refused here. The evidence writes are serializable and the
 * grant adapter answers only read committed (feature 30 FR-026), so the question
 * is asked on a guard transaction that keeps the school grant lock until the
 * write has committed: no nomination can be withdrawn in between.
 */
export function evidenceApprovers(
  named: Pick<NamedApproverService, 'isNamedApprover'>,
  prisma: Pick<PrismaClient, '$transaction'>,
): NamedEvidenceApprover {
  const ask: NamedEvidenceApprover['isNamedApprover'] = (
    schoolOrInstitutionId,
    family,
    personId,
    tx,
  ) =>
    EVIDENCE_FAMILIES.has(family) &&
    APPROVER_FAMILIES.some((listed) => listed === family)
      ? named.isNamedApprover(schoolOrInstitutionId, family, personId, tx)
      : Promise.resolve(false);
  return {
    isNamedApprover: ask,
    whileHeld: (write) =>
      prisma.$transaction(
        (guard) =>
          write({
            isNamedApprover: (school, family, person) =>
              ask(school, family, person, guard),
          }),
        {
          isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
          timeout: GUARD_TIMEOUT_MS,
        },
      ),
  };
}
