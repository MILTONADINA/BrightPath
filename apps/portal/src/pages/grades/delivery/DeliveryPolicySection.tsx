/**
 * Feature 31 FR-046/FR-050: draft a delivery policy, publish a saved draft as
 * the named approver, and read the published versions. The school states every
 * value: nothing is preselected.
 */
import { useState } from 'react';
import { Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { DELIVERY_BASE, useDeliveryList, useDeliveryWrite, type DeliveryPolicy } from './delivery-api';
import { EMPTY_WHY, LoadMore, ReadFailure, WhyFields, WriteFailure, whyComplete } from './DeliveryParts';

const items = <T,>(data: { pages: { items: T[] }[] } | undefined) => data?.pages.flatMap((p) => p.items) ?? [];
const split = (text: string) => [...new Set(text.split(',').map((v) => v.trim()).filter(Boolean))];
const describe = (p: DeliveryPolicy) =>
  `Channels: ${p.channels.join(', ')}. Recipients: ${p.recipient_relationships.join(', ')}. From ${new Date(p.effective_from).toLocaleString()}${p.effective_to ? ` to ${new Date(p.effective_to).toLocaleString()}` : ''}.`;

function NewDraft() {
  const create = useDeliveryWrite(`${DELIVERY_BASE}/policy-drafts`);
  const [channels, setChannels] = useState('');
  const [relationships, setRelationships] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [why, setWhy] = useState(EMPTY_WHY);
  const channelList = split(channels);
  const valid =
    channelList.length > 0 &&
    channelList.every((c) => /^[a-z][a-z0-9_]{0,39}$/.test(c)) &&
    split(relationships).length > 0 &&
    !!from &&
    whyComplete(why);
  const submit = () =>
    create.mutate({
      channels: channelList,
      recipient_relationships: split(relationships),
      effective_from: new Date(from).toISOString(),
      ...(to ? { effective_to: new Date(to).toISOString() } : {}),
      ...why,
    });
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography component="h3" variant="subtitle1">
        New draft
      </Typography>
      <Stack spacing={2} sx={{ mt: 1 }}>
        <TextField
          label="Channels (comma separated)"
          helperText="Lower-case names, for example portal"
          value={channels}
          onChange={(e) => setChannels(e.target.value)}
        />
        <TextField
          label="Relationships that may receive (comma separated)"
          value={relationships}
          onChange={(e) => setRelationships(e.target.value)}
        />
        <TextField
          label="Effective from"
          type="datetime-local"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <TextField
          label="Effective to (optional)"
          type="datetime-local"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <WhyFields value={why} onChange={setWhy} labels={['Reason', 'Evidence reference', 'Provenance']} />
        <WriteFailure error={create.error} />
        <Button
          variant="contained"
          onClick={submit}
          disabled={!valid || create.isPending}
          sx={{ minHeight: 48, alignSelf: 'flex-start' }}
        >
          Save draft
        </Button>
      </Stack>
    </Paper>
  );
}

function Draft({ draft, baseVersion }: { draft: DeliveryPolicy; baseVersion: number | null }) {
  const publish = useDeliveryWrite(`${DELIVERY_BASE}/policy-versions`);
  const [why, setWhy] = useState(EMPTY_WHY);
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography sx={{ mb: 1 }}>{describe(draft)}</Typography>
      <Stack spacing={2}>
        <WhyFields
          value={why}
          onChange={setWhy}
          labels={['Reason for publishing', 'Publication evidence reference', 'Publication provenance']}
        />
        <WriteFailure error={publish.error} />
        <Button
          variant="contained"
          onClick={() => publish.mutate({ draft_id: draft.id, base_version: baseVersion, ...why })}
          disabled={baseVersion === null || !whyComplete(why) || publish.isPending}
          sx={{ minHeight: 48, alignSelf: 'flex-start' }}
        >
          Publish as approver
        </Button>
      </Stack>
    </Paper>
  );
}

export function DeliveryPolicySection() {
  const drafts = useDeliveryList<DeliveryPolicy>(`${DELIVERY_BASE}/policy-drafts`);
  const versions = useDeliveryList<DeliveryPolicy>(`${DELIVERY_BASE}/policy-versions`);
  const draftRows = items(drafts.data);
  const versionRows = items(versions.data);
  // Newest first; unknown until the list has been read.
  const latest = versions.isSuccess ? (versionRows[0]?.version_no ?? 0) : null;
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        Delivery policy
      </Typography>
      <NewDraft />
      <Typography component="h3" variant="subtitle1">
        Saved drafts
      </Typography>
      <ReadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />
      {drafts.isSuccess && draftRows.length === 0 && <Typography>No drafts yet.</Typography>}
      {draftRows.map((draft) => (
        <Draft key={draft.id} draft={draft} baseVersion={latest} />
      ))}
      <LoadMore show={!!drafts.hasNextPage} onMore={() => void drafts.fetchNextPage()} />
      <Typography component="h3" variant="subtitle1">
        Published versions
      </Typography>
      <ReadFailure error={versions.error} onRetry={() => void versions.refetch()} />
      {versions.isSuccess && versionRows.length === 0 && <Typography>Nothing has been published yet.</Typography>}
      {versionRows.map((row) => (
        <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
          <Typography>
            Version {row.version_no}: {describe(row)}
          </Typography>
        </Paper>
      ))}
      <LoadMore show={!!versions.hasNextPage} onMore={() => void versions.fetchNextPage()} />
    </Stack>
  );
}
