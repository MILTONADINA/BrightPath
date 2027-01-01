/**
 * US-32.5: offers keep immutable terms and truthful delivery states
 * (features/feature-32-recruitment.md). Accept, reject and withdraw are
 * explicit idempotent transitions over one terms version; a race leaves one
 * outcome and the loser sees the backend refusal. Delivery is separate from the
 * offer: the page never claims an offer was delivered, and shows delivery as
 * not confirmed unless a provider receipt is recorded.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import {
  acceptOffer, issueOffer, listAcceptanceEvidence, listOffers, rejectOffer, withdrawOffer, type OfferItem,
} from '@/lib/api/recruitment';
import { ApplicationPicker } from './components/ApplicationPicker';
import { OfferComposer, type OfferTermsDraft } from './components/OfferComposer';
import { RecordPicker } from './components/RecordPicker';
import { RecruitmentErrorAlert, RecruitmentPageHeader, RecruitmentStatusGate } from './components/RecruitmentStatus';
import { useRecruitmentAction } from './components/useRecruitmentIntent';

type Pending = { kind: 'accept' | 'reject' | 'withdraw'; offer: OfferItem } | null;

export default function OfferManage() {
  const queryClient = useQueryClient();
  const [requisitionId, setRequisitionId] = useState<string | null>(null);
  const [applicationId, setApplicationId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [evidenceRef, setEvidenceRef] = useState<string | null>(null);
  const action = useRecruitmentAction(() => queryClient.invalidateQueries({ queryKey: ['recruitment'] }));

  const offers = useQuery({
    queryKey: ['recruitment', 'offers', applicationId],
    queryFn: () => listOffers({ application_id: applicationId as string, limit: 100 }),
    enabled: applicationId !== null,
  });
  const rows = offers.data?.data ?? [];

  const issue = (terms: OfferTermsDraft) => {
    if (!requisitionId || !applicationId) return;
    void action.run(`issue:${applicationId}:${JSON.stringify(terms)}`, (intent) =>
      issueOffer({ requisition_id: requisitionId, application_id: applicationId, ...terms }, intent));
  };

  const confirm = async () => {
    if (!pending) return;
    const { kind, offer } = pending;
    // The picked evidence is part of the act's content, so it is part of the intent.
    const key = `${kind}:${offer.id}:${offer.terms_digest}:${kind === 'accept' ? evidenceRef : ''}`;
    const result = await action.run(key, (intent) => {
      if (kind === 'accept') {
        return acceptOffer(offer.id, { terms_digest: offer.terms_digest, acceptance_evidence_ref: evidenceRef as string }, intent);
      }
      return kind === 'reject' ? rejectOffer(offer.id, intent) : withdrawOffer(offer.id, intent);
    });
    if (result) {
      setPending(null);
      setEvidenceRef(null);
    }
  };

  const close = () => {
    setPending(null);
    setEvidenceRef(null);
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <RecruitmentPageHeader
        title="Offers"
        description="Every offer version keeps its terms. Delivery is tracked separately and never assumed."
      />
      <ApplicationPicker
        requisitionId={requisitionId}
        applicationId={applicationId}
        onChange={(next) => { setRequisitionId(next.requisitionId); setApplicationId(next.applicationId); }}
      />
      {action.error !== null && <RecruitmentErrorAlert error={action.error} />}

      {applicationId && (
        <>
          <Paper sx={{ p: 2 }}>
            <Typography component="h2" variant="h6" sx={{ mb: 2 }}>Compose a new offer version</Typography>
            <OfferComposer busy={action.busy !== null} onIssue={issue} />
          </Paper>
          <RecruitmentStatusGate
            loading={offers.isLoading}
            error={offers.error}
            empty={rows.length === 0}
            emptyText="No offer has been issued for this application."
            onRetry={() => { void offers.refetch(); }}
          >
            <Table size="small" aria-label="Offer versions">
              <TableHead>
                <TableRow>
                  <TableCell>Version</TableCell>
                  <TableCell>Terms</TableCell>
                  <TableCell>State</TableCell>
                  <TableCell>Delivery</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((offer) => (
                  <TableRow key={offer.id}>
                    <TableCell>v{offer.version_no}</TableCell>
                    <TableCell>
                      {offer.currency} {offer.compensation_min} – {offer.compensation_max} · starts {offer.start_date} · {offer.terms_ref}
                      <Typography variant="caption" component="div" sx={{ color: 'text.secondary' }}>
                        Terms fingerprint {offer.terms_digest.slice(0, 12)}
                      </Typography>
                    </TableCell>
                    <TableCell><Chip size="small" label={offer.state} /></TableCell>
                    <TableCell>
                      <Chip size="small" variant="outlined" color="warning" label="Not confirmed (pending)" />
                    </TableCell>
                    <TableCell>
                      {offer.state === 'issued' && (
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          <Button size="small" onClick={() => setPending({ kind: 'accept', offer })}>Record acceptance</Button>
                          <Button size="small" onClick={() => setPending({ kind: 'reject', offer })}>Record rejection</Button>
                          <Button size="small" color="warning" onClick={() => setPending({ kind: 'withdraw', offer })}>Withdraw</Button>
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Alert severity="info" sx={{ mt: 1 }}>
              A failed or pending notification never changes the terms. Delivery is shown as confirmed only with a provider receipt.
            </Alert>
          </RecruitmentStatusGate>
        </>
      )}

      <Dialog open={pending !== null} onClose={action.busy ? undefined : close} aria-labelledby="offer-action-title">
        <DialogTitle id="offer-action-title">
          {pending?.kind === 'accept' ? 'Record acceptance' : pending?.kind === 'reject' ? 'Record rejection' : 'Withdraw offer'}
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            This applies to offer version {pending?.offer.version_no} only. If another outcome was recorded first, this one is refused.
          </Typography>
          {pending?.kind === 'accept' && (
            <RecordPicker
              key={pending.offer.id}
              label="Acceptance evidence"
              queryKey={['recruitment', 'acceptance-evidence', pending.offer.id]}
              load={(after) => listAcceptanceEvidence(pending.offer.id, { after, limit: 100 })}
              optionLabel={(row) => `${row.channel} delivery · receipt ${row.receipt_id} · ${new Date(row.recorded_at).toLocaleString()}`}
              value={evidenceRef}
              onChange={setEvidenceRef}
              emptyText="No delivered record exists for this offer, so acceptance cannot be recorded yet."
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={action.busy !== null}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => { void confirm(); }}
            disabled={action.busy !== null || (pending?.kind === 'accept' && evidenceRef === null)}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
