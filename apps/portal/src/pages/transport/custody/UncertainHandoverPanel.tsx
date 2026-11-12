/**
 * US-38.5 (BP-TRANSPORT-ALIGHT-001, FR-002): uncertain handovers for one trip.
 *
 * Learners whose handover could not be confirmed are always listed; nothing in
 * the portal clears them. A row leaves the list only when the server's
 * manifest stops reporting it as uncertain after it confirmed an appended
 * resolution — a failed, unconfirmed or refused attempt keeps it visible.
 *
 * Deny by default (O-38-6): the Resolve action renders only for a holder of
 * transport.handover.resolve (an officer or duty head, never the recording
 * driver). The server is authoritative; its 403 shows a neutral refusal.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { classifyTransportFailure, TRANSPORT_COPY } from '@/lib/api/transport/custody-records';
import {
  fetchTransportTripManifest,
  holdsTransportCapability,
  isConfirmedResolution,
  resolveUncertainHandover,
  TRANSPORT_ACTION_CAPABILITIES,
  type TransportManifestLearner,
} from '@/lib/api/transport/custody-actions';
import { TransportManualProcedureNotice } from './TransportManualProcedureNotice';

const NEUTRAL_REFUSAL = 'You are not able to resolve this handover.';

function isNeutralRefusal(error: unknown, code: string | null): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return code === 'TRANSPORT.ACTOR.NOT_AUTHORIZED' || (status === 403 && code === null);
}

interface ResolveFormProps {
  tripId: string;
  learner: TransportManifestLearner;
  onConfirmed: () => Promise<void>;
}

function ResolveHandoverForm({ tripId, learner, onConfirmed }: ResolveFormProps) {
  const [reason, setReason] = useState('');
  const [verificationRef, setVerificationRef] = useState('');
  const [recipientRef, setRecipientRef] = useState('');
  // The resolution id is the replay key: kept across retries, renewed on edit.
  const [resolutionId, setResolutionId] = useState(() => crypto.randomUUID());
  const [unconfirmedReply, setUnconfirmedReply] = useState(false);
  const renew = () => setResolutionId(crypto.randomUUID());
  const eventId = learner.uncertainEventId;

  const resolve = useMutation({
    mutationFn: () => resolveUncertainHandover(tripId, eventId!, { resolutionId, reason, verificationRef, recipientRef }),
    onSuccess: async (result) => {
      if (!isConfirmedResolution(result, eventId!)) { setUnconfirmedReply(true); return; }
      setUnconfirmedReply(false);
      await onConfirmed();
    },
    onMutate: () => setUnconfirmedReply(false),
  });

  const error = resolve.error;
  const failure = error ? classifyTransportFailure(error) : null;
  const neutral = failure ? isNeutralRefusal(error, failure.code) : false;
  const canSubmit = !!eventId && reason.trim().length > 0 && reason.length <= 1000
    && verificationRef.trim().length > 0 && verificationRef.length <= 100 && recipientRef.length <= 100 && !resolve.isPending;

  return (
    <Stack spacing={1} sx={{ width: '100%', mt: 1 }} data-testid={`resolve-form-${learner.studentId}`}>
      {!eventId && (
        <Typography variant="body2" color="text.secondary">
          This handover cannot be resolved here yet. Follow the school's procedure.
        </Typography>
      )}
      <TextField
        label="Reason"
        value={reason}
        onChange={(e) => { setReason(e.target.value); renew(); }}
        inputProps={{ maxLength: 1000 }}
        multiline
        minRows={2}
      />
      <TextField
        label="Recipient verification reference"
        value={verificationRef}
        onChange={(e) => { setVerificationRef(e.target.value); renew(); }}
        inputProps={{ maxLength: 100 }}
      />
      <TextField
        label="Recipient reference (optional)"
        value={recipientRef}
        onChange={(e) => { setRecipientRef(e.target.value); renew(); }}
        inputProps={{ maxLength: 100 }}
      />
      {neutral && <Alert severity="info">{NEUTRAL_REFUSAL}</Alert>}
      {failure?.kind === 'refused' && !neutral && (
        <Alert severity="error">Not resolved ({failure.code}). The handover is still uncertain.</Alert>
      )}
      {((failure?.kind === 'unconfirmed' && !neutral) || unconfirmedReply) && (
        <TransportManualProcedureNotice detail={TRANSPORT_COPY.handoverUnconfirmed} />
      )}
      <Box>
        <Button variant="contained" onClick={() => resolve.mutate()} disabled={!canSubmit} sx={{ minHeight: 48 }}>
          {resolve.isPending ? 'Resolving…' : 'Record resolution'}
        </Button>
      </Box>
    </Stack>
  );
}

export interface UncertainHandoverPanelProps {
  tripId: string;
  /** Explicit capability grants; absent or empty means no action renders. */
  grantedCapabilities?: readonly string[];
}

