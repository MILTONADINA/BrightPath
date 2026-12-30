import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ALUMNI_CONSENT_AUDIENCES, type AlumniConsentAudience } from '@/lib/api/alumni-consent';

export interface WindowDraft {
  audience: AlumniConsentAudience;
  start: string;
  end: string;
}

const AUDIENCE_LABEL: Record<AlumniConsentAudience, string> = {
  SAME_SCHOOL_ALUMNI: 'Alumni of this school',
  STAFF: 'School staff',
};

export function ConsentWindowFields({ value, onChange }: {
  value: WindowDraft;
  onChange: (next: WindowDraft) => void;
}) {
  return (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
      <TextField
        select
        label="Audience"
        value={value.audience}
        onChange={(e) => onChange({ ...value, audience: e.target.value as AlumniConsentAudience })}
        sx={{ minWidth: 220 }}
      >
        {ALUMNI_CONSENT_AUDIENCES.map((a) => (
          <MenuItem key={a} value={a}>{AUDIENCE_LABEL[a]}</MenuItem>
        ))}
      </TextField>
      <TextField
        type="date"
        label="From"
        value={value.start}
        onChange={(e) => onChange({ ...value, start: e.target.value })}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        type="date"
        label="Until"
        value={value.end}
        onChange={(e) => onChange({ ...value, end: e.target.value })}
        slotProps={{ inputLabel: { shrink: true } }}
      />
    </Box>
  );
}
