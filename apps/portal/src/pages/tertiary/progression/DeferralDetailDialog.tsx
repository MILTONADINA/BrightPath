/**
 * Detail dialog for one deferral record. Two separate explicit actions:
 * recorded consequences (deferral decision audience) and the protected
 * reason (separate grant). The reason is requested only after the viewer
 * confirms, is held in component state only (no query cache), and is cleared
 * on close. Nothing loads when the dialog merely mounts. A holder of the
 * deferral decision capability may start a reinstatement request from here.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import {
  classifyFailure,
  fetchDeferralConsequences,
  fetchDeferralReason,
  type DeferralConsequences,
  type DeferralItem,
  type DeferralReason,
} from './progression-api';
import { DeniedState, RetryError } from './ProgressionStates';
import { canReinstate } from './ReinstatementDialog.helpers';

export interface DetailRequest {
  kind: 'consequences' | 'reason';
  deferral: DeferralItem;
}

type Load<T> =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'done'; value: T }
  | { phase: 'denied' }
  | { phase: 'error' };

function KeyValues({ title, values }: { title: string; values: Record<string, unknown> }) {
  const entries = Object.entries(values);
  return (
    <Box sx={{ mb: 2 }}>
      <Typography variant="subtitle2" component="h3">
        {title}
      </Typography>
      {entries.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          None recorded.
        </Typography>
      ) : (
        <Box component="dl" sx={{ m: 0 }}>
          {entries.map(([key, value]) => (
            <Box key={key} sx={{ display: 'flex', gap: 1 }}>
              <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>
                {key.replace(/_/g, ' ')}:
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {typeof value === 'string' ? value : JSON.stringify(value)}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}

export function DeferralDetailDialog({
  organizationId,
  request,
  onClose,
  onReinstate,
}: {
  organizationId: string;
  request: DetailRequest | null;
  onClose: () => void;
  /** Present only for a holder of tertiary.deferral.decide. */
  onReinstate?: (deferral: DeferralItem) => void;
}) {
  const [consequences, setConsequences] = useState<Load<DeferralConsequences>>({ phase: 'idle' });
  const [reason, setReason] = useState<Load<DeferralReason>>({ phase: 'idle' });

  // Clear everything whenever the target changes or the dialog closes.
  useEffect(() => {
    setConsequences({ phase: 'idle' });
    setReason({ phase: 'idle' });
  }, [request]);

  const deferralId = request?.deferral.id;

  async function loadConsequences() {
    if (!deferralId) return;
    setConsequences({ phase: 'loading' });
    try {
      const value = await fetchDeferralConsequences(organizationId, deferralId);
      setConsequences({ phase: 'done', value });
    } catch (error) {
      setConsequences({ phase: classifyFailure(error) });
    }
  }

  async function loadReason() {
    if (!deferralId) return;
    setReason({ phase: 'loading' });
    try {
      const value = await fetchDeferralReason(organizationId, deferralId);
      setReason({ phase: 'done', value });
    } catch (error) {
      setReason({ phase: classifyFailure(error) });
    }
  }

  useEffect(() => {
    if (request?.kind === 'consequences') void loadConsequences();
    // Explicit action: the consequences button opened this dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const title =
    request?.kind === 'reason' ? 'Protected deferral reason' : 'Recorded consequences';

  return (
    <Dialog open={request !== null} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        {request && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Learner {request.deferral.learner_ref}, version {request.deferral.version_no}
          </Typography>
        )}
        {request?.kind === 'consequences' && (
          <Box aria-live="polite">
            {consequences.phase === 'loading' && <CircularProgress size={24} aria-label="Loading" />}
            {consequences.phase === 'denied' && (
              <DeniedState message="You may not view consequences for this record." />
            )}
            {consequences.phase === 'error' && (
              <RetryError message="Consequences could not be loaded." onRetry={() => { void loadConsequences(); }} />
            )}
            {consequences.phase === 'done' && (
              <>
                <KeyValues
                  title="Consequences from the approved policy"
                  values={consequences.value.consequences}
                />
                {consequences.value.revalidation && (
                  <KeyValues
                    title="Reinstatement revalidation"
                    values={consequences.value.revalidation}
                  />
                )}
              </>
            )}
          </Box>
        )}
        {request?.kind === 'reason' && (
          <Box aria-live="polite">
            {reason.phase === 'idle' && (
              <Alert severity="warning">
                This reason is protected. Viewing it is recorded in the audit log. Continue only
                if you need it for this decision.
              </Alert>
            )}
            {reason.phase === 'loading' && <CircularProgress size={24} aria-label="Loading" />}
            {reason.phase === 'denied' && (
              <DeniedState message="You do not hold the protected-reason permission." />
            )}
            {reason.phase === 'error' && (
              <RetryError message="The reason could not be loaded." onRetry={() => { void loadReason(); }} />
            )}
            {reason.phase === 'done' && (
              <>
                <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>
                  {reason.value.reason_text}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Evidence reference: {reason.value.evidence_ref ?? 'None'}
                </Typography>
              </>
            )}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        {request?.kind === 'reason' && reason.phase === 'idle' && (
          <Button variant="contained" onClick={() => void loadReason()}>
            Show reason
          </Button>
        )}
        {onReinstate && request && canReinstate(request.deferral) && (
          <Button variant="outlined" onClick={() => onReinstate(request.deferral)}>
            Request reinstatement
          </Button>
        )}
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
