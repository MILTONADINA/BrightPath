import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storedReferences } from './ReferenceList';
import { Alert, Button, List, ListItem, ListItemText, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCatalogueIntent } from './useCatalogueIntent';
import {
  approvePolicyVersion,
  draftPolicyVersion,
  fetchPolicyVersions,
} from '@/lib/api/learner-membership/progression-policies';
import { LoadFailure, SaveFailure } from './CatalogueErrors';

const FIELDS = [
  ['rule_ref', 'Rule reference'],
  ['notice_ref', 'Notice reference'],
  ['appeal_ref', 'Appeal reference'],
  ['reason_ref', 'Reason reference'],
  ['evidence_ref', 'Decision evidence reference'],
  ['provenance_ref', 'Provenance reference'],
] as const;
type FieldName = (typeof FIELDS)[number][0];
const EMPTY: Record<FieldName, string> = {
  rule_ref: '',
  notice_ref: '',
  appeal_ref: '',
  reason_ref: '',
  evidence_ref: '',
  provenance_ref: '',
};

export default function ProgressionPolicyPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  if (!school) return <Alert severity="warning">Select a school first.</Alert>;
  return <Workspace key={school} school={school} />;
}

function Workspace({school}: {school: string}) {
  const saveIntent = useCatalogueIntent();
  const approveIntent = useCatalogueIntent();
  const [required, setRequired] = useState<string[]>([]);
  const queryClient = useQueryClient();

  const [form, setForm] = useState(EMPTY);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const versions = useQuery({
    queryKey: ['progression-policies', school],
    queryFn: () => fetchPolicyVersions(),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['progression-policies', school] });
  const record = {
    reason_ref: form.reason_ref.trim(),
    evidence_ref: form.evidence_ref.trim(),
    provenance_ref: form.provenance_ref.trim(),
  };
  const references = storedReferences(versions.isSuccess && !versions.isFetching ? versions.data.data : []);
  const available = (value: string) => references.some(item => item.id === value);
  const recordReady = Object.values(record).every(available);
  const draft = useMutation({
    mutationFn: () => {
      const body = {
        ...record,
        effective_from: from,
        effective_to: to || null,
        rule_ref: form.rule_ref.trim(),
        required_evidence: required,
        notice_ref: form.notice_ref.trim(),
        appeal_ref: form.appeal_ref.trim(),
      };
      return saveIntent(body, intent_id => draftPolicyVersion({...body, intent_id}));
    },
    onSuccess: async () => {
      setForm(EMPTY);
      setRequired([]);
      await refresh();
    },
  });
  // The approved version on this page is the one a new approval replaces; the server refuses a stale one.
  const current = versions.data?.data.find((row) => row.status === 'approved');
  const latest = versions.isSuccess && !versions.isFetching
    ? versions.data.data[versions.data.data.length - 1] : undefined;
  const approve = useMutation({
    mutationFn: (id: string) =>
      approveIntent({id, ...record, base: current?.id}, intent_id =>
        approvePolicyVersion(id, { ...record, intent_id, base_version_id: current?.id ?? null })),
    onSuccess: refresh,
  });
  const ready = recordReady && from !== '' && Object.values(form).every(available) && required.every(available);
  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Typography variant="h5" component="h1">Progression policy</Typography>
      <TextField type="date" label="Effective from" value={from} slotProps={{ inputLabel: { shrink: true } }} onChange={(event) => setFrom(event.target.value)} />
      <TextField type="date" label="Effective to (optional)" value={to} slotProps={{ inputLabel: { shrink: true } }} onChange={(event) => setTo(event.target.value)} />
      {versions.isSuccess && !versions.isFetching && !references.length && <Alert severity="warning">The school reference list is empty. No stored policy references are available.</Alert>}
      <label>Required evidence (optional)
        <select multiple value={required} onChange={e => setRequired(Array.from(e.target.selectedOptions, option => option.value))}>
          {references.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      {FIELDS.map(([name, label]) => (
        <label key={name}>{label}
          <select value={form[name]} onChange={event => {
            const value = event.target.value;
            setForm(previous => ({...previous, [name]: value}));
          }}>
            <option value="">Choose a record</option>
            {references.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
      ))}
      <Button variant="contained" sx={{ minHeight: 48 }} disabled={!ready || !versions.isSuccess || draft.isPending} onClick={() => draft.mutate()}>
        Save draft
      </Button>
      <Typography variant="body2">
        To approve a draft another person wrote, fill in your reason, decision evidence and provenance references first.
      </Typography>
      <SaveFailure error={draft.error} />
      <SaveFailure error={approve.error} />
      {versions.isLoading && <Skeleton aria-label="Loading policy versions" />}
      {versions.isError && <LoadFailure error={versions.error} onRetry={() => void versions.refetch()} />}
      {versions.data?.data.length === 0 && <Typography>No policy versions yet. Save a draft to start.</Typography>}
      <List>
        {versions.data?.data.map((row) => (
          <ListItem
            key={row.id}
            secondaryAction={
              row.status === 'draft' && row.id === latest?.id ? (
                <Button sx={{ minHeight: 48 }} disabled={!recordReady || approve.isPending} onClick={() => approve.mutate(row.id)}>
                  Approve
                </Button>
              ) : null
            }
          >
            <ListItemText
              primary={`Version ${row.version}: ${row.rule_ref}`}
              secondary={`${row.status}, from ${row.effective_from}${row.effective_to ? ` to ${row.effective_to}` : ''}`}
            />
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}
