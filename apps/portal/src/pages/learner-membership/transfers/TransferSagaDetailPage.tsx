/**
 * One external transfer (FR-011, FR-018, FR-019; US-22.6, US-22.7). The stage tracker shows
 * request, source decision, destination decision, effective handover, source closure and
 * destination enrolment, each in words. No completion banner appears until the server
 * reports completion AND the history holds both the effective handover and the destination
 * enrolment (isTransferComplete). Pending and failed stages say that no destination access
 * exists. Only the forms the current state admits are offered; the server enforces.
 */
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { TRANSFER_UUID_PATTERN, getTransfer, type TransferSagaDetail } from '@/lib/api/learner-membership/transfers';
import {
  TRANSFER_DIRECTION_LABELS, availableTransferActions, buildTransferStages, formatTransferInstant, isTransferComplete,
  transferStateLabel,
} from './transfer-stage-model';
import { TRANSFER_ROUTE_PATHS, transferHandoverPath } from './transfer-routes';
import { TransferCompensationForm, TransferDecisionForm, TransferHandoverStepForm } from './TransferActionForms';
import { TransferInAdmissionPanel, TransferInCaseSummary } from './TransferInAdmissionPanel';
import { TransferStageTracker } from './TransferStageTracker';
import { TransferFailureView, TransferLoading, TransferOfflineBanner } from './TransferStateViews';
import { WRAP_ANYWHERE_SX } from './TransferStateViews.helpers';
import { useTransferLoad } from './useTransferRequest';

const NOT_FOUND = { response: { status: 404, data: { error: { code: 'NOT_FOUND' } } } };

function StatusBanner({ saga }: { saga: TransferSagaDetail }) {
  if (isTransferComplete(saga)) {
    return (
      <Alert severity="success" role="status" data-state="complete" sx={{ my: 2 }}>
        <AlertTitle>Transfer complete</AlertTitle>
        The effective handover and the destination enrolment are both recorded. Source history is kept.
      </Alert>
    );
  }
  if (saga.state === 'compensated') {
    return (
      <Alert severity="info" role="status" data-state="compensated" sx={{ my: 2 }}>
        <AlertTitle>Transfer stopped by compensation</AlertTitle>
        The compensation was added to the record. Source history was not erased and no destination access exists.
      </Alert>
    );
  }
  const failed = saga.state === 'destination_failed' || saga.state === 'destination_rejected' || saga.state === 'source_refused';
  return (
    <Alert severity={failed ? 'warning' : 'info'} role="status" data-state={failed ? 'failure' : 'pending'} sx={{ my: 2 }}>
      <AlertTitle>Not complete: {transferStateLabel(saga.state)}</AlertTitle>
      {saga.direction === 'out'
        ? 'Waiting for the remaining stages. The other school cannot see this learner until the handover is effective.'
        : 'Waiting for the remaining stages. The staged record grants no access to any local learner record.'}
    </Alert>
  );
}

export function TransferSagaDetailPage() {
  const { transferId = '' } = useParams<{ transferId: string }>();
  const online = useOnlineStatus();
  const load = useTransferLoad(`transfer|${transferId}`, () =>
    TRANSFER_UUID_PATTERN.test(transferId) ? getTransfer(transferId) : Promise.reject(NOT_FOUND),
  );
  const saga = load.data;
  const actions = saga ? availableTransferActions(saga.direction, saga.state) : null;
  const common = { sagaId: transferId, online, onDone: () => load.reload(), onReload: load.reload };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">External transfer</Typography>
      <Link component={RouterLink} to={TRANSFER_ROUTE_PATHS.list}>All transfers</Link>
      <Box sx={{ mt: 2 }}><TransferOfflineBanner online={online} /></Box>

      {load.status === 'loading' ? <TransferLoading label="Loading the transfer…" /> : null}
      {load.status === 'failed' ? <TransferFailureView failure={load.failure} onRetry={load.reload} /> : null}

      {saga && actions ? (
        <>
          <Stack spacing={0.5} sx={{ mt: 1 }}>
            <Typography sx={WRAP_ANYWHERE_SX}>{TRANSFER_DIRECTION_LABELS[saga.direction]}</Typography>
            <Typography sx={WRAP_ANYWHERE_SX} dir="auto">Counterpart institution: {saga.counterpart_ref}</Typography>
            <Typography variant="body2">Opened {formatTransferInstant(saga.created_at)}</Typography>
          </Stack>
          <StatusBanner saga={saga} />
          <TransferStageTracker stages={buildTransferStages(saga)} />
          {saga.direction === 'in' && (saga.state === 'staged' || saga.state === 'reconciliation_open') ? (
            <TransferInCaseSummary state={saga.state} />
          ) : null}

          <Divider sx={{ my: 3 }} />
          <Typography variant="h5" component="h2" sx={{ mb: 2 }}>Next step</Typography>
          <Stack spacing={4}>
            {actions.sourceDecision.length > 0 ? (
              <TransferDecisionForm {...common} side="source" allowed={actions.sourceDecision} />
            ) : null}
            {actions.destinationDecision.length > 0 ? (
              <TransferDecisionForm {...common} side="destination" allowed={actions.destinationDecision} />
            ) : null}
            {actions.admit ? <TransferInAdmissionPanel {...common} /> : null}
            {actions.exportPacket ? (
              <Box>
                <Typography variant="body2" sx={{ mb: 1 }}>
                  The destination accepted. Issue the minimum handover packet next. Only approved fields can be included.
                </Typography>
                <Button component={RouterLink} to={transferHandoverPath(saga.id)} variant="contained" sx={{ minHeight: 48 }}>
                  Prepare the handover packet
                </Button>
              </Box>
            ) : null}
            {actions.handoverSteps.length > 0 ? <TransferHandoverStepForm {...common} steps={actions.handoverSteps} /> : null}
            {!actions.sourceDecision.length && !actions.destinationDecision.length && !actions.admit
              && !actions.exportPacket && !actions.handoverSteps.length ? (
              <Typography role="status">No step can be recorded here in the current state.</Typography>
            ) : null}
            {actions.compensate ? <TransferCompensationForm {...common} /> : null}
          </Stack>
        </>
      ) : null}
    </Box>
  );
}

export default TransferSagaDetailPage;
