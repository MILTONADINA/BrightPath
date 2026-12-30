/** US-58.4 step 2: separation-of-duties approval or refusal (requester != approver). */
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import {
  decideDisposal,
  type DisposalApprovalRecord,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';
import type { DisposalContext } from './disposal-context';

export function DisposalApprovalStep({
  organizationId,
  currentUserId,
  disposal,
  onDecided,
}: {
  organizationId: string;
  currentUserId: string | null;
  disposal: DisposalContext;
  onDecided: (record: DisposalApprovalRecord) => void;
}) {
  // One stable intent per decision, so a retried approval can never be
  // replayed as (or collide with) a refusal.
  const approveIntent = useStableIntent(`${disposal.id}:APPROVE`);
  const refuseIntent = useStableIntent(`${disposal.id}:REFUSE`);
  const mutation = useMutation({
    mutationFn: (d: 'APPROVE' | 'REFUSE') =>
      decideDisposal(disposal.id, {
        organizationId,
        intent_id: (d === 'APPROVE' ? approveIntent : refuseIntent).intentId,
        decision: d,
      }),
    onSuccess: (record) => {
      (record.decision === 'APPROVE' ? approveIntent : refuseIntent).renew();
      onDecided(record);
    },
  });

  // Presentation hint only; the server and a CHECK constraint enforce it.
  const isRequester = !!currentUserId && disposal.requestedBy === currentUserId;
  const awaiting = disposal.state === null || disposal.state === 'REVIEWED';
  const blocked = isRequester || !awaiting || mutation.isPending;

  const submit = (d: 'APPROVE' | 'REFUSE') => mutation.mutate(d);

  return (
    <Box component="section" aria-labelledby="asj-disp-approval" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="asj-disp-approval" variant="h6" component="h3">
        Independent approval
      </Typography>
      <Typography variant="body2">
        Disposal {disposal.id}
        {disposal.requestedBy ? ` requested by ${disposal.requestedBy}` : ''}. Without an approval the
        disposal has no effect, and a refusal keeps the full history.
      </Typography>
      {isRequester ? (
        <Alert severity="warning" role="alert">
          You requested this disposal, so you cannot approve or refuse it. Another authorized person
          must decide.
        </Alert>
      ) : null}
      {!awaiting ? (
        <Alert severity="info">This disposal is not awaiting a decision.</Alert>
      ) : null}
      <MutationOutcome error={mutation.error} />
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="contained" disabled={blocked} onClick={() => submit('APPROVE')} sx={{ minHeight: 44 }}>
          Approve disposal
        </Button>
        <Button variant="outlined" color="error" disabled={blocked} onClick={() => submit('REFUSE')} sx={{ minHeight: 44 }}>
          Refuse disposal
        </Button>
      </Box>
    </Box>
  );
}
