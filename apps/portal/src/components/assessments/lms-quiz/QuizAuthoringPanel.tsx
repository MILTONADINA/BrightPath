import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { createLmsQuiz, parseLmsQuizError, type LmsQuizApiError } from '@/lib/api/lms/lms-quiz.fetch';
import QuizAnchorChooser, { type QuizAnchorValue } from './QuizAnchorChooser';
import { anchorBody, anchorComplete, EMPTY_ANCHOR } from './QuizAnchorChooser.helpers';
import QuizErrorAlert from './QuizErrorAlert';
import QuizDraftEditor from './QuizDraftEditor';
import { newIntentId, type SessionQuiz } from './quiz-session-state';

/**
 * Feature 71 quiz authoring (US-71.1). There is no quiz list endpoint, so the
 * panel lists only quizzes created in this browser session; the list is in
 * memory and lost on reload (online-only, release 1).
 */
export default function QuizAuthoringPanel() {
  const [quizzes, setQuizzes] = useState<SessionQuiz[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [anchor, setAnchor] = useState<QuizAnchorValue>(EMPTY_ANCHOR);
  const [error, setError] = useState<LmsQuizApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const intent = useRef(newIntentId());

  // A changed request needs a new intent; a retry of the same one reuses it.
  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    intent.current = newIntentId();
    setter(v);
  };

  const ready = title.trim() !== '' && category.trim() !== '' && anchorComplete(anchor);

  const create = async () => {
    setSaving(true);
    setError(null);
    try {
      const quiz = await createLmsQuiz(intent.current, {
        title: title.trim(),
        assessment_category_version: category.trim(),
        ...anchorBody(anchor),
      });
      setQuizzes((prev) =>
        prev.some((q) => q.quiz.id === quiz.id)
          ? prev
          : [...prev, { quiz, policy: null, questions: [], lastVersionNo: null }],
      );
      setSelectedId(quiz.id);
      setTitle('');
      setCategory('');
      setAnchor(EMPTY_ANCHOR);
      intent.current = newIntentId();
    } catch (e) {
      const parsed = parseLmsQuizError(e);
      setError(
        parsed.code === 'QUIZ_ANCHOR_INVALID'
          ? { ...parsed, path: parsed.path ?? 'anchor', message: 'Choose exactly one anchor in your own school: a course offering, or a class with a subject.' }
          : parsed,
      );
    } finally {
      setSaving(false);
    }
  };

  const update = (next: SessionQuiz) =>
    setQuizzes((prev) => prev.map((q) => (q.quiz.id === next.quiz.id ? next : q)));
  const selected = quizzes.find((q) => q.quiz.id === selectedId) ?? null;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Alert severity="info" role="status">
        Quiz authoring is online-only. Your edits are kept in this page only and unsaved edits are
        lost if you reload or leave.
      </Alert>

      <Box component="section" aria-labelledby="quiz-create-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography id="quiz-create-heading" variant="h6" component="h2">
          New quiz
        </Typography>
        <QuizErrorAlert error={error} />
        <TextField
          required
          label="Title"
          value={title}
          onChange={(e) => edit(setTitle)(e.target.value)}
          inputProps={{ maxLength: 255 }}
          disabled={saving}
        />
        <TextField
          required
          label="Assessment category version"
          value={category}
          onChange={(e) => edit(setCategory)(e.target.value)}
          inputProps={{ maxLength: 120 }}
          helperText="Versioned category reference, required"
          disabled={saving}
        />
        <QuizAnchorChooser value={anchor} onChange={edit(setAnchor)} disabled={saving} />
        <Box>
          <Button variant="contained" onClick={() => { void create(); }} disabled={!ready || saving} sx={{ minHeight: 48 }}>
            {saving ? 'Creating…' : 'Create draft quiz'}
          </Button>
        </Box>
      </Box>

      <Box component="section" aria-labelledby="quiz-session-heading">
        <Typography id="quiz-session-heading" variant="h6" component="h2">
          Quizzes in this session
        </Typography>
        {quizzes.length === 0 ? (
          <Typography color="text.secondary">No quizzes yet.</Typography>
        ) : (
          <List aria-label="Quizzes created in this session">
            {quizzes.map((q) => (
              <ListItemButton
                key={q.quiz.id}
                selected={q.quiz.id === selectedId}
                onClick={() => setSelectedId(q.quiz.id)}
                sx={{ minHeight: 48 }}
              >
                <ListItemText primary={q.quiz.title} secondary={`${q.questions.length} question(s)`} />
                <Chip size="small" label={`Status: ${q.quiz.status}`} />
              </ListItemButton>
            ))}
          </List>
        )}
      </Box>

      {selected && <QuizDraftEditor key={selected.quiz.id} state={selected} onChange={update} />}
    </Box>
  );
}
