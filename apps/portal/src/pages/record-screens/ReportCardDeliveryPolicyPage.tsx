/**
 * Feature 31 FR-045 (J169): save a report card delivery policy draft, and
 * publish a saved draft as the other, named person. The server decides.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchDeliveryDrafts,
  fetchDeliveryVersions,
  publishDeliveryDraft,
  saveDeliveryDraft,
  type DeliveryDraft,
} from '@/lib/api/report-card-deliveries';
import { CostActionForm, type CostField } from './alumni-cost/CostActionForm';
import { deliveryMessage } from './delivery/delivery-messages';

const DRAFT_FIELDS: CostField[] = [
  { name: 'channels', label: 'Channels', helper: 'Lower case names, separated by commas' },
  { name: 'relationships', label: 'Recipient relationships', helper: 'Separated by commas' },
  { name: 'effective_from', label: 'In force from', type: 'datetime-local' },
  { name: 'effective_to', label: 'In force to (optional)', type: 'datetime-local', optional: true },
];

const list = (text = '') => text.split(',').map((part) => part.trim()).filter(Boolean);
const instant = (local: string) => new Date(local).toISOString();
const shown = (iso: string) => new Date(iso).toLocaleString();

function Summary({ policy }: { policy: DeliveryDraft }) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="body2">Channels: {policy.channels.join(', ')}</Typography>
      <Typography variant="body2">Recipients: {policy.recipient_relationships.join(', ')}</Typography>
      <Typography variant="body2">
        From {shown(policy.effective_from)}
        {policy.effective_to ? ` to ${shown(policy.effective_to)}` : ', no end'}
      </Typography>
    </Stack>
  );
}

export default function ReportCardDeliveryPolicyPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  const [open, setOpen] = useState<string | null>(null);
  const drafts = useQuery({ queryKey: ['delivery-drafts', school], queryFn: fetchDeliveryDrafts });
  const versions = useQuery({ queryKey: ['delivery-versions', school], queryFn: fetchDeliveryVersions });
  const reload = () => {
    void drafts.refetch();
    void versions.refetch();
  };
  const published = versions.data?.items ?? [];
  const latest = published.reduce((held, row) => Math.max(held, row.version_no), 0);
  // The version a draft follows is known only from the whole list, just read.
  const publishable = !!versions.data?.complete && !versions.isError && !versions.isFetching;
  const failed = drafts.error ?? versions.error;

  return (
    <Stack spacing={2} sx={{ p: 2, maxWidth: 720 }}>
      <Typography component="h1" variant="h5">Report card delivery policy</Typography>
      <Typography component="h2" variant="h6">New draft</Typography>
      <CostActionForm
        label="Save draft"
        fields={DRAFT_FIELDS}
        describe={deliveryMessage}
        submit={(values, { intentId, reason, evidenceRef, provenance }) =>
          saveDeliveryDraft({
            intent_id: intentId,
            reason,
            evidence: evidenceRef,
            provenance,
            channels: list(values.channels),
            recipient_relationships: list(values.relationships),
            effective_from: instant(values.effective_from ?? ''),
            effective_to: values.effective_to ? instant(values.effective_to) : null,
          })
        }
        onSettled={reload}
      />
      {(drafts.isLoading || versions.isLoading) && <CircularProgress aria-label="Loading" />}
      {failed && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={reload}>Retry</Button>}>
          {deliveryMessage(failed, 'Could not load. Try again.')}
        </Alert>
      )}
      <Typography component="h2" variant="h6">Published versions</Typography>
      {versions.data && !versions.isError && published.length === 0 && <Typography>No published version yet.</Typography>}
      {[...published].sort((a, b) => b.version_no - a.version_no).map((row) => (
        <Card key={row.id} variant="outlined">
          <CardContent>
            <Typography component="h3" variant="subtitle1">Version {row.version_no}</Typography>
            <Summary policy={row} />
          </CardContent>
        </Card>
      ))}
      <Typography component="h2" variant="h6">Saved drafts</Typography>
      {drafts.data && !drafts.isError && drafts.data.items.length === 0 && <Typography>No saved draft yet.</Typography>}
      {drafts.data && !drafts.data.complete && <Alert severity="info">Only part of the drafts is shown.</Alert>}
      {drafts.data?.items.map((draft) => (
        <Card key={draft.id} variant="outlined">
          <CardContent>
            <Summary policy={draft} />
            {publishable && open !== draft.id && (
              <Button sx={{ minHeight: 48 }} onClick={() => setOpen(draft.id)}>Publish</Button>
            )}
            {publishable && open === draft.id && (
              <CostActionForm
                label="Confirm publication"
                describe={deliveryMessage}
                submit={(_values, { intentId, reason, evidenceRef, provenance }) =>
                  publishDeliveryDraft({
                    intent_id: intentId,
                    reason,
                    evidence: evidenceRef,
                    provenance,
                    draft_id: draft.id,
                    base_version: latest,
                  })
                }
                onSettled={reload}
              />
            )}
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
}
