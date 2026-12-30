import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { parseLmsQuizError, updateLmsQuiz, type LmsQuizApiError } from '@/lib/api/lms/lms-quiz.fetch';
import QuizErrorAlert from './QuizErrorAlert';
import QuizPolicyPanel from './QuizPolicyPanel';
import QuizQuestionEditor from './QuizQuestionEditor';
import QuizPointsBar from './QuizPointsBar';
import QuizQuestionOrderList from './QuizQuestionOrderList';
import QuizPublishButton from './QuizPublishButton';
import { newIntentId, type SessionQuiz } from './quiz-session-state';

interface QuizDraftEditorProps {
  state: SessionQuiz;
  onChange: (next: SessionQuiz) => void;
}

/** One session quiz: draft edit, policy, typed questions, points, order, publish. */
export default function QuizDraftEditor({ state, onChange }: QuizDraftEditorProps) {
  const [title, setTitle] = useState(state.quiz.title);
  const [error, setError] = useState<LmsQuizApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const intent = useRef(newIntentId());
  const isDraft = state.quiz.status === 'DRAFT';

  const saveTitle = async () => {
    setSaving(true);
    setError(null);
    try {
      const quiz = await updateLmsQuiz(intent.current, state.quiz.id, {
        expected_row_version: state.quiz.row_version,
        title: title.trim(),
      });
      onChange({ ...state, quiz });
      intent.current = newIntentId();
    } catch (e) {
      setError(parseLmsQuizError(e));
    } finally {
      setSaving(false);
    }
  };

  const maxScore = typeof state.policy?.max_score === 'string' ? state.policy.max_score : null;

  return (
    <Paper variant="outlined" component="section" aria-labelledby="quiz-editor-heading" sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography id="quiz-editor-heading" variant="h6" component="h2">
        Editing: {state.quiz.title} (status: {state.quiz.status})
      </Typography>
      <QuizErrorAlert error={error} />
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <TextField
          required
          label="Title"
          value={title}
          onChange={(e) => {
            intent.current = newIntentId();
            setTitle(e.target.value);
          }}
          inputProps={{ maxLength: 255 }}
          disabled={!isDraft || saving}
          helperText={isDraft ? 'Required' : 'Only a draft can be edited.'}
          sx={{ minWidth: 280 }}
        />
        <Button
          variant="outlined"
          onClick={() => { void saveTitle(); }}
          disabled={!isDraft || saving || title.trim() === '' || title.trim() === state.quiz.title}
          sx={{ minHeight: 48 }}
        >
          Save title
        </Button>
      </Box>
      <Divider />
      <QuizPolicyPanel quizId={state.quiz.id} policy={state.policy} onBound={(policy) => onChange({ ...state, policy })} />
      <Divider />
      <QuizPointsBar points={state.questions.map((q) => q.points)} maxScore={maxScore} />
      <QuizQuestionEditor
        quizId={state.quiz.id}
        disabled={!isDraft}
        onAdded={(question) =>
          onChange({
            ...state,
            questions: state.questions.some((q) => q.id === question.id)
              ? state.questions
              : [...state.questions, question],
          })
        }
      />
      <Divider />
      <QuizQuestionOrderList
        quizId={state.quiz.id}
        status={state.quiz.status}
        questions={state.questions}
        onReordered={(questions, versionNo) =>
          onChange({ ...state, questions, lastVersionNo: versionNo ?? state.lastVersionNo })
        }
      />
      <Divider />
      <QuizPublishButton state={state} />
    </Paper>
  );
}
