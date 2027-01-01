import { governanceReservationPolicy } from '../../lms-reservation-policy';
import type { LifecycleActor } from '../../lms-lifecycle-scope.service';
import {
  unavailable,
  validateGovernanceValues,
} from '../lms-policy-validation.helper';
import { DRAFT_LANE } from './lms-policy-bindings';
import type { LmsPolicyDraftDto } from './lms-policy-draft.dto';
import type { DraftFamily } from './lms-policy-drafts.service';

/** The values a draft would publish, checked as the publication checks them. */
export async function checkedDraft(
  actor: LifecycleActor,
  family: DraftFamily,
  input: Omit<LmsPolicyDraftDto, 'schoolId'>,
) {
  const effectiveTo = new Date(input.effectiveTo);
  if (!(effectiveTo > new Date())) unavailable('GOVERNANCE_VALUES_INVALID');
  // The DTO instance carries every declared field; keep the stated ones.
  const entries = input.entries.map((entry) =>
    Object.fromEntries(
      Object.entries(entry).filter(([, value]) => value !== undefined),
    ),
  );
  await validateGovernanceValues(
    {
      tenantId: actor.tenantId,
      schoolId: actor.schoolId,
      family,
      profileVersion: DRAFT_LANE.version,
      artifactRef: DRAFT_LANE.artifactRef,
      subjectId: actor.personId,
      effectiveFrom: new Date(),
      effectiveTo,
      provenance: DRAFT_LANE.artifactRef,
      state: input.state,
      values: input.state === 'withdrawn' && !entries.length ? {} : { entries },
    },
    { ...DRAFT_LANE, operationIds: new Set<string>() },
    governanceReservationPolicy,
  );
  return { effectiveTo, entries };
}
