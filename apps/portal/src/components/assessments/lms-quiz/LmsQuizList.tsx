import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { formatSchoolInstant } from './useLmsQuizList';
import { LMS_QUIZ_COPY, type LmsQuizSummary } from './lmsQuizTypes';

/**
 * Feature 70 US-70.1 staff quiz list: status and window only (no questions, no keys). Layout is
 * mobile-first and uses logical properties so it reflows for large text and RTL.
 */

const TARGET = { minHeight: 48, minWidth: 48 };

export interface LmsQuizListProps {
  items: LmsQuizSummary[];
  timezone: string | null;
  loading: boolean;
  loadMoreError: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onPublish: (quiz: LmsQuizSummary) => void;
}

export default function LmsQuizList(props: LmsQuizListProps) {
  const { items, timezone, loading, loadMoreError, hasMore, loadingMore, onLoadMore, onPublish } = props;

  if (loading) {
    return (
      <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 3 }}>
        <CircularProgress size={20} aria-hidden />
        <Typography variant="body2">Loading quizzes…</Typography>
      </Box>
    );
  }

  return (
    <Box component="section" aria-labelledby="lms-quiz-list-title" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="lms-quiz-list-title" variant="h6" component="h2">
        {LMS_QUIZ_COPY.listTitle}
      </Typography>
      {items.length === 0 ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{LMS_QUIZ_COPY.empty}</Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {items.map((quiz) => (
            <Box
              component="li"
              key={quiz.publication_id}
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                p: 2,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" component="h3">
                  Quiz <bdi>{quiz.quiz_id.slice(0, 8)}</bdi>
                </Typography>
                <Typography variant="body2">Status: Published (version {quiz.version_no})</Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Opens {formatSchoolInstant(quiz.window_opens_at, timezone)} · Closes{' '}
                  {formatSchoolInstant(quiz.window_closes_at, timezone)}
                </Typography>
              </Box>
              <Button
                variant="outlined"
                onClick={() => onPublish(quiz)}
                sx={TARGET}
                aria-label={`${LMS_QUIZ_COPY.publishAction} of quiz ${quiz.quiz_id.slice(0, 8)}`}
              >
                {LMS_QUIZ_COPY.publishAction}
              </Button>
            </Box>
          ))}
        </Box>
      )}
      {loadMoreError && (
        <Alert
          severity="error"
          action={<Button color="inherit" onClick={onLoadMore} sx={TARGET}>{LMS_QUIZ_COPY.retry}</Button>}
        >
          {LMS_QUIZ_COPY.loadError}
        </Alert>
      )}
      {hasMore && !loadMoreError && (
        <Button onClick={onLoadMore} disabled={loadingMore} sx={{ ...TARGET, alignSelf: 'flex-start' }}>
          {loadingMore ? 'Loading…' : LMS_QUIZ_COPY.loadMore}
        </Button>
      )}
    </Box>
  );
}
