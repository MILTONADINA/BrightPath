import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Button,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import {
  approvePolicyVersion,
  draftPolicyVersion,
  fetchPolicyVersions,
} from '@/lib/api/learner-membership/progression-policies';
import { LoadFailure, SaveFailure } from './CatalogueErrors';

const FIELDS = [
  ['rule_ref', 'Rule reference'],
  ['required_evidence', 'Required evidence (comma separated)'],
  ['notice_ref', 'Notice reference'],
  ['appeal_ref', 'Appeal reference'],
  ['reason_ref', 'Reason reference'],
  ['evidence_ref', 'Decision evidence reference'],
  ['provenance_ref', 'Provenance reference'],
] as const;
type FieldName = (typeof FIELDS)[number][0];
const EMPTY: Record<FieldName, string> = {
  rule_ref: '',
  required_evidence: '',
  notice_ref: '',
  appeal_ref: '',
  reason_ref: '',
  evidence_ref: '',
  provenance_ref: '',
};

export default function ProgressionPolicyPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId() ?? '';
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState<number>();
  const [form, setForm] = useState(EMPTY);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  // A retry of the same request keeps its reference, so a lost answer is not applied twice.
  const draftIntent = useRef<IntentSlot | null>(null);
  const approveIntent = useRef<IntentSlot | null>(null);
  const versions = useQuery({
    queryKey: ['progression-policies', school, cursor ?? 0],
    queryFn: () => fetchPolicyVersions(cursor),
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['progression-policies', school] });
  const record = {
    reason_ref: form.reason_ref.trim(),
    evidence_ref: form.evidence_ref.trim(),
    provenance_ref: form.provenance_ref.trim(),
  };
  const recordReady = Object.values(record).every(Boolean);
  const draft = useMutation({
    mutationFn: () => {
      const body = {
        ...record,
        effective_from: from,
        effective_to: to || null,
        rule_ref: form.rule_ref.trim(),
        required_evidence: form.required_evidence
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        notice_ref: form.notice_ref.trim(),
        appeal_ref: form.appeal_ref.trim(),
      };
      draftIntent.current = intentFor(draftIntent.current, JSON.stringify(body));
      return draftPolicyVersion({ ...body, intent_id: draftIntent.current.intentId });
    },
    onSuccess: async () => {
      draftIntent.current = null;
      setForm(EMPTY);
      await refresh();
    },
  });
  // The approved version on this page is the one a new approval replaces; the server refuses a stale one.
  const current = versions.data?.data.find((row) => row.status === 'approved');
  const approve = useMutation({
    mutationFn: (id: string) => {
      const body = { ...record, base_version_id: current?.id ?? null };
      approveIntent.current = intentFor(approveIntent.current, JSON.stringify([id, body]));
      return approvePolicyVersion(id, { ...body, intent_id: approveIntent.current.intentId });
    },
    onSuccess: refresh,
  });
  const ready =
    recordReady &&
    from !== '' &&
    !!form.rule_ref.trim() &&
    !!form.notice_ref.trim() &&
    !!form.appeal_ref.trim();
  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Typography variant="h5" component="h1">
        Progression policy
      </Typography>
      <TextField
        type="date"
        label="Effective from"
        value={from}
        slotProps={{ inputLabel: { shrink: true } }}
        onChange={(event) => setFrom(event.target.value)}
      />
      <TextField
        type="date"
        label="Effective to (optional)"
        value={to}
        slotProps={{ inputLabel: { shrink: true } }}
        onChange={(event) => setTo(event.target.value)}
      />
      {FIELDS.map(([name, label]) => (
        <TextField
          key={name}
          label={label}
          value={form[name]}
          slotProps={{ htmlInput: { maxLength: 200 } }}
          onChange={(event) => setForm((previous) => ({ ...previous, [name]: event.target.value }))}
        />
      ))}
      <Button
        variant="contained"
        sx={{ minHeight: 48 }}
        disabled={!ready || draft.isPending}
        onClick={() => draft.mutate()}
      >
        Save draft
      </Button>
      <Typography variant="body2">
        To approve a draft another person wrote, fill in your reason, decision evidence and
        provenance references first.
      </Typography>
      <SaveFailure error={draft.error} />
      <SaveFailure error={approve.error} />
      {versions.isLoading && <Skeleton aria-label="Loading policy versions" />}
      {versions.isError && (
        <LoadFailure error={versions.error} onRetry={() => void versions.refetch()} />
      )}
      {versions.data?.data.length === 0 && <Typography>No policy versions yet.</Typography>}
      <List>
        {versions.data?.data.map((row) => (
          <ListItem
            key={row.id}
            secondaryAction={
              row.status === 'draft' ? (
                <Button
                  sx={{ minHeight: 48 }}
                  disabled={!recordReady || approve.isPending}
                  onClick={() => approve.mutate(row.id)}
                >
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
      {versions.data?.next_cursor && (
        <Button
          sx={{ minHeight: 48 }}
          onClick={() => setCursor(versions.data.next_cursor ?? undefined)}
        >
          Next page
        </Button>
      )}
    </Stack>
  );
}
