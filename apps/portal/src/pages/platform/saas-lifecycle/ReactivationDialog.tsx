import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Skeleton from '@mui/material/Skeleton';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  classifyLifecycleError,
  fetchReactivationEligibility,
  lifecycleErrorMessage,
  newIntentId,
  reactivationBlockerText,
  requestReactivation,
  type ReactivationBlocker,
  type ReactivationResult,
  type RenewalDueRow,
} from '@/lib/api/saas-lifecycle';
import { ReactivationTermsForm } from './ReactivationTermsForm';
import {
  EMPTY_REACTIVATION_FORM,
  buildReactivationRequest,
  type ReactivationFormErrors,
} from './reactivation-form.helper';

interface ReactivationDialogProps {
  row: RenewalDueRow;
  admittedOperations: string[];
  onClose: () => void;
  onDenied: () => void;
  onReactivated: (result: ReactivationResult) => void;
}

export function BlockerList({ blockers }: { blockers: readonly ReactivationBlocker[] }) {
  return (
    <Alert severity="warning" role="alert" data-testid="saas-reactivation-blockers">
      <AlertTitle>Reactivation is blocked. Contact BrightPath support.</AlertTitle>
      <ul style={{ margin: 0, paddingInlineStart: '1.25rem' }} aria-label="Reactivation blockers">
        {blockers.map((b) => (
          <li key={b}>{reactivationBlockerText(b)}</li>
        ))}
      </ul>
    </Alert>
  );
}

/**
 * Reactivate (US-93.7): eligibility is read first (no state change); with any
 * blocker the itemized list is shown and there is nothing to submit. With
 * none, the operator enters the newly approved terms; one intent_id is kept
 * for retries of the same request.
 */
export function ReactivationDialog({ row, admittedOperations, onClose, onDenied, onReactivated }: ReactivationDialogProps) {
  const [values, setValues] = useState(EMPTY_REACTIVATION_FORM);
  const [errors, setErrors] = useState<ReactivationFormErrors>({});
  const [blockers, setBlockers] = useState<ReactivationBlocker[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const intent = useRef<{ key: string; id: string } | null>(null);
  const timeZone = row.timezone ?? 'UTC';

  const eligibility = useQuery({
    queryKey: ['saas-lifecycle', 'reactivation-eligibility', row.subscription_id],
    queryFn: () => fetchReactivationEligibility(row.subscription_id),
    retry: false,
    gcTime: 0,
  });

  const mutation = useMutation({
    mutationFn: ({ id, request }: { id: string; request: Parameters<typeof requestReactivation>[2] }) =>
      requestReactivation(row.subscription_id, id, request, admittedOperations),
    onSuccess: onReactivated,
    onError: (error) => {
      const failure = classifyLifecycleError(error);
      if (failure.kind === 'denied') return onDenied();
      if (failure.kind === 'reactivation_blocked') setBlockers(failure.blockers);
      if (failure.kind === 'intent_reused') intent.current = null;
      setMessage(lifecycleErrorMessage(failure));
    },
  });

  const submit = () => {
    const version = eligibility.data?.version ?? row.version;
    const result = buildReactivationRequest(values, version, timeZone);
    setErrors(result.errors);
    if (!result.request) return;
    const key = JSON.stringify(result.request);
    if (!intent.current || intent.current.key !== key) intent.current = { key, id: newIntentId() };
    setMessage(null);
    mutation.mutate({ id: intent.current.id, request: result.request });
  };

  const eligibilityError = eligibility.isError ? classifyLifecycleError(eligibility.error) : null;
  const shownBlockers = blockers.length ? blockers : (eligibility.data?.blockers ?? []);
  const eligible = eligibility.data?.eligible === true && shownBlockers.length === 0;

  return (
    <Dialog open onClose={() => !mutation.isPending && onClose()} aria-labelledby="saas-reactivation-title" fullWidth maxWidth="sm">
      <DialogTitle id="saas-reactivation-title">Reactivate {row.tenant_name ?? row.tenant_id}</DialogTitle>
      <DialogContent>
        {eligibility.isPending && <Skeleton variant="rounded" height={120} aria-label="Checking eligibility" />}
        {eligibilityError &&
          (eligibilityError.kind === 'denied' ? (
            <Alert severity="info">This feature is not available.</Alert>
          ) : (
            <Alert severity="error" role="alert">
              {lifecycleErrorMessage(eligibilityError)}
            </Alert>
          ))}
        {shownBlockers.length > 0 && <BlockerList blockers={shownBlockers} />}
        {eligible && <ReactivationTermsForm values={values} errors={errors} timeZone={timeZone} onChange={setValues} />}
        {message && shownBlockers.length === 0 && (
          <Alert severity="error" role="alert" sx={{ mt: 2 }}>
            {message}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: 'wrap' }}>
        <Button onClick={onClose} disabled={mutation.isPending} sx={{ minHeight: 48 }}>
          Close
        </Button>
        {eligible && (
          <Button variant="contained" onClick={submit} disabled={mutation.isPending} sx={{ minHeight: 48 }}>
            {mutation.isPending ? 'Reactivating…' : 'Reactivate under new terms'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
