/**
 * BP-LEARNER-ONBOARD-001 answer region: the server's outcome for the last
 * check or save, announced politely; a refusal is an alert titled by its
 * class; a lost answer says the outcome is unknown and offers a safe retry
 * under the same intent.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { LEARNER_ONBOARD_COPY as C } from './learner-onboard.strings';
import type { LearnerOnboardState } from './useLearnerOnboard';

interface LearnerOnboardOutcomeProps {
  state: LearnerOnboardState;
  learnerNumber: string;
  onRetry: () => void;
}

const SAVED_MESSAGE = { CREATED: C.created, RECONCILED: C.reconciled, REPLAYED: C.replayed } as const;

export function LearnerOnboardOutcome({ state, learnerNumber, onRetry }: LearnerOnboardOutcomeProps) {
  if (state.kind === 'validated') {
    const isNew = state.result.learner_action !== 'RECONCILE';
    return (
      <Alert severity="info" role="status" data-testid="learner-onboard-outcome">
        <Typography component="p">{C.valid}</Typography>
        <Typography component="p">{isNew ? C.validNew : C.validExisting}</Typography>
      </Alert>
    );
  }
  if (state.kind === 'committed') {
    const outcome = state.result.outcome;
    const message = outcome === 'VALID' ? C.valid : SAVED_MESSAGE[outcome];
    return (
      <Alert severity="success" role="status" data-testid="learner-onboard-outcome">
        <Typography component="p">{message}</Typography>
        <Typography component="p">
          {C.learnerNumber}: {learnerNumber}
        </Typography>
        {state.result.membership ? (
          <Typography component="p">
            {C.membershipStatus} {state.result.membership.status}
          </Typography>
        ) : null}
      </Alert>
    );
  }
  if (state.kind === 'refused') {
    return (
      <Alert severity="error" role="alert">
        <AlertTitle>{state.refusal.title}</AlertTitle>
        {state.refusal.body}
      </Alert>
    );
  }
  if (state.kind === 'indeterminate') {
    return (
      <Alert severity="warning" role="alert" action={<Button onClick={onRetry}>{C.retry}</Button>}>
        {C.indeterminate}
      </Alert>
    );
  }
  return null;
}
