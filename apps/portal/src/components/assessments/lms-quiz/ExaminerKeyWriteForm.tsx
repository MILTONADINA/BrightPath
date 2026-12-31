import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { parseLmsQuizError, writeLmsQuizKey, type LmsQuizApiError } from '@/lib/api/lms/lms-quiz.fetch';
import QuizErrorAlert from './QuizErrorAlert';
import { newIntentId } from './quiz-session-state';

interface ExaminerKeyWriteFormProps {
  quizId: string;
  questionId: string;
}

function parseKey(text: string): { ok: true; value?: Record<string, unknown> } | { ok: false } {
  if (text.trim() === '') return { ok: true };
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? { ok: true, value: value as Record<string, unknown> }
      : { ok: false };
  } catch {
    return { ok: false };
  }
}

/**
 * Protected key / rubric write (FR-004). The key text is cleared on success
 * and the acknowledgement shows only the question version: the key is never
 * echoed back to the screen.
 */
export default function ExaminerKeyWriteForm({ quizId, questionId }: ExaminerKeyWriteFormProps) {
  const [keyText, setKeyText] = useState('');
  const [rubricRef, setRubricRef] = useState('');
  const [error, setError] = useState<LmsQuizApiError | null>(null);
  const [ack, setAck] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const sending = useRef(false);
  const intent = useRef(newIntentId());
  const parsed = parseKey(keyText);
  const ready = quizId !== '' && questionId !== '' && parsed.ok && (keyText.trim() !== '' || rubricRef.trim() !== '');

  const changed = (setter: (v: string) => void) => (v: string) => {
    intent.current = newIntentId();
    setAck(null);
    setter(v);
  };

  const write = async () => {
    if (!parsed.ok || !ready || sending.current) return;
    sending.current = true;
    setSaving(true);
    setError(null);
    try {
      const result = await writeLmsQuizKey(intent.current, quizId, questionId, {
        ...(parsed.value ? { key_payload: parsed.value } : {}),
        ...(rubricRef.trim() ? { rubric_ref: rubricRef.trim() } : {}),
      });
      setKeyText('');
      setRubricRef('');
      intent.current = newIntentId();
      setAck(`Key recorded for question version ${result.version_no}.`);
    } catch (e) {
      setError(parseLmsQuizError(e));
    } finally {
      sending.current = false;
      setSaving(false);
    }
  };

  return (
    <Box component="section" aria-labelledby="quiz-key-write-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="quiz-key-write-heading" variant="h6" component="h2">
        Write key or rubric
      </Typography>
      <QuizErrorAlert error={error} />
      {ack && (
        <Alert severity="success" role="status">
          {ack}
        </Alert>
      )}
      <TextField
        multiline
        minRows={3}
        label="Answer key (JSON object; leave empty for an essay)"
        value={keyText}
        onChange={(e) => changed(setKeyText)(e.target.value)}
        error={!parsed.ok}
        helperText={parsed.ok ? 'For example {"correct_option_ids":["o1"]}. Not shown again after saving.' : 'Not a valid JSON object.'}
        autoComplete="off"
        inputProps={{ spellCheck: false, maxLength: 32768 }}
        disabled={saving}
      />
      <TextField
        label="Rubric reference (required for essays)"
        value={rubricRef}
        onChange={(e) => changed(setRubricRef)(e.target.value)}
        autoComplete="off"
        inputProps={{ maxLength: 200 }}
        disabled={saving}
      />
      <Box>
        <Button variant="contained" onClick={() => { void write(); }} disabled={!ready || saving} sx={{ minHeight: 48 }}>
          {saving ? 'Saving…' : 'Save key'}
        </Button>
      </Box>
    </Box>
  );
}
