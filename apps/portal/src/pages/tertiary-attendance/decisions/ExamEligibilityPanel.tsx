/**
 * US-86.6 exam-registration eligibility (attendance dimension). Renders only
 * the explicit state the backend evaluated for the exact exam, programme and
 * evidence version. The portal never computes eligibility from a percentage
 * or a cached projection; a stale (409) answer offers a reload instead.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import Refresh from '@mui/icons-material/Refresh';
import {
  classifyTertiaryError,
  type TertiaryExamEligibility,
} from '@/lib/api/tertiary-attendance-decisions-api';
import type { TertiaryDecisionContext } from './decision-context';
import { DecisionHistoryDialog } from './DecisionHistoryDialog';
import {
  EligibilityStateChip,
} from './EligibilityStateChip';
import { ELIGIBILITY_SOURCE_TEXT, ELIGIBILITY_STATE_DISPLAY } from './EligibilityStateChip.helpers';
import { PanelEmpty, PanelError, PanelSkeleton } from './TertiaryPanelStates';
import { examContextReady, useExamEligibility } from './useDecisionChain';

export const STALE_PROMPT =
  'This eligibility answer is out of date because the decision or its evidence changed. Reload to see the current state.';

export function ExamEligibilityView({
  result,
  onShowHistory,
}: {
  result: TertiaryExamEligibility;
  onShowHistory?: () => void;
}) {
  const display = ELIGIBILITY_STATE_DISPLAY[result.state];
  return (
    <Stack spacing={2}>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
        <Typography variant="body1">Attendance eligibility:</Typography>
        <EligibilityStateChip state={result.state} />
      </Stack>
      {display && <Typography variant="body2">{display.description}</Typography>}
      <Table size="small" aria-label="Eligibility details">
        <TableBody>
          <TableRow>
            <TableCell component="th" scope="row">Basis</TableCell>
            <TableCell data-testid="eligibility-source">
              {ELIGIBILITY_SOURCE_TEXT[result.source] ?? result.source}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">Exam version</TableCell>
            <TableCell>v{result.exam_version}</TableCell>
          </TableRow>
          {result.exception_id && (
            <TableRow>
              <TableCell component="th" scope="row">Exception</TableCell>
              <TableCell>{result.exception_id}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {result.decision_id && onShowHistory && (
        <Box>
          <Button onClick={onShowHistory} sx={{ minHeight: 44 }}>View decision history</Button>
        </Box>
      )}
      {result.source === 'no_decision' && <PanelEmpty />}
    </Stack>
  );
}

export function ExamEligibilityPanel({ context }: { context: TertiaryDecisionContext }) {
  const query = useExamEligibility(context);
  const [historyOpen, setHistoryOpen] = useState(false);
  const ready = examContextReady(context);
  const stale = query.isError && classifyTertiaryError(query.error).kind === 'stale';

  return (
    <Box component="section" aria-labelledby="tertiary-exam-heading">
      <Typography id="tertiary-exam-heading" variant="h6" component="h2" gutterBottom>
        Exam eligibility
      </Typography>
      {!ready ? (
        <PanelEmpty
          text="Choose the learner, exam, exam version and rule version"
          hint="Eligibility is read for one exact exam version."
        />
      ) : query.isPending ? (
        <PanelSkeleton label="exam eligibility" />
      ) : stale ? (
        <Alert
          severity="warning"
          icon={<Refresh />}
          data-testid="stale-reload"
          action={
            <Button color="inherit" onClick={() => void query.refetch()} sx={{ minHeight: 44 }}>
              Reload
            </Button>
          }
        >
          <AlertTitle>Out of date</AlertTitle>
          {STALE_PROMPT}
        </Alert>
      ) : query.isError ? (
        <PanelError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <ExamEligibilityView result={query.data} onShowHistory={() => setHistoryOpen(true)} />
          <DecisionHistoryDialog
            decisionId={query.data.decision_id}
            open={historyOpen}
            onClose={() => setHistoryOpen(false)}
          />
        </>
      )}
    </Box>
  );
}
