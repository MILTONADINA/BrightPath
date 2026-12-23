/**
 * The evidence collector port over the school-named approver adapter (feature
 * 55 FR-014, FR-018; feature 30 FR-025..FR-028). The adapter answers only who
 * may collect. The pipeline half (the running artifact and the check of a
 * retained result) has no owner, so publication is refused before any write.
 */
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  isListedFamily,
  schoolAdapterPort,
} from '../security-ops/security-approver-bindings.helper';
import {
  evidencePublicationUnavailable,
  type OperationEvidenceCollectors,
} from './operation-evidence-publication.helper';

export const OPERATION_EVIDENCE_PIPELINE = 'OPERATION_EVIDENCE_PIPELINE';
/** The server-owned half: the running artifact and the retained result. */
export type OperationEvidencePipeline = Pick<
  OperationEvidenceCollectors,
  'currentBinding' | 'validateEvidence'
>;

export const ABSENT_OPERATION_EVIDENCE_PIPELINE: OperationEvidencePipeline = {
  currentBinding: evidencePublicationUnavailable,
  validateEvidence: evidencePublicationUnavailable,
};

export function operationEvidenceCollectorsFrom(
  named: NamedApproverService,
  pipeline: OperationEvidencePipeline,
): OperationEvidenceCollectors {
  return {
    isNamedApprover: schoolAdapterPort(named).isNamedApprover,
    // Only chooses which refusal is worded; it never admits anyone.
    hasNamedApprover: async (schoolId, family, personId, tx) =>
      !personId ||
      !isListedFamily(family) ||
      (await named.decision(schoolId, family, personId, tx)) !==
        'APPROVER_NOT_NAMED_YET',
    currentBinding: () => pipeline.currentBinding(),
    validateEvidence: (tx, actor, command) =>
      pipeline.validateEvidence(tx, actor, command),
  };
}
