import { useRef, useState, type FormEvent } from 'react';
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, FormGroup, FormLabel, MenuItem, Stack, TextField, Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { INSTITUTION_TYPES, INSTITUTION_TYPE_LABELS } from '@/pages/organization/institutions/institutionsApi';
import { writeOutcomeUnknown } from '@/pages/settings/locale-policy/degradedRules';
import {
  drafts, publications, sendVariant, variantError,
  type DraftInput, type Publication, type VariantAction, type VariantDraft,
} from '@/pages/settings/locale-policy/schemaVariantsApi';
import VariantList from '@/pages/settings/locale-policy/VariantList';
import { useContentIntent } from '@/pages/settings/locale-policy/useContentIntent';

type Editor = { base?: Publication } | { publish: VariantDraft };

function DraftSummary({ row }: { row: VariantDraft }) {
  return <Stack spacing={0.5}>
    <Typography variant="h6" component="h3">{row.name} · {row.version}</Typography>
    <Typography>{row.kind} · {row.code} · {row.availability}</Typography>
    <Typography>For: {row.institution_types.join(', ')}</Typography>
    <Typography>Effective from {new Date(row.effective_from).toLocaleString()}</Typography>
    <Typography>Reason: {row.reason}</Typography>
  </Stack>;
}

function VariantEditor({ editor, close, saved }: {
  editor: Editor;
  close: () => void;
  saved: (message: string) => void;
}) {
  const online = useOnlineStatus();
  const publish = 'publish' in editor ? editor.publish : undefined;
  const base = 'base' in editor ? editor.base : undefined;
  const [form, setForm] = useState({
    kind: base?.kind ?? '', availability: '', name: '', version: '', effective: '',
    reason: '', decision: '', types: new Set<string>(),
  });
  const [error, setError] = useState('');
  const [retry, setRetry] = useState<VariantAction>();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const intentFor = useContentIntent();
  const locked = saving || Boolean(retry);
  const snapshot = { ...form, types: [...form.types] };
  const markSaved = useUnsavedDraft(snapshot, locked);

  function action(): VariantAction | undefined {
    if (publish) {
      const decision = form.decision.trim();
      return decision ? { publish, decision, intent: intentFor([publish.id, decision]) } : undefined;
    }
    const { kind, availability } = form;
    const date = new Date(form.effective);
    if (!(kind === 'curriculum' || kind === 'calendar' || kind === 'accreditor') ||
        !(availability === 'admitted' || availability === 'unavailable') ||
        !form.name.trim() || !form.version.trim() || !form.reason.trim() ||
        !form.types.size || !Number.isFinite(date.getTime())) return;
    const content: Omit<DraftInput, 'code'> = {
      kind, availability, name: form.name.trim(), version: form.version.trim(),
      institution_types: [...form.types].sort(),
      effective_from: date.toISOString(), reason: form.reason.trim(),
      ...(base && { supersedes_variant_id: base.variant_id }),
    };
    const intent = intentFor(content);
    const draft: DraftInput = { ...content, code: base?.code ?? intent };
    return { draft, intent };
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!online || busy.current) return;
    const request = retry ?? action();
    if (!request) {
      setError('Complete all fields and choose at least one institution type for a new version.');
      return;
    }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await sendVariant(request);
      markSaved(snapshot);
      saved(publish ? 'Version published.' : 'Draft saved. A different operator must publish it.');
    } catch (cause) {
      if (writeOutcomeUnknown(cause)) {
        setRetry(request);
        setError('We could not confirm the result. Retry the same request to check whether it was saved.');
      } else {
        setRetry(undefined);
        setError(variantError(cause, 'The request was refused. Check the details and try again.'));
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  function field(key: 'name' | 'version' | 'reason' | 'decision', label: string, maxLength: number) {
    return <TextField required label={label} value={form[key]} disabled={locked}
      slotProps={{ htmlInput: { maxLength } }} multiline={key === 'reason'}
      onChange={event => setForm({ ...form, [key]: event.target.value })} />;
  }

  return <Dialog open fullWidth aria-labelledby="variant-editor-title">
    <form onSubmit={event => { void submit(event); }}>
      <DialogTitle id="variant-editor-title">{publish ? 'Review and publish' : 'Draft a version'}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ overflowWrap: 'anywhere', pt: 1 }}>
          {publish ? <>
            <DraftSummary row={publish} />
            {field('decision', 'Decision source (document title and date)', 200)}
          </> : <>
            {base && <Typography>Replacing {base.code} from {new Date(base.effective_from).toLocaleString()}</Typography>}
            <TextField select required label="Kind" disabled={locked || Boolean(base)} value={form.kind}
              onChange={event => setForm({ ...form, kind: event.target.value })}>
              <MenuItem value="curriculum">Curriculum</MenuItem>
              <MenuItem value="calendar">Calendar</MenuItem>
              <MenuItem value="accreditor">Accreditor</MenuItem>
            </TextField>
            {field('name', 'Name', 255)}
            {field('version', 'Version', 50)}
            <TextField required select label="Availability" disabled={locked} value={form.availability}
              onChange={event => setForm({ ...form, availability: event.target.value })}>
              <MenuItem value="admitted">Available to matching schools</MenuItem>
              <MenuItem value="unavailable">Withdraw from selection</MenuItem>
            </TextField>
            <FormGroup role="group" aria-labelledby="variant-types">
              <FormLabel id="variant-types">Institution types (choose at least one)</FormLabel>
              {INSTITUTION_TYPES.map(type => <FormControlLabel key={type} label={INSTITUTION_TYPE_LABELS[type]}
                control={<Checkbox disabled={locked} checked={form.types.has(type)} onChange={(_, checked) => {
                  const types = new Set(form.types);
                  if (checked) types.add(type); else types.delete(type);
                  setForm({ ...form, types });
                }} />} />)}
            </FormGroup>
            <TextField required type="datetime-local" label="Effective from (your local time)"
              slotProps={{ inputLabel: { shrink: true } }} disabled={locked} value={form.effective}
              onChange={event => setForm({ ...form, effective: event.target.value })} />
            {field('reason', 'Reason for this version', 500)}
          </>}
          {!online && <Alert severity="warning">Reconnect before submitting. Nothing is queued.</Alert>}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={close}>{retry ? 'Close without confirming' : 'Cancel'}</Button>
        <Button type="submit" variant="contained" disabled={!online || saving}>
          {saving ? 'Saving…' : retry ? 'Retry same request' : publish ? 'Publish' : 'Save draft'}
        </Button>
      </DialogActions>
    </form>
  </Dialog>;
}

