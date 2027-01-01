import { Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import {
  CLAIMS,
  COUNTRY_CODES,
  INSTITUTION_TYPES,
  LABEL_SETS,
  SCRIPTS,
  type ProfileForm,
} from './form';
import type { EvidenceRecord } from './recordsApi';

type TextKey = {
  [K in keyof ProfileForm]: ProfileForm[K] extends string ? K : never;
}[keyof ProfileForm];
type ListKey = 'institutionTypes' | 'scripts' | 'labelSets';

const TEXT_FIELDS: readonly (readonly [TextKey, string])[] = [
  ['locales', 'Locales (comma separated, e.g. en, fr)'],
  ['currencies', 'Currencies (ISO 4217, comma separated)'],
  ['timezonePolicy', 'Time zone policy (description)'],
  ['calendarPolicy', 'Calendar policy (description)'],
  ['callingCode', 'Phone calling code'],
  ['trunkPrefix', 'Phone trunk prefix'],
  ['nationalLengths', 'National number lengths (comma separated)'],
  ['leadingDigits', 'Leading digits (comma separated)'],
  ['displayGroups', 'Display groups (comma separated)'],
  ['phoneExample', 'Phone example'],
  ['addressMinLines', 'Address: fewest lines'],
  ['addressMaxLines', 'Address: most lines'],
  ['addressLineLength', 'Address: longest line'],
  ['nameMaxLength', 'Name: longest length'],
];

const LIST_FIELDS: readonly (readonly [ListKey, string, readonly string[]])[] = [
  ['institutionTypes', 'Institution types', INSTITUTION_TYPES],
  ['scripts', 'Scripts', SCRIPTS],
  ['labelSets', 'Label sets', LABEL_SETS],
];

interface Props {
  form: ProfileForm;
  busy: boolean;
  records: EvidenceRecord[];
  onChange: (form: ProfileForm) => void;
  onSave: () => void;
}

/** A proposal: it is not in force until a second operator publishes it. */
export function ProposalForm({ form, busy, records, onChange, onSave }: Props) {
  const put = (patch: Partial<ProfileForm>) => onChange({ ...form, ...patch });
  const options = records.map((record) => (
    <MenuItem key={record.ref} value={record.ref}>
      {record.record_title} ({record.source_date}{record.verified ? '' : ', not verified'})
    </MenuItem>
  ));
  return (
    <Box component="section" aria-labelledby="proposal-title" sx={{ maxWidth: 720 }}>
      <Typography id="proposal-title" variant="h5" component="h2" sx={{ mb: 2 }}>
        New or revised proposal
      </Typography>
      <Stack spacing={2}>
        <TextField select label="Country" value={form.code} onChange={(e) => put({ code: e.target.value })}>
          {COUNTRY_CODES.map((code) => (
            <MenuItem key={code} value={code}>{code}</MenuItem>
          ))}
        </TextField>
        <TextField label="Version" type="number" value={form.version} onChange={(e) => put({ version: e.target.value })} inputProps={{ min: 1 }} />
        <TextField select label="Text direction" value={form.direction} onChange={(e) => put({ direction: e.target.value })}>
          <MenuItem value="LTR">Left to right</MenuItem>
          <MenuItem value="RTL">Right to left</MenuItem>
        </TextField>
        {LIST_FIELDS.map(([key, label, options]) => (
          <TextField
            key={key}
            select
            label={label}
            value={form[key]}
            SelectProps={{ multiple: true }}
            onChange={(e) => put({ [key]: e.target.value as unknown as string[] })}
          >
            {options.map((o) => (
              <MenuItem key={o} value={o}>{o}</MenuItem>
            ))}
          </TextField>
        ))}
        {TEXT_FIELDS.map(([key, label]) => (
          <TextField key={key} label={label} value={form[key]} onChange={(e) => put({ [key]: e.target.value })} />
        ))}
        <TextField select label="Device envelope evidence record" value={form.deviceEnvelope} onChange={(e) => put({ deviceEnvelope: e.target.value })}>
          <MenuItem value="">None</MenuItem>
          {options}
        </TextField>
        <Typography color="text.secondary">
          Pick the evidence records of each claim. Every claim needs a verified one before publication.
        </Typography>
        {CLAIMS.map((claim) => (
          <TextField
            key={claim}
            select
            label={`Evidence: ${claim.replace(/_/g, ' ')}`}
            value={form.evidence[claim] ?? []}
            SelectProps={{ multiple: true }}
            onChange={(e) => put({ evidence: { ...form.evidence, [claim]: e.target.value as unknown as string[] } })}
          >
            {options}
          </TextField>
        ))}
        <Box>
          <Button variant="contained" onClick={onSave} disabled={busy || !form.code}>
            Save proposal
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
