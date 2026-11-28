/**
 * Newsletter approver (FR-005, US-47.3). Approval is a separate act from
 * composing and needs the separate `alumni.newsletter.approve` capability on
 * the server. Approving queues one copy per explicit newsletter subscription
 * only; general alumni membership queues nothing, and the durable dispatcher
 * re-checks subscription, purpose, frequency and content at send time.
 *
 * There is no newsletter list route yet, so the approver acts on drafts saved
 * in this session or on a draft reference (id and version) handed over by the
 * composer. Nothing here sends a message.
 */

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EditNoteIcon from '@mui/icons-material/EditNote';
import { approveNewsletter, readAlumniCommunityError } from '@/lib/api/alumni-community';
import { NEWSLETTER_MESSAGES, messageForCode, type CodedMessage } from './community-copy';
import { StatusNotice } from './community-ui';
import { TARGET_SX, useIntent } from './community-ui.helpers';
import type { ComposedDraft } from './NewsletterComposer';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function useApprove(onApproved: (draft: ComposedDraft) => void) {
  const { intentId, renew } = useIntent();
  const [notice, setNotice] = React.useState<CodedMessage | null>(null);
  const mutation = useMutation({
    mutationFn: (target: { id: string; version: number; title: string }) =>
      approveNewsletter(target.id, target.version, intentId).then((r) => ({ ...r, title: target.title })),
    onSuccess: (result) => {
      onApproved(result);
      const queued = typeof result.queued === 'number'
        ? ` Queued for ${result.queued} subscribed ${result.queued === 1 ? 'alumnus' : 'alumni'}.`
        : '';
      setNotice({ tone: 'success', text: `Approved.${queued}` });
      renew();
    },
    onError: (error) => setNotice(messageForCode(readAlumniCommunityError(error).code, NEWSLETTER_MESSAGES)),
  });
  return { mutation, notice, setNotice, renew };
}

function DraftRow({ draft, onApproved }: { draft: ComposedDraft; onApproved: (d: ComposedDraft) => void }) {
  const { mutation, notice } = useApprove(onApproved);
  const approved = draft.status === 'APPROVED';
  return (
    <Box data-testid="newsletter-draft" sx={{ display: 'flex', flexDirection: 'column', gap: 1, py: 1 }}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography sx={{ fontWeight: 500, flex: 1 }}>{draft.title}</Typography>
        <Chip
          icon={approved ? <CheckCircleOutlineIcon /> : <EditNoteIcon />}
          label={approved ? 'Approved' : 'Draft, awaiting approval'}
          color={approved ? 'success' : 'default'}
          variant="outlined"
        />
        {!approved && (
          <Button
            variant="contained"
            color="primary"
            sx={TARGET_SX}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ id: draft.id, version: draft.version, title: draft.title })}
          >
            {mutation.isPending ? 'Approving...' : 'Approve and queue'}
          </Button>
        )}
      </Box>
      <StatusNotice message={notice} testId="newsletter-approve-status" />
    </Box>
  );
}

function ApproveByReference({ onApproved }: { onApproved: (d: ComposedDraft) => void }) {
  const [id, setId] = React.useState('');
  const [version, setVersion] = React.useState('1');
  const { mutation, notice, setNotice, renew } = useApprove(onApproved);
  const parsedVersion = Number(version);
  const valid = UUID_RE.test(id.trim()) && Number.isInteger(parsedVersion) && parsedVersion >= 1;
  const change = (fn: () => void) => {
    fn();
    renew();
    setNotice(null);
  };
  return (
    <Stack spacing={1.5} component="form" onSubmit={(e) => { e.preventDefault(); if (valid) mutation.mutate({ id: id.trim(), version: parsedVersion, title: 'Newsletter' }); }}>
      <Typography variant="subtitle2" component="h3">Approve a draft by reference</Typography>
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <TextField
          label="Draft reference"
          value={id}
          onChange={(e) => change(() => setId(e.target.value))}
          helperText="The draft id shown to the composer"
          slotProps={{ input: { sx: TARGET_SX } }}
          sx={{ flex: 2, minWidth: 260 }}
        />
        <TextField
          label="Version"
          type="number"
          value={version}
          onChange={(e) => change(() => setVersion(e.target.value))}
          slotProps={{ htmlInput: { min: 1, step: 1 }, input: { sx: TARGET_SX } }}
          sx={{ flex: 1, minWidth: 120 }}
        />
      </Box>
      <StatusNotice message={notice} testId="newsletter-approve-ref-status" />
      <Box>
        <Button type="submit" variant="outlined" sx={TARGET_SX} disabled={!valid || mutation.isPending}>
          Approve and queue
        </Button>
      </Box>
    </Stack>
  );
}

export function NewsletterApprover({
  drafts,
  onApproved,
}: {
  drafts: ComposedDraft[];
  onApproved: (draft: ComposedDraft) => void;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="newsletter-approve-heading">
      <Stack spacing={2}>
        <Typography id="newsletter-approve-heading" variant="h6" component="h2">
          Approve newsletter
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Approval is separate from composing. Only alumni who subscribed to the newsletter receive it, at the
          frequency they chose.
        </Typography>
        {drafts.length === 0 ? (
          <Typography variant="body2" color="text.secondary">No drafts saved in this session.</Typography>
        ) : (
          drafts.map((d) => <DraftRow key={d.id} draft={d} onApproved={onApproved} />)
        )}
        <ApproveByReference onApproved={onApproved} />
      </Stack>
    </Paper>
  );
}
