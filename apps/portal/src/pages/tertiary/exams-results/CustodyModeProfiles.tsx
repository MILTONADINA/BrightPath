/**
 * US-87.9 per-mode custody profiles. Each enabled mode needs its own identity,
 * timing, submission/receipt, custody and interruption-recovery evidence; a
 * mode without its own profile is refused by the backend (POLICY.MISSING) and
 * never borrows paper or digital evidence.
 */
import { useState } from 'react';
import { Alert, Box, Chip, List, ListItem, ListItemText, MenuItem, Stack, TextField, Typography } from '@mui/material';
import VerifiedIcon from '@mui/icons-material/Verified';
import {
  recordTertiaryModeCustodyProfile,
  TERTIARY_EXAM_MODES,
  type TertiaryExamApiError,
  type TertiaryExamMode,
  type TertiaryModeCustodyProfile,
} from '@/lib/api/tertiary-exams-results';
import { ExamErrorAlert } from './ExamScreenStates';
import { ResultsIntentButton } from './ResultsIntentButton';

export const MODE_LABEL: Record<TertiaryExamMode, string> = {
  written: 'Written (paper)',
  practical: 'Practical',
  oral: 'Oral',
  competency: 'Competency',
  external: 'External',
  digital: 'Digital',
  take_home: 'Take-home',
};

const REF_FIELDS = [
  ['identity_ref', 'Identity check reference'],
  ['timing_ref', 'Timing rules reference'],
  ['accessible_participation_ref', 'Accessible participation reference'],
  ['submission_receipt_ref', 'Submission and receipt reference'],
  ['custody_ref', 'Evidence custody reference'],
  ['interruption_recovery_ref', 'Interruption recovery reference'],
] as const;
type RefField = (typeof REF_FIELDS)[number][0];

const EMPTY_REFS: Record<RefField, string> = {
  identity_ref: '',
  timing_ref: '',
  accessible_participation_ref: '',
  submission_receipt_ref: '',
  custody_ref: '',
  interruption_recovery_ref: '',
};

export function CustodyModeProfiles() {
  const [mode, setMode] = useState<TertiaryExamMode>('digital');
  const [expected, setExpected] = useState('0');
  const [refs, setRefs] = useState(EMPTY_REFS);
  const [recorded, setRecorded] = useState<TertiaryModeCustodyProfile[]>([]);
  const [error, setError] = useState<TertiaryExamApiError | null>(null);

  const expectedNumber = Number(expected);
  const ready =
    Number.isInteger(expectedNumber) &&
    expectedNumber >= 0 &&
    REF_FIELDS.every(([k]) => refs[k].trim().length > 0 && refs[k].length <= 200);

  return (
    <Stack spacing={2}>
      <Alert severity="info">
        Each assessment mode has its own evidence. A sitting in a mode without its own profile is refused.
        Paper custody is not evidence for a digital or take-home assessment.
      </Alert>
      <Box component="form" aria-label="Record a mode custody profile" onSubmit={(e) => e.preventDefault()}>
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField select label="Assessment mode" value={mode} onChange={(e) => setMode(e.target.value as TertiaryExamMode)} size="small" sx={{ minWidth: 200 }}>
              {TERTIARY_EXAM_MODES.map((m) => (
                <MenuItem key={m} value={m}>
                  {MODE_LABEL[m]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Current profile version you read"
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
              helperText="0 when this mode has no profile yet"
              inputProps={{ inputMode: 'numeric' }}
              size="small"
            />
          </Stack>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} flexWrap="wrap" useFlexGap>
            {REF_FIELDS.map(([key, label]) => (
              <TextField
                key={key}
                label={label}
                value={refs[key]}
                onChange={(e) => setRefs((r) => ({ ...r, [key]: e.target.value }))}
                inputProps={{ maxLength: 200 }}
                required
                size="small"
              />
            ))}
          </Stack>
          <Box>
            <ResultsIntentButton
              variant="contained"
              disabled={!ready}
              busyLabel="Recording…"
              run={(intentId) =>
                recordTertiaryModeCustodyProfile(intentId, {
                  exam_mode: mode,
                  expected_version: expectedNumber,
                  ...Object.fromEntries(REF_FIELDS.map(([k]) => [k, refs[k].trim()])) as Record<RefField, string>,
                })
              }
              onDone={(profile) => {
                setError(null);
                setRecorded((p) => [profile, ...p]);
                setRefs(EMPTY_REFS);
                setExpected(String(profile.profile_version));
              }}
              onError={setError}
            >
              Record profile
            </ResultsIntentButton>
          </Box>
        </Stack>
      </Box>
      {error && <ExamErrorAlert error={error} />}
      <Box component="section" aria-label="Profiles recorded in this session">
        <Typography variant="subtitle1" component="h3">
          Profiles recorded in this session
        </Typography>
        {recorded.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            None yet. This screen does not list profiles recorded elsewhere.
          </Typography>
        ) : (
          <List dense>
            {recorded.map((p) => (
              <ListItem key={p.id} disableGutters>
                <Chip icon={<VerifiedIcon />} label={`${MODE_LABEL[p.exam_mode] ?? p.exam_mode} v${p.profile_version}`} size="small" sx={{ mr: 1 }} />
                <ListItemText primary={`Identity ${p.identity_ref} · Custody ${p.custody_ref}`} secondary={`Recovery ${p.interruption_recovery_ref}`} />
              </ListItem>
            ))}
          </List>
        )}
      </Box>
    </Stack>
  );
}
