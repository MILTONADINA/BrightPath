import { useEffect, useRef, useState } from 'react';
import { useSingleFlightMutation } from '@/hooks/useSingleFlightMutation';
import { currentSignInGeneration } from '@/lib/api/auth/web-session';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LmsQuizReadinessChecks from './LmsQuizReadinessChecks';
import { useStepUp } from '@/components/web-session/useStepUp';
import { newLmsIntentId, publishLmsQuiz, LmsQuizApiError } from './lmsQuizApi';
import { formatSchoolWallTime } from './useLmsQuizList';
import {
  allChecksPass,
  LMS_QUIZ_COPY,
  readinessFromRefusal,
  type LmsQuizPublication,
  type LmsQuizPublishContext,
  type LmsQuizReadiness,
  type LmsQuizSummary,
} from './lmsQuizTypes';

/**
 * Feature 70 US-70.1 Publish dialog. Publish is enabled only when every readiness check has
 * passed, the cohort size is known, the publish context exists and the school zone is set;
 * a confirmation then names the cohort size and the window in school-local time. Nothing here
 * probes readiness by publishing: POST publish is effectful.
 */

const LOCAL_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const TARGET = { minHeight: 48, minWidth: 48 };

export interface LmsQuizPublishDialogProps {
  open: boolean;
  quiz: LmsQuizSummary;
  organizationId: string;
  timezone: string | null;
  /** Null while no route supplies the draft base version and calendar version (open question). */
  context: LmsQuizPublishContext | null;
  readiness: LmsQuizReadiness;
  onClose: () => void;
  onPublished: (publication: LmsQuizPublication) => void;
}

export default function LmsQuizPublishDialog(props: LmsQuizPublishDialogProps) {
  const { open, quiz, organizationId, timezone, context, onClose, onPublished } = props;
  const [opens, setOpens] = useState('');
  const [closes, setCloses] = useState('');
  const [step, setStep] = useState<'form' | 'confirm'>('form');
  const [readiness, setReadiness] = useState<LmsQuizReadiness>(props.readiness);
  const [summary, setSummary] = useState<string | null>(null);
  const intentRef = useRef<string>(newLmsIntentId());
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => setReadiness(props.readiness), [props.readiness]);
  // A changed request is a new intent; the same intent with another digest is a conflict.
  useEffect(() => {
    intentRef.current = newLmsIntentId();
  }, [opens, closes, quiz.quiz_id, organizationId, timezone, context?.baseVersion, context?.calendarVersionId]);
  useEffect(() => {
    if (summary) summaryRef.current?.focus();
  }, [summary]);

  const { requestStepUp } = useStepUp();

  const mutation = useMutation<LmsQuizPublication, LmsQuizApiError>({
    retry: false,
    mutationFn: async () => {
      const generation = currentSignInGeneration();
      const request = {
        quizId: quiz.quiz_id,
        organizationId,
        intentId: intentRef.current,
        baseVersion: (context as LmsQuizPublishContext).baseVersion,
        windowOpensLocal: opens,
        windowClosesLocal: closes,
        timezone: timezone as string,
        calendarVersionId: (context as LmsQuizPublishContext).calendarVersionId,
      };
      try {
        return await publishLmsQuiz(request);
      } catch (error) {
        if (!(error instanceof LmsQuizApiError) ||
          (error.code !== 'SECURITY.STEP_UP.REQUIRED' && error.code !== 'MFA_REQUIRED') ||
          generation !== currentSignInGeneration() || !(await requestStepUp('SCHOOL_DUTY')) ||
          generation !== currentSignInGeneration()) throw error;
        // FR-003: one retry outside the catch boundary, with the original intent.
        return publishLmsQuiz(request);
      }
    },
    onSuccess: (publication) => onPublished(publication),
    onError: (error) => {
      setStep('form');
      if (error.kind === 'not_publishable') {
        setReadiness(readinessFromRefusal(error.reasons));
        setSummary(LMS_QUIZ_COPY.refusedSummary);
      } else if (error.kind === 'stale') setSummary(LMS_QUIZ_COPY.stale);
      else if (error.kind === 'indeterminate') setSummary(LMS_QUIZ_COPY.indeterminate);
      else setSummary(LMS_QUIZ_COPY.genericError);
    },
  });

  const send = useSingleFlightMutation(mutation.mutate);
  const inputsValid = LOCAL_DATETIME.test(opens) && LOCAL_DATETIME.test(closes);
  const canPublish =
    context !== null &&
    timezone !== null &&
    readiness.cohortSize !== null &&
    allChecksPass(readiness) &&
    inputsValid &&
    !mutation.isPending;

  const notices: string[] = [];
  if (!allChecksPass(readiness) && !summary) notices.push(LMS_QUIZ_COPY.readinessUnknown);
  if (context === null) notices.push(LMS_QUIZ_COPY.contextUnknown);
  if (timezone === null) notices.push(LMS_QUIZ_COPY.timezoneMissing);

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : onClose} aria-labelledby="lms-quiz-publish-title" fullWidth maxWidth="sm">
      <DialogTitle id="lms-quiz-publish-title">
        {LMS_QUIZ_COPY.dialogTitle} (version {quiz.version_no + 1})
      </DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {summary && (
          <Alert severity="error" role="alert" ref={summaryRef} tabIndex={-1} data-testid="lms-quiz-error-summary">
            {summary}
          </Alert>
        )}
        {step === 'form' ? (
          <>
            {notices.map((n) => (
              <Alert severity="info" key={n}>{n}</Alert>
            ))}
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <TextField
                type="datetime-local"
                label={LMS_QUIZ_COPY.opensLabel}
                value={opens}
                onChange={(e) => setOpens(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ flex: '1 1 200px' }}
              />
              <TextField
                type="datetime-local"
                label={LMS_QUIZ_COPY.closesLabel}
                value={closes}
                onChange={(e) => setCloses(e.target.value)}
                slotProps={{ inputLabel: { shrink: true } }}
                sx={{ flex: '1 1 200px' }}
              />
            </Box>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              School time zone: <bdi>{timezone ?? 'not set'}</bdi>
            </Typography>
            <LmsQuizReadinessChecks readiness={readiness} />
          </>
        ) : (
          <Typography data-testid="lms-quiz-confirm-body">
            {LMS_QUIZ_COPY.confirmBody(
              readiness.cohortSize ?? 0,
              formatSchoolWallTime(opens),
              formatSchoolWallTime(closes),
              timezone ?? '',
            )}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        {step === 'form' ? (
          <>
            <Button onClick={onClose} sx={TARGET}>{LMS_QUIZ_COPY.cancel}</Button>
            <Button variant="contained" disabled={!canPublish} onClick={() => setStep('confirm')} sx={TARGET}>
              {LMS_QUIZ_COPY.publish}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => setStep('form')} disabled={mutation.isPending} sx={TARGET}>
              {LMS_QUIZ_COPY.back}
            </Button>
            <Button
              variant="contained"
              disabled={!canPublish}
              onClick={() => {
                setSummary(null);
                send();
              }}
              sx={TARGET}
              autoFocus
            >
              {LMS_QUIZ_COPY.confirm}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
