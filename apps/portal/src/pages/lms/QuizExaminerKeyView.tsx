import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import GlobalStyles from '@mui/material/GlobalStyles';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LockIcon from '@mui/icons-material/Lock';
import {
  LMS_QUIZ_KEY_READ_PURPOSES,
  parseLmsQuizError,
  readLmsQuizKey,
  type LmsQuizKeyRead,
  type LmsQuizKeyReadPurpose,
} from '@/lib/api/lms/lms-quiz.fetch';
import QuizErrorAlert from '@/components/assessments/lms-quiz/QuizErrorAlert';
import ExaminerKeyWriteForm from '@/components/assessments/lms-quiz/ExaminerKeyWriteForm';

const PURPOSE_LABELS: Record<LmsQuizKeyReadPurpose, string> = {
  MARKING: 'Marking',
  MODERATION: 'Moderation',
  APPEAL_REVIEW: 'Appeal review',
};

/**
 * Examiner key view (feature 71, US-71.3). Confidential: a read requires a
 * stated purpose (audited server-side), the result is held only in this
 * component's memory (mutation gcTime 0, no query cache, no persistence) and
 * is cleared when the inputs change or the page unmounts, and every
 * confidential region is hidden from print.
 */
export default function QuizExaminerKeyView() {
  const [params] = useSearchParams();
  const [quizId, setQuizId] = useState(params.get('quiz') ?? '');
  const [questionId, setQuestionId] = useState(params.get('question') ?? '');
  const [purpose, setPurpose] = useState<LmsQuizKeyReadPurpose | ''>('');
  const [shown, setShown] = useState<LmsQuizKeyRead | null>(null);

  const read = useMutation({
    mutationFn: (p: LmsQuizKeyReadPurpose) => readLmsQuizKey(quizId.trim(), questionId.trim(), p),
    gcTime: 0,
    retry: false,
    onSuccess: (data) => setShown(data),
  });

  // Never keep a key on screen once the target or purpose changes.
  useEffect(() => {
    setShown(null);
  }, [quizId, questionId, purpose]);
  useEffect(() => () => setShown(null), []);

  const error = read.error ? parseLmsQuizError(read.error) : null;
  const canRead = quizId.trim() !== '' && questionId.trim() !== '' && purpose !== '' && !read.isPending;

  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <GlobalStyles
        styles={{
          '@media print': {
            '[data-confidential="true"]': { display: 'none !important' },
            '[data-print-notice="true"]': { display: 'block !important' },
          },
        }}
      />
      <Typography data-print-notice="true" sx={{ display: 'none' }}>
        Confidential assessment material is not printed.
      </Typography>

      <Box data-confidential="true" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box component="h1" sx={{ fontSize: '1.75rem', fontWeight: 700, m: 0 }}>
          Examiner key view
        </Box>
        <Alert severity="warning" role="status" icon={<LockIcon />}>
          <AlertTitle>Confidential</AlertTitle>
          Answer keys and rubrics are confidential assessment material. Every read and write is
          recorded with its purpose. This page is not cached and cannot be printed.
        </Alert>

        <Paper variant="outlined" component="section" aria-labelledby="quiz-key-read-heading" sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Typography id="quiz-key-read-heading" variant="h6" component="h2">
            Read key
          </Typography>
          <TextField required label="Quiz id" value={quizId} onChange={(e) => setQuizId(e.target.value)} autoComplete="off" />
          <TextField required label="Question id" value={questionId} onChange={(e) => setQuestionId(e.target.value)} autoComplete="off" />
          <TextField
            select
            required
            label="Purpose of this read"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value as LmsQuizKeyReadPurpose)}
            helperText="Required. Recorded in the audit log."
          >
            {LMS_QUIZ_KEY_READ_PURPOSES.map((p) => (
              <MenuItem key={p} value={p}>
                {PURPOSE_LABELS[p]}
              </MenuItem>
            ))}
          </TextField>
          <QuizErrorAlert error={error} />
          <Box>
            <Button
              variant="contained"
              disabled={!canRead}
              onClick={() => purpose !== '' && read.mutate(purpose)}
              sx={{ minHeight: 48 }}
            >
              {read.isPending ? 'Reading…' : 'Read key'}
            </Button>
          </Box>
          {shown && (
            <Box role="region" aria-label="Confidential key" sx={{ border: 2, borderColor: 'warning.main', borderRadius: 1, p: 2 }}>
              <Typography sx={{ fontWeight: 700 }}>
                CONFIDENTIAL — question version {shown.version_no}, purpose {shown.purpose}
              </Typography>
              {shown.rubric_ref && <Typography>Rubric reference: {shown.rubric_ref}</Typography>}
              <Box component="pre" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', m: 0 }}>
                {JSON.stringify(shown.key_payload, null, 2)}
              </Box>
              <Button onClick={() => setShown(null)} sx={{ minHeight: 48, mt: 1 }}>
                Hide key
              </Button>
            </Box>
          )}
        </Paper>

        <Divider />
        <Paper variant="outlined" sx={{ p: 3 }}>
          <ExaminerKeyWriteForm quizId={quizId.trim()} questionId={questionId.trim()} />
        </Paper>
      </Box>
    </Box>
  );
}
