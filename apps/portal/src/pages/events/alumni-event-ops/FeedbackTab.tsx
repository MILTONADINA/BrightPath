/**
 * US-48.8 / FR-013: event feedback is submitted by the PARTICIPANT under the
 * exact current feedback grant, once, with a retained version and receipt.
 * Staff hold no capability that submits on a participant's behalf, and
 * attendance never authorizes a submission, so the operator tab shows the
 * consent rule only. The submit form is exported for the participant
 * surface, which is a later profile (spec Screen Requirements).
 *
 * TODO(OQ-48-SURVEY-DEFINITION): no endpoint publishes the approved survey
 * questions/choices; the form renders only questions it is given.
 */
import { useCallback, useState } from 'react';

import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';

import {
  submitAlumniEventFeedback,
  type AlumniEventOpsFeedbackAnswer,
  type AlumniEventOpsFeedbackReceipt,
} from '@/lib/api/alumni-event-ops';
import { OpsOutcome } from './OpsOutcome';
import { ConsentIndicator, OpsButton } from './ops-shared';
import { useAlumniEventOpsContext } from './ops-shared.helpers';
import { useOpsAction } from './useOpsAction';

export interface FeedbackQuestion {
  questionRef: string;
  label: string;
  choices: { choiceRef: string; label: string }[];
}

interface FeedbackSubmitFormProps {
  participantId: string;
  questions: FeedbackQuestion[];
}

export function FeedbackSubmitForm({ participantId, questions }: FeedbackSubmitFormProps) {
  const ctx = useAlumniEventOpsContext();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const action = useOpsAction<AlumniEventOpsFeedbackAnswer[], AlumniEventOpsFeedbackReceipt>(
    useCallback(
      (list, intentId) =>
        submitAlumniEventFeedback(
          ctx.eventId,
          { participantId, answers: list },
          { organizationId: ctx.organizationId, intentId },
        ),
      [ctx.eventId, ctx.organizationId, participantId],
    ),
    useCallback(() => ctx.markDisabled('feedback'), [ctx]),
  );

  if (ctx.disabledOps.has('feedback') && action.state.phase === 'idle') return null;
  if (questions.length === 0) {
    return <Typography role="status">No approved survey is available for this event.</Typography>;
  }

  const list: AlumniEventOpsFeedbackAnswer[] = questions
    .filter((q) => answers[q.questionRef])
    .map((q) => ({ question_ref: q.questionRef, choice_ref: answers[q.questionRef] }));
  const complete = list.length === questions.length && list.length <= 50;
  const done = action.state.phase === 'done';

  return (
    <Box component="form" noValidate onSubmit={(e) => e.preventDefault()} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {questions.map((q) => (
        <FormControl key={q.questionRef} required disabled={done}>
          <FormLabel id={`ev48-q-${q.questionRef}`}>{q.label}</FormLabel>
          <RadioGroup
            aria-labelledby={`ev48-q-${q.questionRef}`}
            value={answers[q.questionRef] ?? ''}
            onChange={(e) => setAnswers((prev) => ({ ...prev, [q.questionRef]: e.target.value }))}
          >
            {q.choices.map((c) => (
              <FormControlLabel key={c.choiceRef} value={c.choiceRef} control={<Radio />} label={c.label} sx={{ minHeight: 48 }} />
            ))}
          </RadioGroup>
        </FormControl>
      ))}
      <Box>
        <OpsButton
          variant="contained"
          onClick={() => void action.submit(list)}
          disabled={!complete || done || action.isPending || action.isIndeterminate}
        >
          Submit feedback
        </OpsButton>
      </Box>
      <OpsOutcome
        state={action.state}
        label="Feedback"
        onReconcile={() => void action.reconcile()}
        renderSuccess={(r) => (
          <span>
            Thank you. Receipt {r.receipt_id}, version {r.version}, submitted{' '}
            {new Date(r.submitted_at).toLocaleString()}. Feedback can be given once for this event.
          </span>
        )}
      />
    </Box>
  );
}

interface FeedbackTabProps {
  /** Only the participant surface supplies this; the staff operator view never does. */
  participant?: { participantId: string; questions: FeedbackQuestion[] };
}

export function FeedbackTab({ participant }: FeedbackTabProps) {
  return (
    <Box component="section" aria-labelledby="ev48-feedback-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ev48-feedback-heading" variant="h6" component="h3">
        Survey and feedback
      </Typography>
      <ConsentIndicator purpose="feedback" />
      {participant ? (
        <FeedbackSubmitForm participantId={participant.participantId} questions={participant.questions} />
      ) : (
        <Typography role="status">
          Feedback is given by participants themselves under their own feedback grant. Staff cannot submit feedback on
          a participant’s behalf, and a participant who declined or withdrew is excluded. Collected responses are not
          listed in this release.
        </Typography>
      )}
    </Box>
  );
}
