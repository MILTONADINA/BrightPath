import type { RegistrationSnapshot } from '../academic/tertiary-registration.helper';

export interface EvaluationFacts {
  studentActive: boolean;
  authorityOk: boolean;
  windowOpen: boolean;
  alreadyHeld: boolean;
}

/**
 * FR-004 / US-88.3. Builds the predicate snapshot for one offering from facts
 * read in the same transaction. No load policy, prerequisite, corequisite,
 * accommodation or timetable source is modelled in the schema yet, so those
 * predicates are reported as failing rather than defaulted to passing (LB-07:
 * an undecided value refuses until configured).
 */
export function snapshotForOffering(
  facts: EvaluationFacts,
): RegistrationSnapshot {
  return {
    versions: { catalogue: 0, achievement: 0, timetable: 0, membership: 0 },
    authorityOk: facts.authorityOk,
    membershipOk: facts.studentActive,
    windowOpen: facts.windowOpen,
    prerequisitesMet: false,
    corequisitesMet: false,
    repeatAllowed: !facts.alreadyHeld,
    loads: [{ kind: 'credit', limit: undefined, requested: 0, current: 0 }],
    accommodation: { required: true, valid: false },
    timetableCollision: { present: true, authorised: false },
  };
}