export default function SchemaVariantsPage() {
  const { user } = useAuth();
  return <OperatorWorkspace key={user?.id} actor={user?.id} />;
}

function OperatorWorkspace({ actor }: { actor?: string }) {
  const [editor, setEditor] = useState<Editor>();
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  function open(next: Editor) {
    setNotice('');
    setEditor(next);
  }
  return <Stack component="main" aria-label="Institution schema variants" spacing={3} sx={{ p: 3 }}>
    <Typography variant="h4" component="h1">Institution schema variants</Typography>
    <Typography>One operator drafts and another publishes. Both actions require a second factor.</Typography>
    <Button variant="contained" onClick={() => open({})}>New draft</Button>
    {notice && <Alert severity="success">{notice}</Alert>}
    <Stack key={revision} spacing={3}>
      <VariantList title="Draft history" empty="No drafts have been created." load={drafts}>
        {row => <>
          <DraftSummary row={row} />
          {row.drafted_by === actor
            ? <Alert severity="info">You drafted this version. A different operator must publish it.</Alert>
            : row.is_newest === false
              ? <Alert severity="info">A newer draft of this line exists. Only the newest is published.</Alert>
              : <Button onClick={() => open({ publish: row })}>Review for publication</Button>}
        </>}
      </VariantList>
      <VariantList title="Publications" empty="No versions have been published." load={publications}>
        {row => <>
          <Typography>{row.kind} · {row.code}</Typography>
          <Typography>Effective from {new Date(row.effective_from).toLocaleString()}</Typography>
          <Typography>Decision: {row.decision_ref}</Typography>
          <Button onClick={() => open({ base: row })}>Draft replacement</Button>
        </>}
      </VariantList>
    </Stack>
    {editor && <VariantEditor editor={editor} close={() => setEditor(undefined)} saved={message => {
      setEditor(undefined);
      setNotice(message);
      setRevision(value => value + 1);
    }} />}
  </Stack>;
}
