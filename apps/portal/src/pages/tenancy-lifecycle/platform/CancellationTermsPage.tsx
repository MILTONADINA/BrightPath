/**
 * Platform admin: a school's cancellation terms (feature 36 FR-018b). One
 * operator drafts a version, another publishes it; the school owner's review
 * reads the published one. Every value is entered here; none is prefilled.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import CancellationTermsDraftForm from './CancellationTermsDraftForm';
import { useContentIntent } from '../useContentIntent';
import { CANCELLATION_PATHS } from '@/lib/api/cancellation';
import { formatInstant, mutationErrorMessage, useOnline } from './platform-lifecycle-shared';

export interface TermsVersion {
  id: string;
  version: number;
  state: string;
  notice_period_days: number;
  appeal_period_days: number;
  reactivation_window_days: number;
  retained_paths: string[];
  source_ref: string;
  valid_from: string;
  valid_to: string | null;
}

interface School { id: string; name: string }

export default function CancellationTermsPage() {
  const online = useOnline();
  const client = useQueryClient();
  const intents = useContentIntent();
  const [schoolId, setSchoolId] = useState('');
  const [cursor, setCursor] = useState<string | null>(null);
  const [seen, setSeen] = useState<School[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const schools = useQuery({
    queryKey: ['cancellation-terms', 'schools', cursor],
    retry: false,
    queryFn: async () =>
      (await backendApi.get<{ items: School[]; next_cursor: string | null }>(CANCELLATION_PATHS.schools(), {
        params: cursor ? { cursor } : {},
      })).data,
  });
  const versions = useQuery({
    queryKey: ['cancellation-terms', 'versions', schoolId],
    enabled: schoolId !== '',
    retry: false,
    queryFn: async () => (await backendApi.get<{ items: TermsVersion[] }>(CANCELLATION_PATHS.versions(schoolId))).data.items,
  });
  const options = [...seen, ...(schools.data?.items ?? [])];
  const reload = () => client.invalidateQueries({ queryKey: ['cancellation-terms', 'versions', schoolId] });

  const publish = async (row: TermsVersion) => {
    setBusy(true);
    setMessage(null);
    try {
      await backendApi.post(CANCELLATION_PATHS.publish(schoolId, row.id), { reviewed_version: row.version });
      setMessage({ ok: true, text: `Version ${row.version} published.` });
    } catch (error) {
      setMessage({ ok: false, text: mutationErrorMessage(error) });
    } finally {
      setBusy(false);
      await reload();
    }
  };

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 800 }}>
      <Typography variant="h4" component="h1">Cancellation terms</Typography>
      {message && <Alert severity={message.ok ? 'success' : 'error'}>{message.text}</Alert>}
      {(schools.isError || versions.isError) && (
        <Alert severity="error">{mutationErrorMessage(schools.error ?? versions.error)}</Alert>
      )}
      <TextField
        select
        label="School"
        value={schoolId}
        onChange={(event) => { setSchoolId(event.target.value); setMessage(null); }}
      >
        {options.map((school) => <MenuItem key={school.id} value={school.id}>{school.name}</MenuItem>)}
      </TextField>
      {schools.data?.next_cursor && (
        <Button onClick={() => { setSeen(options); setCursor(schools.data.next_cursor); }}>Load more schools</Button>
      )}
      {schoolId !== '' && versions.data?.length === 0 && (
        <Alert severity="info">No terms yet. The owner cannot cancel until a version is published.</Alert>
      )}
      {versions.data?.map((row, index) => (
        <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
          <Typography variant="h6" component="h2">
            Version {row.version}: {row.state === 'draft' ? 'draft' : 'published'}
          </Typography>
          <Typography variant="body2">
            Notice {row.notice_period_days} days, appeal {row.appeal_period_days} days, export and reactivation
            window {row.reactivation_window_days} days.
          </Typography>
          <Typography variant="body2">
            Kept paths: {row.retained_paths.join(', ') || 'none'}. Source: {row.source_ref}
          </Typography>
          <Typography variant="body2">
            From {formatInstant(row.valid_from)}{row.valid_to ? ` to ${formatInstant(row.valid_to)}` : ''}
          </Typography>
          {/* Only the newest version can be published (FR-018c AC4). */}
          {index === 0 && row.state === 'draft' && (
            <Button variant="contained" sx={{ mt: 1 }} disabled={busy || !online} onClick={() => void publish(row)}>
              Publish version {row.version}
            </Button>
          )}
        </Paper>
      ))}
      {schoolId !== '' && (
        <CancellationTermsDraftForm
          key={schoolId}
          path={CANCELLATION_PATHS.draft(schoolId)}
          intents={intents}
          disabled={!online}
          onSaved={() => { setMessage({ ok: true, text: 'Draft saved. Another person must publish it.' }); void reload(); }}
          onFailed={(text) => setMessage({ ok: false, text })}
        />
      )}
    </Box>
  );
}
