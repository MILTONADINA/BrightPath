import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  ALUMNI_CONSENT_FIELDS,
  ALUMNI_CONSENT_PURPOSES,
  type AlumniConsentField,
  type AlumniConsentPurpose,
} from '@/lib/api/alumni-consent';
import { listOwnVisibility, putOwnVisibility, revokeOwnVisibility } from '@/lib/api/alumni-self';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { ConsentWindowFields } from './ConsentWindowFields';
import { EMPTY_WINDOW, windowOf } from './consent-window.helpers';
import { useOwnWrite } from './useOwnWrite';
import { VisibilityList } from './VisibilityList';
import { words } from './visibility-words.helpers';

/** J181. Versions come from the server read, so a change after a reload is admitted. */
export function FieldVisibility() {
  const [field, setField] = useState<AlumniConsentField>('OCCUPATION');
  const [purpose, setPurpose] = useState<AlumniConsentPurpose>('DIRECTORY');
  const [draft, setDraft] = useState(EMPTY_WINDOW);
  const list = useQuery({
    queryKey: ['alumni', 'own-visibility'],
    queryFn: listOwnVisibility,
    retry: false,
  });
  const write = useOwnWrite(() => void list.refetch());
  const chosen = windowOf(draft);
  const version = list.data?.find(
    (g) => g.field === field && g.purpose === purpose && g.audience === draft.audience,
  )?.version ?? 0;
  // FR-008: the server refuses a contact value as a directory field.
  const refused = field === 'CONTACT' && purpose === 'DIRECTORY';
  const ready = !!list.data && !list.error && !list.isFetching && !write.busy;
  return (
    <Box component="section" aria-label="Field visibility" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Who can see each detail</Typography>
      {list.isLoading && <CircularProgress aria-label="Loading who can see your details" />}
      {list.error && <FailureAlert error={list.error} onRetry={() => void list.refetch()} />}
      {list.data && !list.error && (
        <VisibilityList
          grants={list.data}
          disabled={!ready}
          onStop={(g) => void write.run((id) => revokeOwnVisibility(
            g.field, { purpose: g.purpose, audience: g.audience, expected_version: g.version }, id))}
        />
      )}
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField select label="Detail" value={field} sx={{ minWidth: 220 }}
          onChange={(e) => setField(e.target.value as AlumniConsentField)}>
          {ALUMNI_CONSENT_FIELDS.map((f) => <MenuItem key={f} value={f}>{words(f)}</MenuItem>)}
        </TextField>
        <TextField select label="Purpose" value={purpose} sx={{ minWidth: 220 }}
          onChange={(e) => setPurpose(e.target.value as AlumniConsentPurpose)}>
          {ALUMNI_CONSENT_PURPOSES.map((p) => <MenuItem key={p} value={p}>{words(p)}</MenuItem>)}
        </TextField>
      </Box>
      <ConsentWindowFields value={draft} onChange={setDraft} />
      {refused && <Alert severity="info">Contact details are never shown in the directory.</Alert>}
      <Box>
        <Button variant="contained" sx={{ minHeight: 48 }} disabled={!ready || !chosen || refused}
          onClick={() => chosen && void write.run((id) =>
            putOwnVisibility(field, { ...chosen, purpose, expected_version: version }, id))}>
          Show this detail
        </Button>
      </Box>
      {write.done && <Alert severity="success" role="status">Saved.</Alert>}
      {write.error != null && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
    </Box>
  );
}
