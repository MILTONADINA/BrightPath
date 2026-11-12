/**
 * Feature 87 US-87.10 staff Results screen (/portal/tertiary/exams/results;
 * route registered by another group).
 *
 * Pseudonymous marking list, moderation status and board approval. Publish is
 * disabled until the mark is moderated and board-approved, and whenever the
 * backend answers POLICY.MISSING. A published result is corrected only through
 * a new version that links its transcript and GPA source. Supplementary,
 * retake and deferred decisions are shown separately and never automatic.
 *
 * A denied action (403; capabilities are deny-all until granted) shows the
 * non-disclosing denied notice for that action only.
 *
 * Connected-only: no part of this screen is cached or replayed offline.
 */
import { useCallback, useReducer, useState } from 'react';
import { Box, Container, Stack, Typography } from '@mui/material';
import type { TertiaryExamApiError } from '@/lib/api/tertiary-exams-results';
import { ConnectedOnlyNotice, useTertiaryExamOnline } from '@/lib/tertiary-exams-cache';
import { ExamEmptyState, ExamErrorAlert } from './ExamScreenStates';
import { ResultsMarkCard } from './ResultsMarkCard';
import { ResultsMarkEntryForm } from './ResultsMarkEntryForm';
import { initialResultsState, resultsReducer } from './results-state';

export default function ResultsPage() {
  const online = useTertiaryExamOnline();
  const [state, dispatch] = useReducer(resultsReducer, initialResultsState);
  const [error, setError] = useState<TertiaryExamApiError | null>(null);

  const handleError = useCallback((e: TertiaryExamApiError) => {
    if (e.kind === 'policy_missing') dispatch({ type: 'policy_missing' });
    setError(e);
  }, []);

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1">
            Examination results
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Marks are listed by script pseudonym. A result publishes only after moderation and board
            approval.
          </Typography>
        </Box>
        <ConnectedOnlyNotice offline={!online} />
        {online && (
          <>
            <ResultsMarkEntryForm
              onEntered={(entry) => {
                setError(null);
                dispatch({ type: 'entered', entry });
              }}
              onAddressed={(markId) => dispatch({ type: 'addressed', markId })}
              onError={handleError}
            />
            {error && <ExamErrorAlert error={error} />}
            <Box component="section" aria-label="Marking list">
              <Typography variant="h6" component="h2" gutterBottom>
                Marking list
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Shows marks entered or opened in this session.
              </Typography>
              {state.rows.length === 0 ? (
                <ExamEmptyState message="No marks in this session yet." />
              ) : (
                <Stack spacing={2}>
                  {state.rows.map((row) => (
                    <ResultsMarkCard
                      key={row.markId}
                      row={row}
                      policyMissing={state.policyMissing}
                      dispatch={dispatch}
                      onError={handleError}
                    />
                  ))}
                </Stack>
              )}
            </Box>
          </>
        )}
      </Stack>
    </Container>
  );
}
