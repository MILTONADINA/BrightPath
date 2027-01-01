import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { useMutation } from '@tanstack/react-query';
import { confirmSecondFactor, isSecondFactorRequired } from '@/lib/web-session/step-up-broker';
import {
  classifyLifecycleError,
  formatExactAmount,
  lifecycleErrorMessage,
  requestCancellation,
  type CancellationRecord,
  type CancellationRequest,
  type LifecycleError,
  type SubscriptionStanding,
} from '@/lib/api/saas-lifecycle';
import { CancelEffectiveTimeStep } from './CancelEffectiveTimeStep';
import { validateCancelForm, type CancelFormValues } from './cancel-form.helper';
import { useCancellationIntent } from './cancel-intent.helper';
import { ZonedTime } from './ZonedTime';

interface CancelSubscriptionFlowProps {
  standing: SubscriptionStanding;
  isOnline: boolean;
  /** Server denied the operation: the parent removes the control entirely. */
  onDenied: () => void;
  /** Stale version: the parent shows the reload state. */
  onConflict: () => void;
  onCompleted: (record: CancellationRecord) => void;
}

type Step = 'choose' | 'review';

/**
 * Cancel action (US-93.6): two steps (effective time -> consequences review),
 * confirm dialog with focus returned to the trigger, and one client intent_id
 * reused on retry. Online-only: nothing is queued while offline.
 */
export function CancelSubscriptionFlow({ standing, isOnline, onDenied, onConflict, onCompleted }: CancelSubscriptionFlowProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('choose');
  const [values, setValues] = useState<CancelFormValues>({ wallTime: '', reason: '' });
  const [errors, setErrors] = useState<{ wallTime?: string; reason?: string }>({});
  const [failure, setFailure] = useState<LifecycleError | null>(null);
  const [pending, setPending] = useState<CancellationRequest | null>(null);
  const { intentFor, forget } = useCancellationIntent(standing.id);
  const termEndsAt = standing.current_term?.ends_at ?? null;

  const mutation = useMutation({
    mutationFn: async (request: CancellationRequest) => {
      const send = () => requestCancellation(intentFor(request), request, standing.admitted_operations);
      try {
        return await send();
      } catch (error) {
        if (!isSecondFactorRequired(error) || !(await confirmSecondFactor())) throw error;
        // One retry with the same intent: the refusal wrote nothing.
        return send();
      }
    },
    onSuccess: (record) => {
      setOpen(false);
      onCompleted(record);
    },
    onError: (error, request) => {
      const classified = classifyLifecycleError(error);
      if (classified.kind === 'denied') {
        setOpen(false);
        onDenied();
        return;
      }
      if (classified.kind === 'conflict') {
        setOpen(false);
        onConflict();
        return;
      }
      if (classified.kind === 'intent_reused') forget(request);
      setFailure(classified);
    },
  });

  const close = () => {
    if (mutation.isPending) return;
    setOpen(false);
  };

  const goToReview = () => {
    const result = validateCancelForm(values, standing.timezone, termEndsAt);
    setErrors(result.errors);
    if (!result.request) return;
    setPending({ ...result.request, base_version: standing.version });
    setFailure(null);
    setStep('review');
  };

  const confirm = () => {
    if (!pending || !isOnline) return;
    setFailure(null);
    mutation.mutate(pending);
  };

  const term = standing.current_term;
  const amount = term ? formatExactAmount(term.amount, term.currency) : null;

  return (
    <>
      <Button
        ref={triggerRef}
        variant="outlined"
        color="error"
        onClick={() => {
          setStep('choose');
          setFailure(null);
          setOpen(true);
        }}
        sx={{ minHeight: 48, alignSelf: 'flex-start' }}
      >
        Cancel subscription
      </Button>
      <Dialog
        open={open}
        onClose={close}
        aria-labelledby="saas-cancel-title"
        aria-describedby="saas-cancel-description"
        fullWidth
        maxWidth="sm"
        // While the dialog is mounted, its modal traps the page and marks it
        // aria-hidden; a conflict must hand control to the reload state at
        // once, so it never stays mounted through an exit fade.
        slotProps={{
          transition: {
            timeout: { enter: 195, exit: 0 },
            onExited: () => {
              const summary = document.getElementById('saas-cancellation-summary');
              (triggerRef.current ?? summary)?.focus();
            },
          },
        }}
      >
        <DialogTitle id="saas-cancel-title">
          {step === 'choose' ? 'Cancel subscription: step 1 of 2' : 'Review consequences: step 2 of 2'}
        </DialogTitle>
        <DialogContent id="saas-cancel-description">
          {step === 'choose' ? (
            <CancelEffectiveTimeStep
              values={values}
              onChange={setValues}
              timeZone={standing.timezone}
              termEndsAt={termEndsAt}
              errors={errors}
            />
          ) : (
            pending && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1 }} data-testid="saas-cancel-consequences">
                <Typography component="p" sx={{ fontWeight: 600 }}>
                  Cancellation takes effect on <ZonedTime iso={pending.effective_at} timeZone={standing.timezone} />. No
                  refund is implied.
                </Typography>
                <Typography component="p" variant="body2">
                  Service continues until then. Your school, its users and its data are kept; nothing is archived or
                  deleted.
                </Typography>
                <Typography component="p" variant="body2">
                  Amounts already paid, and payments still being confirmed, stay as recorded and remain reconcilable.
                  {amount && ` The current term amount is ${amount}.`}
                </Typography>
                {!isOnline && (
                  <Alert severity="warning" role="status">
                    You are offline. Reconnect to confirm; nothing is saved to send later.
                  </Alert>
                )}
              </Box>
            )
          )}
          {failure && (
            <Alert severity="error" role="alert" sx={{ mt: 2 }} data-testid="saas-cancel-error">
              {lifecycleErrorMessage(failure)}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: 3, pb: 2 }}>
          {step === 'choose' ? (
            <>
              <Button onClick={close} sx={{ minHeight: 48 }}>
                Keep subscription
              </Button>
              <Button variant="contained" onClick={goToReview} sx={{ minHeight: 48 }}>
                Review consequences
              </Button>
            </>
          ) : (
            <>
              <Button onClick={() => setStep('choose')} disabled={mutation.isPending} sx={{ minHeight: 48 }}>
                Back
              </Button>
              <Button
                variant="contained"
                color="error"
                onClick={confirm}
                disabled={!isOnline || mutation.isPending}
                sx={{ minHeight: 48 }}
              >
                {failure?.kind === 'not_confirmed' ? 'Try again' : mutation.isPending ? 'Cancelling…' : 'Confirm cancellation'}
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
