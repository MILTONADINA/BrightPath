/**
 * Offline-honest states for ONE assignment context (feature 69: US-69.2,
 * US-69.4, FR-004, FR-008).
 *
 * The section mounts each feature 69 state only for an id the caller really
 * has; it never derives a quiz or material id from another record:
 *
 * - `quizId` -> the "This quiz needs a connection" state with its connected
 *   recovery path (US-69.2). No package request is made here: the request
 *   needs the server-registered device id, which the portal never generates.
 *   Release 1 holds no proof receipts, so the state is shown up front.
 * - `materialId` -> the measured media representation list with the
 *   always-present "Read the transcript" control (US-69.4, FR-004, FR-008),
 *   then the print action, which renders only when the backend reports the
 *   `lms.material.print` claim enabled (FR-008; PrintAction gates itself).
 *
 * With neither id the section renders nothing and mounts no hook, so no
 * claims or representations request is spent on a metered connection.
 * One quiz and one material per section: callers must not fan this out per
 * list row (each material is a network read, and the quiz heading id is
 * page-unique).
 */
import Box from '@mui/material/Box';
import type { LmsOfflinePrintReceipt } from '@/hooks/useLmsOfflineContent';
import { MaterialRepresentations } from '../MaterialRepresentations';
import { PrintAction } from '../PrintAction';
import { QuizOfflineUnavailable } from '../QuizOfflineUnavailable';

export interface AssignmentOfflineSectionProps {
  /** Server id of a quiz shown on the page; omit when the page has none. */
  quizId?: string | null;
  /** Server id of a course material shown on the page; omit when none. */
  materialId?: string | null;
  /** Opens the online quiz journey; omitted until that route exists. */
  onContinueOnline?: () => void;
  /** Opens the text/transcript alternative; omitted until a viewer exists. */
  onReadTranscript?: (textAlternativeRef: string) => void;
  /** Receives the accessible-text print receipt. */
  onPrintable?: (receipt: LmsOfflinePrintReceipt) => void;
}

function present(id: string | null | undefined): id is string {
  return typeof id === 'string' && id.trim().length > 0;
}

export function AssignmentOfflineSection({
  quizId,
  materialId,
  onContinueOnline,
  onReadTranscript,
  onPrintable,
}: AssignmentOfflineSectionProps) {
  const hasQuiz = present(quizId);
  const material = present(materialId) ? materialId : null;
  if (!hasQuiz && material === null) return null;

  return (
    <Box
      data-testid="assignment-offline-section"
      sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}
    >
      {hasQuiz && (
        // A passive mount must not steal focus on page load.
        <QuizOfflineUnavailable
          error={null}
          onContinueOnline={onContinueOnline}
          focusOnShow={false}
        />
      )}
      {material !== null && (
        <>
          <MaterialRepresentations materialId={material} onReadTranscript={onReadTranscript} />
          <PrintAction materialId={material} onPrintable={onPrintable} />
        </>
      )}
    </Box>
  );
}

export default AssignmentOfflineSection;