export function UncertainHandoverPanel({ tripId, grantedCapabilities }: UncertainHandoverPanelProps) {
  const queryClient = useQueryClient();
  const queryKey = ['transport', 'manifest', tripId];
  const manifest = useQuery({ queryKey, queryFn: () => fetchTransportTripManifest(tripId), enabled: !!tripId });
  const [openFor, setOpenFor] = useState<string | null>(null);
  const mayResolve = holdsTransportCapability(grantedCapabilities, TRANSPORT_ACTION_CAPABILITIES.resolveHandover);

  const uncertain = (manifest.data?.learners ?? []).filter((l) => l.state === 'uncertain');
  const readFailure = manifest.error ? classifyTransportFailure(manifest.error) : null;
  const onConfirmed = async () => {
    setOpenFor(null);
    await queryClient.invalidateQueries({ queryKey });
  };

  return (
    <Box component="section" aria-labelledby="uncertain-handovers-heading" data-testid="uncertain-handover-panel">
      <Typography id="uncertain-handovers-heading" variant="h6" component="h2">
        Uncertain handovers
      </Typography>
      {manifest.isLoading && <CircularProgress aria-label="Loading trip manifest" />}
      {readFailure && <TransportManualProcedureNotice detail={TRANSPORT_COPY.handoverUnconfirmed} />}
      {manifest.data && (
        <Typography variant="body2" color="text.secondary">{manifest.data.progressText}</Typography>
      )}
      {manifest.isSuccess && uncertain.length === 0 && (
        <Typography variant="body2">No uncertain handover is open on this trip.</Typography>
      )}
      {uncertain.length > 0 && (
        <>
          <Alert severity="warning" sx={{ my: 1 }}>{TRANSPORT_COPY.handoverUnconfirmed}</Alert>
          <List aria-label="Uncertain handovers">
            {uncertain.map((learner) => (
              <ListItem
                key={learner.studentId}
                data-testid={`uncertain-${learner.studentId}`}
                sx={{ flexDirection: 'column', alignItems: 'stretch', borderBottom: 1, borderColor: 'divider' }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <HelpOutlineIcon color="warning" aria-hidden />
                  <ListItemText primary={`${learner.name} (${learner.admissionNumber})`} secondary="Handover uncertain" />
                  {mayResolve && (
                    <Button
                      onClick={() => setOpenFor(openFor === learner.studentId ? null : learner.studentId)}
                      sx={{ minHeight: 48 }}
                      aria-expanded={openFor === learner.studentId}
                    >
                      Resolve
                    </Button>
                  )}
                </Box>
                {mayResolve && openFor === learner.studentId && (
                  <ResolveHandoverForm tripId={tripId} learner={learner} onConfirmed={onConfirmed} />
                )}
              </ListItem>
            ))}
          </List>
        </>
      )}
    </Box>
  );
}

export default UncertainHandoverPanel;
