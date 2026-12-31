/** BP-ASSESSMENT-POLICY-001 / G5.2: only server receipts establish signature. */
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Stack, Typography } from '@mui/material';
import {
  draftPublicationPolicy, fetchCurrentPublicationPolicy, fetchPendingPublicationPolicy, fetchPublicationPolicyTemplate,
  newIntentId, policyBody, policyFailure, signPublicationPolicy,
  type PublicationPolicy, type PublicationPolicyBody,
} from '@/lib/api/academic-publication/policy';

export function PublicationPolicySection({ organizationId }: { organizationId: string }) {
  const cache = useQueryClient();
  const queryKey = ['publication-policy', organizationId];
  const current = useQuery({ queryKey, queryFn: fetchCurrentPublicationPolicy, retry: false });
  const pendingKey = ['publication-policy-pending', organizationId];
  const pending = useQuery({ queryKey: pendingKey, queryFn: fetchPendingPublicationPolicy, retry: false });
  const [body, setBody] = useState<PublicationPolicyBody | null>(null);
  const [draft, setDraft] = useState<PublicationPolicy | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [confirming, setConfirming] = useState<PublicationPolicy | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [refused, setRefused] = useState(false);
  const [intentId, setDraftIntentId] = useState(() => newIntentId());
  const [signIntentId, setSignIntentId] = useState(() => newIntentId());
  const blocked = busy || uncertain || !current.data || current.isError || !navigator.onLine;

  async function perform(action: 'template' | 'draft' | 'sign') {
    if (inFlight.current || blocked) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    try {
      if (action === 'template') {
        setBody(await fetchPublicationPolicyTemplate());
      } else if (action === 'draft' && body) {
        const saved = await draftPublicationPolicy(body, intentId);
        if (!saved.id || !Number.isInteger(saved.version) || saved.version < 1 ||
          saved.signed_at !== null || saved.superseded_at !== null) {
          throw new Error('Draft receipt missing');
        }
        setDraft(saved);
        setMessage(`Draft version ${saved.version} saved. It is not signed.`);
        void pending.refetch();
      } else if (action === 'sign' && confirming) {
        const signed = await signPublicationPolicy(confirming.id, signIntentId);
        // A malformed success response is not a signature receipt either.
        if (signed.id !== confirming.id || !signed.signed_at || !signed.signed_by || signed.superseded_at) {
          throw new Error('Signature receipt missing');
        }
        cache.setQueryData(queryKey, { policy: signed });
        cache.setQueryData(pendingKey, { draft: null });
        setDraft(null);
        setBody(null);
        setMessage(`Publication policy version ${signed.version} signed.`);
        setDraftIntentId(newIntentId());
        setSignIntentId(newIntentId());
      }
    } catch (error) {
      if (action === 'template') {
        setMessage('Template could not be loaded. No policy change was requested.');
      } else {
        const failure = policyFailure(error);
        setMessage(failure.message);
        setUncertain(failure.unknown);
        setRefused(!failure.unknown);
      }
    } finally {
      setBusy(false);
      inFlight.current = false;
      setConfirming(null);
    }
  }

  function prepareNewDraft() {
    setDraft(null);
    setRefused(false);
    setMessage(null);
    setDraftIntentId(newIntentId());
    setSignIntentId(newIntentId());
  }

  const signed = current.data?.policy;
  const waiting = pending.data?.draft ?? null;
  // PPS-2: whoever drafted is never offered the signature; the server refuses it too.
  const ownDraft = draft ?? (waiting?.drafted_by_you ? waiting : null);
  const signable = !pending.isError && waiting && !waiting.drafted_by_you && waiting.id !== draft?.id ? waiting : null;
  return (
    <Stack spacing={2} sx={{ p: 3 }} aria-label="Publication policy">
      <Typography variant="h5" component="h2">Review and publication policy</Typography>
      <Typography>These rules enable grade entry and govern review and publication. The grading model below is separate.</Typography>
      {current.isPending && <Typography role="status">Loading signed publication policy…</Typography>}
      {current.isError && <Alert severity="error">Signed policy could not be loaded. No signature state is known.</Alert>}
      {!current.isError && current.data && (signed ? (
        <Alert severity="info">
          Current signed publication policy: version {signed.version}, signed at {signed.signed_at} by {signed.signed_by}.
          <Typography component="pre" sx={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(signed, null, 2)}</Typography>
        </Alert>
      ) : <Alert severity="warning">No signed policy: grade entry is disabled. Load the template, review the school’s rules, save a draft, then sign it.</Alert>)}
      <Button disabled={busy || current.isFetching || !navigator.onLine}
        onClick={() => { void current.refetch(); void pending.refetch(); }}>Reload signed policy</Button>
      {pending.isError && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={() => void pending.refetch()}>Retry</Button>}>
          Could not load. Try again.
        </Alert>
      )}
      {ownDraft && (
        <Alert severity="info">
          You drafted version {ownDraft.version}. Another holder of the policy capability must sign it.
        </Alert>
      )}
      {!navigator.onLine && <Alert severity="warning">Online only. Nothing is saved locally.</Alert>}
      {message && <Alert severity={uncertain || refused ? 'warning' : 'info'} role="status">{message}</Alert>}
      {uncertain && <Typography>Unresolved attempt: draft {draft?.id ?? signable?.id ?? 'id not received'}; draft request {intentId}; sign request {signIntentId}. Keep these references for reconciliation. Creating or signing another draft here is blocked.</Typography>}
      <Button disabled={blocked || Boolean(draft)} onClick={() => void perform('template')}>Load template as prefill</Button>
      {body && (
        <Stack spacing={1}>
          <Typography>Template values are prefill only. Review them against the school’s written policy before saving.</Typography>
          <Typography>Moderation and appeal are unavailable in v1. Appeal window and evidence minimum are not set.</Typography>
          <FormControlLabel control={<Checkbox checked={body.bulk_attendance_enabled} disabled={blocked || Boolean(draft)}
            onChange={(_, checked) => setBody({ ...body, bulk_attendance_enabled: checked })} />} label="Allow bulk attendance" />
          <FormControlLabel control={<Checkbox checked={body.bulk_grade_draft_enabled} disabled={blocked || Boolean(draft)}
            onChange={(_, checked) => setBody({ ...body, bulk_grade_draft_enabled: checked })} />} label="Allow bulk grade drafts" />
          <Typography component="pre" sx={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(body, null, 2)}</Typography>
          {!draft && <Button variant="contained" disabled={blocked || refused} onClick={() => void perform('draft')}>Save publication policy draft</Button>}
        </Stack>
      )}
      {signable && (
        <Button variant="contained" sx={{ minHeight: 48 }} disabled={blocked || refused} onClick={() => setConfirming(signable)}>
          Review and sign draft version {signable.version}
        </Button>
      )}
      {refused && !uncertain && <Button disabled={busy} onClick={prepareNewDraft}>Prepare a new draft after review</Button>}
      <Dialog open={Boolean(confirming)} onClose={() => !busy && setConfirming(null)} aria-labelledby="publication-policy-confirm">
        <DialogTitle id="publication-policy-confirm">Sign publication policy version {confirming?.version}?</DialogTitle>
        <DialogContent>
          <Typography>This signs draft {confirming?.id} and supersedes the previously signed publication policy. Confirm these are the school’s written rules. Existing grade history is retained.</Typography>
          <Typography component="pre" sx={{ whiteSpace: 'pre-wrap' }}>{confirming && JSON.stringify(policyBody(confirming), null, 2)}</Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setConfirming(null)}>Cancel</Button>
          <Button disabled={blocked} onClick={() => void perform('sign')}>Confirm signature</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
