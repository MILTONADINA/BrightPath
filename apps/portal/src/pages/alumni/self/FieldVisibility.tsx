import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  ALUMNI_CONSENT_FIELDS,
  ALUMNI_CONSENT_PURPOSES,
  type AlumniConsentField,
  type AlumniConsentPurpose,
} from '@/lib/api/alumni-consent';
import { putOwnVisibility, revokeOwnVisibility } from '@/lib/api/alumni-self';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { ConsentWindowFields } from './ConsentWindowFields';
import { EMPTY_WINDOW, windowOf } from './consent-window.helpers';
import { useOwnWrite } from './useOwnWrite';

const words = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace('_', ' ');

/**
 * J181. The server publishes no read of the graduate's own field visibility,
 * so only versions returned in this visit are known; a stale one is refused.
 */
export function FieldVisibility() {
  const [field, setField] = useState<AlumniConsentField>('OCCUPATION');
  const [purpose, setPurpose] = useState<AlumniConsentPurpose>('DIRECTORY');
  const [draft, setDraft] = useState(EMPTY_WINDOW);
  const [versions, setVersions] = useState<Record<string, number>>({});
  const write = useOwnWrite(() => undefined);
  const chosen = windowOf(draft);
  const key = `${field}|${purpose}|${draft.audience}`;
  const version = versions[key] ?? 0;
  const keep = (next: { version: number }) => setVersions((all) => ({ ...all, [key]: next.version }));
  return (
    <Box component="section" aria-label="Field visibility" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Who can see each detail</Typography>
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
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Button variant="contained" sx={{ minHeight: 48 }} disabled={write.busy || !chosen}
          onClick={() => chosen && void write.run(async (id) =>
            keep(await putOwnVisibility(field, { ...chosen, purpose, expected_version: version }, id)))}>
          Show this detail
        </Button>
        <Button color="warning" sx={{ minHeight: 48 }} disabled={write.busy}
          onClick={() => void write.run(async (id) =>
            keep(await revokeOwnVisibility(field, { purpose, audience: draft.audience, expected_version: version }, id)))}>
          Stop showing it
        </Button>
      </Box>
      {write.done && <Alert severity="success" role="status">Saved.</Alert>}
      {write.error != null && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
    </Box>
  );
}
