/**
 * Assignment Submissions (grader) — Feature 64 US-64.3.
 * Paginated submission list with lateness and file-state chips, exact-decimal mark entry
 * through the journey result route (each save is a new result version), Return/Publish
 * gated by the school review rule, and a history drawer of superseding versions.
 * The legacy POST /assignments/submissions/:id/grade path is no longer used here.
 * Online-only (LB-18): offline shows an explicit state and saves nothing.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import GradeIcon from '@mui/icons-material/Grade';
import HistoryIcon from '@mui/icons-material/History';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAssignmentSubmissions } from '@/hooks/queries/useLMS';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { FileStateChip, LatenessChip } from '@/components/lms/assignment-journey/JourneyChips';
import { ResultEntryDialog } from '@/components/lms/assignment-journey/ResultEntryDialog';
import { ResultHistoryDrawer } from '@/components/lms/assignment-journey/ResultHistoryDrawer';
import {
  JourneyEmptyState,
  JourneyErrorNotice,
  JourneyLoadingSkeleton,
  JourneyOfflineNotice,
} from '@/components/lms/assignment-journey/JourneyStateNotice';

// TODO(feature-64): replace with the generated grader attempt-list type. Today
// GET /assignments/:id/submissions returns legacy submission rows; `attempt_id`,
// `lateness` and `files` are read only when the backend projects them. Without an
// attempt id the journey result routes cannot be addressed, so marking stays disabled.
interface SubmissionRow {
  id: string;
  student_name: string;
  submitted_at?: string | null;
  status?: string;
  max_score?: number | string | null;
  attempt_id?: string | null;
  lateness?: string | null;
  files?: { fileId: string; state: string; name?: string }[];
}

const ROWS_PER_PAGE = 25;
const NO_ATTEMPT_TOOLTIP =
  'Marking needs a journey attempt for this submission. This submission has none yet.';

export default function AssignmentSubmissions() {
  const online = useOnlineStatus();
  const [assignmentId, setAssignmentId] = useState('');
  const [page, setPage] = useState(0);
  const [entryFor, setEntryFor] = useState<SubmissionRow | null>(null);
  const [historyFor, setHistoryFor] = useState<SubmissionRow | null>(null);
  const trimmedId = assignmentId.trim();
  const { data, isLoading, error, refetch } = useAssignmentSubmissions(online ? trimmedId : '');

  const rows = (data ?? []) as unknown as SubmissionRow[];
  const pageRows = rows.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Assignment Submissions" description="Review submissions and record results" />

      {!online && <JourneyOfflineNotice />}

      <TextField
        label="Assignment ID"
        value={assignmentId}
        onChange={(e) => { setAssignmentId(e.target.value); setPage(0); }}
        placeholder="Enter an assignment ID to view submissions"
        sx={{ maxWidth: '28rem' }}
      />

      {!trimmedId && (
        <JourneyEmptyState message="Enter an assignment ID" detail="Submissions for that assignment appear here." />
      )}

      {trimmedId && online && (
        <Card variant="outlined">
          <CardHeader title="Submissions" subheader={isLoading ? 'Loading…' : `${rows.length} submission${rows.length === 1 ? '' : 's'}`} />
          <CardContent>
            {isLoading && <JourneyLoadingSkeleton label="Loading submissions" />}
            {!isLoading && error && (
              <JourneyErrorNotice
                error={error}
                onRetry={() => void refetch()}
                fallbackTitle="Could not load submissions"
                copy={{ denied: 'You are not assigned to this class.' }}
              />
            )}
            {!isLoading && !error && rows.length === 0 && <JourneyEmptyState message="No submissions yet" />}
            {!isLoading && !error && rows.length > 0 && (
              <>
                <Table aria-label="Submissions">
                  <TableHead>
                    <TableRow>
                      <TableCell>Learner</TableCell>
                      <TableCell>Received</TableCell>
                      <TableCell>Lateness</TableCell>
                      <TableCell>Files</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pageRows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{row.student_name}</TableCell>
                        <TableCell>{row.submitted_at ? new Date(row.submitted_at).toLocaleString() : 'Not submitted'}</TableCell>
                        <TableCell><LatenessChip lateness={row.lateness} /></TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
                            {row.files && row.files.length > 0
                              ? row.files.map((f) => <FileStateChip key={f.fileId} state={f.state} name={f.name} />)
                              : '—'}
                          </Stack>
                        </TableCell>
                        <TableCell align="right">
                          <Tooltip title={row.attempt_id ? '' : NO_ATTEMPT_TOOLTIP}>
                            <span>
                              <Button
                                size="small"
                                startIcon={<GradeIcon aria-hidden />}
                                disabled={!row.attempt_id}
                                onClick={() => setEntryFor(row)}
                                aria-label={row.attempt_id ? `Mark ${row.student_name}` : `Mark ${row.student_name}. ${NO_ATTEMPT_TOOLTIP}`}
                              >
                                Mark
                              </Button>
                            </span>
                          </Tooltip>
                          <Tooltip title={row.attempt_id ? '' : NO_ATTEMPT_TOOLTIP}>
                            <span>
                              <Button
                                size="small"
                                startIcon={<HistoryIcon aria-hidden />}
                                disabled={!row.attempt_id}
                                onClick={() => setHistoryFor(row)}
                                aria-label={`Result history for ${row.student_name}`}
                              >
                                History
                              </Button>
                            </span>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <TablePagination
                  component="div"
                  count={rows.length}
                  page={page}
                  onPageChange={(_, next) => setPage(next)}
                  rowsPerPage={ROWS_PER_PAGE}
                  rowsPerPageOptions={[ROWS_PER_PAGE]}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}

      {entryFor?.attempt_id && (
        <ResultEntryDialog
          open
          attemptId={entryFor.attempt_id}
          learnerName={entryFor.student_name}
          maxScore={entryFor.max_score}
          onClose={() => setEntryFor(null)}
        />
      )}
      <ResultHistoryDrawer
        open={Boolean(historyFor?.attempt_id)}
        attemptId={historyFor?.attempt_id ?? null}
        learnerName={historyFor?.student_name}
        maxScore={historyFor?.max_score}
        onClose={() => setHistoryFor(null)}
      />
    </Box>
  );
}
