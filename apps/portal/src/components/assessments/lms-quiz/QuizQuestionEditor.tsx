import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  addLmsQuizQuestion,
  LMS_QUIZ_QUESTION_TYPES,
  parseLmsQuizError,
  type LmsQuizApiError,
  type LmsQuizQuestion,
  type LmsQuizQuestionType,
} from '@/lib/api/lms/lms-quiz.fetch';
import QuizErrorAlert from './QuizErrorAlert';
import QuestionTypeFields from './QuestionTypeFields';
import { buildPayload, emptyPayload, payloadProblems, QUESTION_TYPE_LABELS, type QuestionDraftPayload } from './question-payload';
import { isQuizDecimal } from './quiz-decimal';
import { newIntentId } from './quiz-session-state';

interface QuizQuestionEditorProps {
  quizId: string;
  disabled?: boolean;
  onAdded: (question: LmsQuizQuestion) => void;
}

/**
 * Adds one typed question (US-71.2). The type selector swaps in the editor for
 * that type only; the accessible text alternative is required before a
 * question can be saved (and before publication). A QUESTION_SCHEMA_INVALID
 * answer names the failing path in an announced, focused alert.
 */
export default function QuizQuestionEditor({ quizId, disabled, onAdded }: QuizQuestionEditorProps) {
  const [type, setType] = useState<LmsQuizQuestionType>('MULTIPLE_CHOICE');
  const [prompt, setPrompt] = useState('');
  const [points, setPoints] = useState('');
  const [textAlternative, setTextAlternative] = useState('');
  const [explanation, setExplanation] = useState('');
  const [draft, setDraft] = useState<QuestionDraftPayload>(emptyPayload);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<LmsQuizApiError | null>(null);
  const [saving, setSaving] = useState(false);
  const intent = useRef(newIntentId());

  const changed = <T,>(setter: (v: T) => void) => (v: T) => {
    intent.current = newIntentId();
    setter(v);
  };

  const problems = [
    ...(prompt.trim() === '' ? ['prompt is empty'] : []),
    ...(!isQuizDecimal(points) ? ['points must be an exact decimal (e.g. 2.5)'] : []),
    ...(textAlternative.trim() === '' ? ['accessibility.text_alternative is empty'] : []),
    ...payloadProblems(type, draft),
  ];

  const reset = () => {
    setPrompt('');
    setPoints('');
    setTextAlternative('');
    setExplanation('');
    setDraft(emptyPayload());
    setTouched(false);
    intent.current = newIntentId();
  };

  const save = async () => {
    setTouched(true);
    if (problems.length > 0) return;
    setSaving(true);
    setError(null);
    try {
      const question = await addLmsQuizQuestion(intent.current, quizId, {
        question_type: type,
        prompt: prompt.trim(),
        points: points.trim(),
        payload: buildPayload(type, draft),
        accessibility: { text_alternative: textAlternative.trim() },
        ...(explanation.trim() ? { explanation: explanation.trim() } : {}),
      });
      onAdded(question);
      reset();
    } catch (e) {
      const parsed = parseLmsQuizError(e);
      setError(
        parsed.code === 'QUESTION_POINTS_MISMATCH'
          ? { ...parsed, message: 'Question points exceed the bound maximum score or its precision.' }
          : parsed,
      );
    } finally {
      setSaving(false);
    }
  };

  const off = disabled || saving;

  return (
    <Box component="section" aria-labelledby={`quiz-question-heading-${quizId}`} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id={`quiz-question-heading-${quizId}`} variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
        Add a question
      </Typography>
      {disabled && <Typography color="text.secondary">Questions can only be added to a draft.</Typography>}
      <QuizErrorAlert error={error} />
      <TextField
        select
        required
        label="Question type"
        value={type}
        disabled={off}
        onChange={(e) => changed(setType)(e.target.value as LmsQuizQuestionType)}
        sx={{ maxWidth: 320 }}
      >
        {LMS_QUIZ_QUESTION_TYPES.map((t) => (
          <MenuItem key={t} value={t}>
            {QUESTION_TYPE_LABELS[t]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        required
        multiline
        minRows={2}
        label="Prompt"
        value={prompt}
        disabled={off}
        onChange={(e) => changed(setPrompt)(e.target.value)}
        helperText="Required. Stored as plain text."
        inputProps={{ maxLength: 10000 }}
      />
      <TextField
        required
        label="Points (exact decimal)"
        value={points}
        disabled={off}
        onChange={(e) => changed(setPoints)(e.target.value)}
        helperText="Required, e.g. 2 or 2.5 (at most 4 decimal places)"
        inputProps={{ inputMode: 'decimal' }}
        sx={{ maxWidth: 320 }}
      />
      <QuestionTypeFields type={type} draft={draft} disabled={off} onChange={changed(setDraft)} />
      <TextField
        required
        multiline
        label="Accessible text alternative"
        value={textAlternative}
        disabled={off}
        onChange={(e) => changed(setTextAlternative)(e.target.value)}
        helperText="Required before publish: a text description of the question for screen-reader users."
        inputProps={{ maxLength: 10000 }}
      />
      <TextField
        multiline
        label="Explanation (optional, disclosed by policy only)"
        value={explanation}
        disabled={off}
        onChange={(e) => changed(setExplanation)(e.target.value)}
        inputProps={{ maxLength: 10000 }}
      />
      {touched && problems.length > 0 && (
        <Box role="alert" sx={{ color: 'error.main' }}>
          <Typography component="p" sx={{ fontWeight: 600 }}>
            Fix before saving:
          </Typography>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Box>
      )}
      <Box>
        <Button variant="contained" onClick={() => { void save(); }} disabled={off} sx={{ minHeight: 48 }}>
          {saving ? 'Saving…' : 'Add question'}
        </Button>
      </Box>
    </Box>
  );
}
