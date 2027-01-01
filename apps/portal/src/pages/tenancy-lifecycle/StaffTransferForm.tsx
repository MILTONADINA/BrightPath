import { withStepUp } from '@/lib/web-session/step-up-broker';
import { postLifecycleMutation } from './organization/organization-screen-shared';
/**
 * Staff transfer between sibling schools (feature 36 FR-017,
 * BP-STAFF-SCHOOL-TRANSFER-001). The server requires authority over both
 * schools and refuses archived schools with a typed reason; the form never
 * sends a school_id or role, only the source it observed and the destination.
 */
import { useRef, useMemo, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  OFFLINE_COPY,
  isLeafSchool,
  isOnline,
  newIntentId,
  refusalMessage,
  type TopologyNode,
  saveFailureMessage,
} from './lifecycle-screen-shared';

interface StaffRow {
  id: string;
  staff_number?: string | null;
  designation?: string | null;
  profiles?: { full_name?: string | null } | null;
}

function staffLabel(row: StaffRow): string {
  const name = row.profiles?.full_name?.trim();
  const parts = [name || row.staff_number || 'Staff member', row.designation].filter(Boolean);
  return parts.join(' - ');
}

interface StaffTransferFormProps {
  nodes: TopologyNode[];
}

export default function StaffTransferForm({ nodes }: StaffTransferFormProps) {
  const schools = useMemo(() => nodes.filter(isLeafSchool), [nodes]);
  const [source, setSource] = useState('');
  const [destination, setDestination] = useState('');
  const [staffId, setStaffId] = useState('');
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sourceNode = schools.find((s) => s.id === source);
  const siblings = schools.filter(
    (s) => sourceNode && s.id !== sourceNode.id && s.parent_organization_id === sourceNode.parent_organization_id,
  );

  const staffQuery = useQuery({
    queryKey: ['tenancy-lifecycle', 'transfer-staff', source, search],
    enabled: source !== '',
    queryFn: async () => {
      const response = await withStepUp('TENANT_LIFECYCLE', () => backendApi.get<{ items?: StaffRow[] }>('/organization/staff-transfers/candidates', {
        params: { organizationId: source, search: search.trim() || undefined },
      }));
      return response.data?.items ?? [];
    },
  });

  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  const ready = source !== '' && destination !== '' && staffId !== '' && reasonOk && !saving;

  const resetIntent = () => setIntentId(newIntentId());

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    if (!ready) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      await postLifecycleMutation(
        '/organization/staff-transfers',
        intentId,
        {
          staff_id: staffId,
          source_organization_id: source,
          destination_organization_id: destination,
          reason: reason.trim(),
        },
      );
      const toName = schools.find((s) => s.id === destination)?.name ?? 'the destination school';
      setNotice(`Transfer recorded. The staff member now works at ${toName}; their earlier assignment is kept in history.`);
      setStaffId('');
      setReason('');
      resetIntent();
      void staffQuery.refetch();
    } catch (err) {
      // Input is preserved; a retry reuses the same intent.
      setError(saveFailureMessage(err));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  if (schools.length < 2) {
    return <Alert severity="info">Staff transfer needs at least two schools in the same group.</Alert>;
  }

  return (
    <Box component="form" onSubmit={(event) => { void handleSubmit(event); }} noValidate aria-labelledby="staff-transfer-title">
      <Typography id="staff-transfer-title" variant="h6" component="h2" sx={{ mb: 2 }}>
        Transfer staff to a sibling school
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 560 }}>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        {notice && <Alert severity="success" role="status">{notice}</Alert>}
        <TextField
          select
          id="staff-transfer-source"
          label="From school"
          value={source}
          onChange={(e) => {
            setSource(e.target.value);
            setDestination('');
            setStaffId('');
            resetIntent();
          }}
          required
        >
          {schools.map((s) => (
            <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
          ))}
        </TextField>
        <TextField
          id="staff-transfer-search"
          label="Find staff member"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          disabled={source === ''}
          inputProps={{ maxLength: 200 }}
        />
        {staffQuery.isLoading && source !== '' ? (
          <Skeleton variant="rounded" height={56} aria-label="Loading staff" />
        ) : staffQuery.isError ? (
          <Alert severity="error">{refusalMessage(staffQuery.error)}</Alert>
        ) : (
          <TextField
            select
            id="staff-transfer-staff"
            label="Staff member"
            value={staffId}
            onChange={(e) => {
              setStaffId(e.target.value);
              resetIntent();
            }}
            disabled={source === '' || (staffQuery.data ?? []).length === 0}
            helperText={source !== '' && (staffQuery.data ?? []).length === 0 ? 'No staff found at this school.' : ' '}
            required
          >
            {(staffQuery.data ?? []).map((row) => (
              <MenuItem key={row.id} value={row.id}>{staffLabel(row)}</MenuItem>
            ))}
          </TextField>
        )}
        <TextField
          select
          id="staff-transfer-destination"
          label="To school"
          value={destination}
          onChange={(e) => {
            setDestination(e.target.value);
            resetIntent();
          }}
          disabled={siblings.length === 0}
          helperText={sourceNode && siblings.length === 0 ? 'This school has no sibling school in its group.' : ' '}
          required
        >
          {siblings.map((s) => (
            <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
          ))}
        </TextField>
        <TextField
          id="staff-transfer-reason"
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          multiline
          minRows={2}
          inputProps={{ maxLength: 500 }}
          helperText="At least 3 characters. Recorded in the assignment history."
        />
        <Box>
          <Button type="submit" variant="contained" disabled={!ready} startIcon={saving ? <CircularProgress size={16} /> : undefined}>
            Transfer staff member
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
