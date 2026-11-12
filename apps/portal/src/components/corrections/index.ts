/** Feature 41 FR-008: reusable "Correct with reason" pattern (no undo after commit). */
export * from './correction.types';
export * from './correctionClient';
export { useCorrectionSubmission, REASON_REQUIRED_MESSAGE, type CorrectionSubmission } from './useCorrectionSubmission';
export { CorrectionPriorVersionPanel } from './CorrectionPriorVersionPanel';
export {
  CorrectWithReason,
  COMMITTED_TITLE,
  COMMITTED_DESCRIPTION,
  type CorrectWithReasonProps,
} from './CorrectWithReason';
