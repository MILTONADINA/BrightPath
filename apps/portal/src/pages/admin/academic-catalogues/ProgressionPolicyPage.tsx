import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, List, ListItem, ListItemText, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import {
  approvePolicyVersion,
  draftPolicyVersion,
  fetchPolicyVersions,
  type PolicyVersion,
} from '@/lib/api/learner-membership/progression-policies';
import { LoadFailure, SaveFailure } from './CatalogueErrors';
import { NewPolicyReference } from './NewPolicyReference';
import { PolicyReferenceField } from './PolicyReferenceField';
import { useCatalogueIntent } from './useCatalogueIntent';
import { usePolicyReferences } from './usePolicyReferences';
import { useSchoolSends } from './useSchoolSends';

const POLICY_FIELDS = [
  ['rule_ref', 'rule', 'Rule'],
  ['notice_ref', 'notice', 'Notice'],
  ['appeal_ref', 'appeal', 'Appeal route'],
] as const;
const RECORD_FIELDS = [
  ['reason_ref', 'Reason for the decision'],
  ['evidence_ref', 'Decision evidence'],
  ['provenance_ref', 'Where the evidence comes from'],
] as const;
const EMPTY = { rule_ref: '', notice_ref: '', appeal_ref: '', reason_ref: '', evidence_ref: '', provenance_ref: '' };

export default function ProgressionPolicyPage() {
  const { getCurrentOrganizationId } = useAuth();
  const [droppedFor, setDroppedFor] = useState<string | null>(null);
  const school = getCurrentOrganizationId();
  if (!school) return <Alert severity="warning">Select a school first.</Alert>;
  return (
    <>
      {droppedFor !== null && droppedFor !== school && (
        <Alert severity="warning" onClose={() => setDroppedFor(null)}>
          You changed school while a change was being sent. It was stopped and is not sent to this school. Look at the other school before you try again.
        </Alert>
      )}
      <Workspace key={school} school={school} onDropped={() => setDroppedFor(school)} />
    </>
  );
}

function Workspace({ school, onDropped }: { school: string; onDropped: () => void }) {
  const queryClient = useQueryClient();
  const send = useSchoolSends(onDropped);
  const saveIntent = useCatalogueIntent();
  const approveIntent = useCatalogueIntent();
  const [form, setForm] = useState(EMPTY);
  const [required, setRequired] = useState<string[]>([]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const references = {
    rule: usePolicyReferences(school, 'rule'),
    evidence: usePolicyReferences(school, 'evidence'),
    notice: usePolicyReferences(school, 'notice'),
    appeal: usePolicyReferences(school, 'appeal'),
  };
  const versions = useQuery({
    queryKey: ['progression-policies', school],
    queryFn: () => fetchPolicyVersions(),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['progression-policies', school] });
  const record = { reason_ref: form.reason_ref, evidence_ref: form.evidence_ref, provenance_ref: form.provenance_ref };
  const recordReady = Object.values(record).every(Boolean);
  const ready = Object.values(form).every(Boolean) && from !== '' && (to === '' || to > from);
  const choose = (name: keyof typeof EMPTY) => (value: string) => setForm((previous) => ({ ...previous, [name]: value }));

  const draft = useMutation({
    mutationFn: () => {
      const body = { ...form, effective_from: from, effective_to: to || null, required_evidence: required };
      return saveIntent(body, (intent_id) => send((signal) => draftPolicyVersion({ ...body, intent_id }, signal)));
    },
    onSuccess: async () => {
      setForm(EMPTY);
      setRequired([]);
      await refresh();
    },
  });
  // The approved version is the one a new approval replaces; the server refuses a stale one.
  const settled = versions.isSuccess && !versions.isFetching ? versions.data.data : [];
  const current = settled.find((row) => row.status === 'approved');
  const latest = settled[settled.length - 1];
  const approve = useMutation({
    mutationFn: (id: string) => {
      const base_version_id = current?.id ?? null;
      return approveIntent({ id, ...record, base_version_id }, (intent_id) =>
        send((signal) => approvePolicyVersion(id, { ...record, intent_id, base_version_id }, signal)));
    },
    onSuccess: refresh,
  });

  const known = new Map(Object.values(references).flatMap(({ rows }) => rows.map((row) => [row.code, row.title] as const)));
  const title = (code: string | null) => (code === null ? 'none' : (known.get(code) ?? 'an older record'));
  const terms = (row: PolicyVersion) =>
    `Notice: ${title(row.notice_ref)}. Appeal: ${title(row.appeal_ref)}. Evidence: ${row.required_evidence.map(title).join(', ') || 'none'}.`;
  const failed = Object.values(references).find(({ query }) => query.isError);

  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Typography variant="h5" component="h1">Progression policy</Typography>
      {failed && <LoadFailure error={failed.query.error} onRetry={() => void failed.query.refetch()} />}
      <NewPolicyReference school={school} send={send} />
      <Typography variant="h6" component="h2">New policy version</Typography>
      <TextField type="date" label="Effective from" value={from} slotProps={{ inputLabel: { shrink: true } }} onChange={(event) => setFrom(event.target.value)} />
      <TextField type="date" label="Effective to (optional)" value={to} slotProps={{ inputLabel: { shrink: true } }} onChange={(event) => setTo(event.target.value)} />
      {POLICY_FIELDS.map(([name, kind, label]) => (
        <PolicyReferenceField key={name} label={label} references={references[kind]} value={form[name]} onChange={choose(name)} />
      ))}
      <PolicyReferenceField multiple optional label="Required evidence" references={references.evidence} value={required} onChange={setRequired} />
      <Typography variant="body2">
        A draft and an approval each need these three records of your decision. To approve a draft another person wrote, choose them first.
      </Typography>
      {RECORD_FIELDS.map(([name, label]) => (
        <PolicyReferenceField key={name} label={label} references={references.evidence} value={form[name]} onChange={choose(name)} />
      ))}
      <Button variant="contained" sx={{ minHeight: 48 }} disabled={!ready || !versions.isSuccess || draft.isPending} onClick={() => draft.mutate()}>
        Save draft
      </Button>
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
              primary={`Version ${row.version}: ${title(row.rule_ref)}`}
              secondary={`${row.status}, from ${row.effective_from}${row.effective_to ? ` to ${row.effective_to}` : ''}. ${terms(row)}`}
            />
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}
