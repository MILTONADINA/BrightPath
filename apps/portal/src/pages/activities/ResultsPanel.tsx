/**
 * Results screen (US-03.4, BP-ACTIVITY-ACHIEVEMENT-RECORD-001; feature 03
 * Screen Requirements): private by default with a visible text "Not
 * published" chip; correction dialog with the stale-source error; no rank,
 * merit or conduct column anywhere. Record and correct controls render only
 * when their operation is in `enabledOperations` (INV-TRUTH-003). This screen
 * has no publish control: recognition publication is its own review screen,
 * opened per result through `onReviewRecognition` (US-03.5).
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  fetchResults,
  NO_ENABLED_ACTIVITY_OPERATIONS,
  type EnabledActivityOperations,
  type RecognitionState,
  type ResultRow,
} from './activitiesApi';
import {
  NotPublishedChip,
  OnlineOnlyNotice,
  PanelDenied,
  PanelEmpty,
  PanelError,
  PanelSkeleton,
  StateChip,
} from './ActivityPanelStates';
import ResultCorrectionDialog from './ResultCorrectionDialog';
import ResultRecordForm from './ResultRecordForm';
import { CursorPager } from './useCursorList';
import { useCursorList } from './useCursorList.helpers';

interface Props {
  eventId?: string | null;
  enabledOperations?: EnabledActivityOperations;
  /**
   * US-03.5: opens the separate recognition review screen for one result. The
   * action renders only when the recognition publish operation is enabled
   * (INV-TRUTH-003); with the default empty set nothing renders.
   */
  onReviewRecognition?: (resultId: string, recognitionState: RecognitionState | null) => void;
}

export function PublicationChip({ row }: { row: ResultRow }) {
  if (row.recognition_state === 'PUBLISHED') return <StateChip label="Recognition published" />;
  return <NotPublishedChip />;
}

export default function ResultsPanel({
  eventId = null,
  enabledOperations = NO_ENABLED_ACTIVITY_OPERATIONS,
  onReviewRecognition,
}: Props) {
  const canReview = Boolean(onReviewRecognition) && enabledOperations.has('ACTIVITY_RECOGNITION_PUBLISH');
  const canRecord = enabledOperations.has('ACTIVITY_RESULT_RECORD');
  const canCorrect = enabledOperations.has('ACTIVITY_RESULT_CORRECT');
  const list = useCursorList('results', fetchResults, { event_id: eventId ?? undefined });
  const [correcting, setCorrecting] = useState<ResultRow | null>(null);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6" component="h2">
        Results
      </Typography>
      <Typography color="text.secondary">
        Results are private to the school. Recording a result publishes nothing.
      </Typography>
      <OnlineOnlyNotice />

      {canRecord && eventId ? (
        <ResultRecordForm eventId={eventId} onRecorded={() => void list.query.refetch()} />
      ) : null}

      {list.query.isLoading ? <PanelSkeleton label="Loading results" /> : null}
      {list.denied ? <PanelDenied what="activity results" /> : null}
      {list.query.isError && !list.denied ? (
        <PanelError
          message="Results could not be loaded. Try again."
          onRetry={() => void list.query.refetch()}
        />
      ) : null}

      {list.query.data ? (
        <Paper variant="outlined">
          {list.rows.length === 0 ? (
            <PanelEmpty>No results recorded yet</PanelEmpty>
          ) : (
            <Table size="small" aria-label="Activity results">
              <TableHead>
                <TableRow>
                  <TableCell>Participation</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell>Source</TableCell>
                  <TableCell>Version</TableCell>
                  <TableCell>Publication</TableCell>
                  {canCorrect || canReview ? <TableCell>Actions</TableCell> : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {list.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.participation_id}</TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.value}</TableCell>
                    <TableCell sx={{ overflowWrap: 'anywhere' }}>{row.source_ref}</TableCell>
                    <TableCell>{row.current_version}</TableCell>
                    <TableCell>
                      <PublicationChip row={row} />
                    </TableCell>
                    {canCorrect || canReview ? (
                      <TableCell>
                        {canCorrect ? (
                          <Button size="small" onClick={() => setCorrecting(row)}>
                            Correct
                          </Button>
                        ) : null}
                        {canReview ? (
                          <Button
                            size="small"
                            aria-label={`Review recognition for result ${row.value}`}
                            onClick={() => onReviewRecognition?.(row.id, row.recognition_state ?? null)}
                          >
                            Review recognition
                          </Button>
                        ) : null}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <CursorPager
            pageNumber={list.pageNumber}
            hasPrevious={list.hasPrevious}
            hasNext={list.hasNext}
            onPrevious={list.previous}
            onNext={list.next}
          />
        </Paper>
      ) : null}

      {canCorrect ? (
        <ResultCorrectionDialog
          result={correcting}
          onClose={() => setCorrecting(null)}
          onCorrected={() => {
            setCorrecting(null);
            void list.query.refetch();
          }}
        />
      ) : null}
    </Box>
  );
}
