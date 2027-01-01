import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { callOperation } from './recordApi';
import { describe, useIntent, type Family, type GovernanceDraft, type GovernancePage } from './lmsGovernance';

const TITLES: Record<Family, string> = {
  lms_external_resource_registry: 'Learning resource list',
  lms_transfer_limits: 'Upload size limits',
};

function Waiting({ schoolId, family }: { schoolId: string; family: Family }) {
  const [draft, setDraft] = useState<GovernanceDraft | null>();
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const intent = useIntent();

  const load = useCallback(async () => {
    try {
      const page = await callOperation<GovernancePage>('LmsGovernanceDraftsController_list', {
        path: { family }, params: { schoolId, view: 'waiting' },
      });
      setDraft(page.items[0] ?? null);
    } catch {
      // Not named for this family (or no longer): nothing is shown.
      setDraft(undefined);
    }
  }, [schoolId, family]);
  useEffect(() => { void load(); }, [load]);

  async function act(send: () => Promise<unknown>, done: string) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    try {
      await send();
      setNotice(done);
      setReason('');
    } catch {
      setNotice('Not confirmed. Check the refreshed draft before trying again.');
    } finally {
      sending.current = false;
      setBusy(false);
      await load();
    }
  }

  if (draft === undefined) return null;
  const approve = (d: GovernanceDraft) => {
    const content = { schoolId, sourceRef: d.id, baseVersion: d.baseVersion, reason: d.reason };
    const intentId = intent({ act: 'approve', ...content });
    return callOperation('LmsGovernanceController_publish', {
      path: { family }, data: { ...content, intentId }, headers: { 'Idempotency-Key': intentId },
    });
  };
  const giveBack = (d: GovernanceDraft) => {
    const content = { schoolId, reason: reason.trim() };
    const intentId = intent({ act: 'return', draft: d.id, ...content });
    return callOperation('LmsGovernanceDraftsController_sendBack', {
      path: { family, draftId: d.id }, data: { ...content, intentId }, headers: { 'Idempotency-Key': intentId },
    });
  };

  return <Stack spacing={1} component="section" aria-label={TITLES[family]}>
    <Typography variant="h6" component="h3">{TITLES[family]}</Typography>
    {notice && <Typography role="status">{notice}</Typography>}
    {!draft && <Typography>Nothing is waiting for your approval.</Typography>}
    {draft && <>
      <Typography>{draft.state === 'withdrawn' ? 'Withdraws the list in force.' : 'Replaces the list in force.'}</Typography>
      <Typography>Reason: {draft.reason}</Typography>
      <Typography>Ends: {new Date(draft.effectiveTo).toLocaleDateString()}</Typography>
      <Typography variant="subtitle2">Proposed</Typography>
      {draft.entries.length === 0 && <Typography>No entries.</Typography>}
      {draft.entries.map((entry) => <Typography key={describe(entry)}>{describe(entry)}</Typography>)}
      <Typography variant="subtitle2">In force now</Typography>
      {draft.currentEntries.length === 0 && <Typography>No entries.</Typography>}
      {draft.currentEntries.map((entry) => <Typography key={describe(entry)}>{describe(entry)}</Typography>)}
      <Button variant="contained" disabled={busy} onClick={() => void act(() => approve(draft), 'Approval recorded.')}>Approve</Button>
      <TextField label="Why you send it back" value={reason} inputProps={{ maxLength: 500 }} multiline
        onChange={(event) => setReason(event.target.value)} />
      <Button disabled={busy || !reason.trim()} onClick={() => void act(() => giveBack(draft), 'Sent back to the author.')}>Send back</Button>
    </>}
  </Stack>;
}

export default function LmsGovernanceApprovals({ schoolId }: { schoolId: string }) {
  return <Stack spacing={2}>
    <Typography variant="h5" component="h2">Waiting for my approval</Typography>
    <Waiting schoolId={schoolId} family="lms_external_resource_registry" />
    <Waiting schoolId={schoolId} family="lms_transfer_limits" />
    <Alert severity="info">You see a section only for what your school named you to approve.</Alert>
  </Stack>;
}
