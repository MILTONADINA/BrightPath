import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import {
  parseLmsQuizError,
  reorderLmsQuizQuestions,
  type LmsQuizApiError,
  type LmsQuizQuestion,
} from '@/lib/api/lms/lms-quiz.fetch';
import QuizErrorAlert from './QuizErrorAlert';
import { QUESTION_TYPE_LABELS } from './question-payload';
import { newIntentId, questionHasTextAlternative } from './quiz-session-state';

interface QuizQuestionOrderListProps {
  quizId: string;
  status: string;
  questions: LmsQuizQuestion[];
  onReordered: (questions: LmsQuizQuestion[], versionNo: number | null) => void;
}

/**
 * Question order (US-71.4). Move up/down buttons are native buttons, so they
 * are keyboard operable; each move calls the reorder endpoint. After
 * publication a reorder creates a new version and attempts already started
 * keep their own order.
 */
export default function QuizQuestionOrderList({ quizId, status, questions, onReordered }: QuizQuestionOrderListProps) {
  const [error, setError] = useState<LmsQuizApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const [announce, setAnnounce] = useState('');
  const pending = useRef<{ key: string; intent: string } | null>(null);
  const published = status === 'PUBLISHED';

  const move = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    [next[index], next[target]] = [next[target], next[index]];
    const ids = next.map((q) => q.id);
    const key = ids.join(',');
    // Retrying the same order reuses its intent; a different order gets a new one.
    if (pending.current?.key !== key) pending.current = { key, intent: newIntentId() };
    setSaving(true);
    setError(null);
    try {
      const result = await reorderLmsQuizQuestions(pending.current.intent, quizId, ids);
      pending.current = null;
      onReordered(
        next.map((q, i) => ({ ...q, position: i + 1 })),
        result.version?.version_no ?? null,
      );
      setAnnounce(
        result.version
          ? `Moved. New version ${result.version.version_no} created; existing attempts keep their order.`
          : `Moved question to position ${target + 1}.`,
      );
    } catch (e) {
      setError(parseLmsQuizError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="section" aria-labelledby={`quiz-order-heading-${quizId}`} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography id={`quiz-order-heading-${quizId}`} variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        Question order
      </Typography>
      <Alert severity={published ? 'warning' : 'info'}>
        {published
          ? 'This quiz is published: reordering creates a new version. Attempts already started keep the order they began with.'
          : 'Reordering after publication creates a new version; attempts already started keep their order.'}
      </Alert>
      <QuizErrorAlert error={error} />
      <Typography role="status" aria-live="polite" sx={{ position: 'absolute', left: -10000 }}>
        {announce}
      </Typography>
      {questions.length === 0 ? (
        <Typography color="text.secondary">No questions yet.</Typography>
      ) : (
        <List aria-label="Questions in order">
          {questions.map((q, i) => (
            <ListItem
              key={q.id}
              divider
              secondaryAction={
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <IconButton
                    aria-label={`Move question ${i + 1} up`}
                    disabled={saving || i === 0}
                    onClick={() => { void move(i, -1); }}
                    sx={{ minWidth: 48, minHeight: 48 }}
                  >
                    <ArrowUpwardIcon />
                  </IconButton>
                  <IconButton
                    aria-label={`Move question ${i + 1} down`}
                    disabled={saving || i === questions.length - 1}
                    onClick={() => { void move(i, 1); }}
                    sx={{ minWidth: 48, minHeight: 48 }}
                  >
                    <ArrowDownwardIcon />
                  </IconButton>
                </Box>
              }
              sx={{ pr: 14 }}
            >
              <ListItemText
                primary={`${i + 1}. ${q.prompt}`}
                secondary={`${QUESTION_TYPE_LABELS[q.question_type] ?? q.question_type} · ${q.points} point(s) · ${
                  questionHasTextAlternative(q) ? 'Text alternative present' : 'Missing text alternative'
                }`}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}
