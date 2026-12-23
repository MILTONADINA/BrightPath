import { policyOperation } from './access-policy.service';
import { accommodationOperation } from './accommodation-grant.service';
import { guardianOperation } from './guardian-grant.service';
import type { AccessProposal } from './lms-access-drafts.service';
import type {
  LmsAccessPolicyPublishDto,
  LmsAccommodationDecisionDto,
  LmsGuardianDecisionDto,
} from './lms-access.dto';

/** The request minus its school and draft id: what gets drafted and compared. */
type Decision<T> = Omit<T, 'schoolId' | 'draftId'>;

export const policyProposal = (
  input: Decision<LmsAccessPolicyPublishDto>,
): AccessProposal => ({
  operation: policyOperation,
  family: input.family,
  content: input,
  subjects: {},
});

export const guardianProposal = (
  input: Decision<LmsGuardianDecisionDto>,
): AccessProposal => ({
  operation: guardianOperation,
  family: 'lms_guardian_material',
  content: input,
  subjects: {
    personId: input.target.guardianUserId,
    studentId: input.target.studentId,
  },
});

export const accommodationProposal = (
  input: Decision<LmsAccommodationDecisionDto>,
): AccessProposal => ({
  operation: accommodationOperation,
  family: 'lms_accommodation',
  content: input,
  subjects: { studentId: input.target.studentId },
});
