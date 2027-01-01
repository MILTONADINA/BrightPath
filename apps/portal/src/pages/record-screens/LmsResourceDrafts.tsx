import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { callOperation } from './recordApi';
import LmsResourceEntry from './LmsResourceEntry';
import { emptyEntry, useIntent, type Entry, type GovernancePage } from './lmsGovernance';

const family = 'lms_external_resource_registry';

/** The teacher's own lists: why one came back, and a new draft from it. */
export default function LmsResourceDrafts({ schoolId }: { schoolId: string }) {
  const [page, setPage] = useState<GovernancePage>();
  const [entries, setEntries] = useState<Entry[]>([emptyEntry()]);
  const [reason, setReason] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [withdraw, setWithdraw] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  // A new set of rows is a new set of row memories.
  const [copy, setCopy] = useState(0);
  const intent = useIntent();

  const load = useCallback(async (before?: number) => {
    try {
      setPage(await callOperation<GovernancePage>('LmsGovernanceDraftsController_list', {
        path: { family }, params: { schoolId, view: 'mine', before },
      }));
    } catch {
      setPage(undefined);
    }
  }, [schoolId]);
  useEffect(() => { void load(); }, [load]);

  if (!page) return null;

  async function send() {
    if (sending.current || !page) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    const content = {
      schoolId,
      baseVersion: page.publishedVersion,
      state: withdraw ? 'withdrawn' : 'published',
      reason: reason.trim(),
      effectiveTo: new Date(`${endsOn}T23:59:59Z`).toISOString(),
      entries: withdraw ? [] : entries,
    };
    const intentId = intent(content);
    try {
      await callOperation('LmsGovernanceDraftsController_draft', {
        path: { family }, data: { ...content, intentId }, headers: { 'Idempotency-Key': intentId },
      });
      setNotice('Sent for approval.');
    } catch {
      setNotice('Not confirmed. Check your drafts below before trying again.');
    } finally {
      sending.current = false;
      setBusy(false);
      await load();
    }
  }

  const complete = reason.trim() && endsOn && (withdraw || entries.every((entry) => entry.host && entry.path_prefix));

  return <Stack spacing={2} component="section" aria-label="My resource lists">
    <Typography variant="h5" component="h2">My resource lists</Typography>
    {notice && <Typography role="status">{notice}</Typography>}
    {page.items.map((draft) => <Stack key={draft.id}>
      <Typography>List {draft.draftNo}: {draft.status} · {draft.reason}</Typography>
      {draft.returnReason && <Typography>Sent back: {draft.returnReason}</Typography>}
      <Button onClick={() => { setCopy(copy + 1); setEntries(draft.entries.length ? draft.entries : [emptyEntry()]); setReason(draft.reason); }}>
        Start from list {draft.draftNo}
      </Button>
    </Stack>)}
    {page.nextBefore !== null && <Button onClick={() => void load(page.nextBefore ?? undefined)}>Older lists</Button>}
    <FormControlLabel label="Withdraw the list in force"
      control={<Checkbox checked={withdraw} onChange={(event) => setWithdraw(event.target.checked)} />} />
    {!withdraw && entries.map((entry, index) => <LmsResourceEntry key={`${copy}:${index}`} entry={entry} number={index + 1}
      onChange={(next) => setEntries(entries.map((old, at) => (at === index ? next : old)))}
      onRemove={entries.length > 1 ? () => setEntries(entries.filter((_, at) => at !== index)) : undefined} />)}
    {!withdraw && entries.length < 50 && <Button onClick={() => setEntries([...entries, emptyEntry()])}>Add a resource</Button>}
    <TextField label="Why this list" value={reason} inputProps={{ maxLength: 500 }} onChange={(event) => setReason(event.target.value)} />
    <TextField label="Ends on" type="date" value={endsOn} InputLabelProps={{ shrink: true }} onChange={(event) => setEndsOn(event.target.value)} />
    <Button variant="contained" disabled={busy || !complete} onClick={() => void send()}>Send for approval</Button>
  </Stack>;
}
