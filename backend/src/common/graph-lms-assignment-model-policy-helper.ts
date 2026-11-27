import { parseLmsAssignmentAnchor } from '../lms/lms-assignment-anchor.helper';
import { evaluateLmsPolicyInputs } from '../lms/lms-assignment-policy.helper';
import { assertNoMutablePolicyFields } from '../lms/lms-assignment-mutable-fields.guard';
import {
  parseClientCapturedAt,
  validateLmsDraftPayload,
  validateLmsSubmissionPayload,
} from '../lms/lms-submission-payload.helper';
import { deriveLateness } from '../lms/lms-lateness.helper';
import {
  assertLmsFileAttachable,
  assertLmsFilePayloadAttachable,
  assertLmsFileReservation,
  nextLmsFileObjectState,
} from '../lms/lms-assignment-file-reservation.helper';

/**
 * BPB-LMS-ASSIGNMENT-MODEL D2 policy-input boundary (feature 65). A thin, pure facade over
 * the rules the services already enforce; it adds no rule of its own, so the graph anchors
 * and the services can never disagree.
 *
 * - anchor: exactly one delivery anchor (FR-001, BP-BLUEPRINT-0634)
 * - policyInputs / mutableFields: the immutable publication policy (FR-002, BP-BLUEPRINT-0635)
 * - fileReservation / fileObjectState / fileAttachable: the dormant file limits
 *   (FR-003, BP-BLUEPRINT-0636)
 * - submissionPayload / draftPayload / clientCapturedAt: one payload of the approved type
 *   (FR-006, BP-BLUEPRINT-0640; receipts BP-BLUEPRINT-0637 / 0641)
 * - lateness: a derived fact only, never a penalty (FR-005, BP-BLUEPRINT-0639)
 */
export const graphLmsAssignmentModelPolicy = Object.freeze({
  anchor: parseLmsAssignmentAnchor,
  policyInputs: evaluateLmsPolicyInputs,
  mutableFields: assertNoMutablePolicyFields,
  fileReservation: assertLmsFileReservation,
  fileObjectState: nextLmsFileObjectState,
  fileAttachable: assertLmsFileAttachable,
  filePayloadAttachable: assertLmsFilePayloadAttachable,
  submissionPayload: validateLmsSubmissionPayload,
  draftPayload: validateLmsDraftPayload,
  clientCapturedAt: parseClientCapturedAt,
  lateness: deriveLateness,
});

export type GraphLmsAssignmentModelPolicy =
  typeof graphLmsAssignmentModelPolicy;
