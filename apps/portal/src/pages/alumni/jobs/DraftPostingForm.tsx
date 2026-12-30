import { useMemo, useState, type FormEvent } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import {
  createAlumniJob,
  type AlumniJobStaffRow,
  type CreateAlumniJobInput,
} from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsSaveError, type AlumniJobsError } from './jobs-errors';
import { JobsErrorAlert, JobsStateView, JOBS_TARGET_SX } from './JobsStateView';
import { useJobsIntent } from './useJobsIntent';

/**
 * FR-003 draft posting: title, company, description, destination, audience and
 * expiry. There is no CV, application, upload, qualification, safety or hiring
 * field (FR-002 / FR-004). Bounds mirror AlumniJobsCreatePostingDto; the
 * backend stays authoritative.
 */

export interface DraftAudience {
  graduation_years: number[];
  programme_ids: string[];
}

interface Props {
  organizationId: string | null;
  online: boolean;
  onCreated: (row: AlumniJobStaffRow, audience: DraftAudience) => void;
  onAbsent?: () => void;
}

interface Fields {
  title: string;
  company: string;
  description: string;
  destination: string;
  years: string;
  expires: string;
}

const EMPTY: Fields = { title: '', company: '', description: '', destination: '', years: '', expires: '' };

function parseGraduationYears(text: string): number[] | null {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length === 0 || parts.length > 20) return null;
  const years = parts.map((part) => (/^\d{4}$/.test(part) ? Number(part) : NaN));
  if (years.some((year) => !Number.isInteger(year) || year < 1900 || year > 2200)) return null;
  return Array.from(new Set(years));
}

function isHttpsUrl(text: string): boolean {
  if (text.length === 0 || text.length > 2048) return false;
  try {
    return new URL(text).protocol === 'https:';
  } catch {
    return false;
  }
}

function fieldErrors(f: Fields, now: number): Partial<Record<keyof Fields, string>> {
  const errors: Partial<Record<keyof Fields, string>> = {};
  const title = f.title.trim();
  const company = f.company.trim();
  const description = f.description.trim();
  if (title.length < 3 || title.length > 200) errors.title = 'Use 3 to 200 characters.';
  if (company.length < 2 || company.length > 200) errors.company = 'Use 2 to 200 characters.';
  if (description.length < 20 || description.length > 5000) {
    errors.description = 'Use 20 to 5000 characters.';
  }
  if (!isHttpsUrl(f.destination.trim())) errors.destination = 'Enter a secure https link.';
  if (!parseGraduationYears(f.years)) {
    errors.years = 'Enter 1 to 20 graduation years, such as 2018, 2019.';
  }
  const expiry = Date.parse(f.expires);
  if (!Number.isFinite(expiry) || expiry <= now) errors.expires = 'Choose a date and time in the future.';
  return errors;
}

export function DraftPostingForm({ organizationId, online, onCreated, onAbsent }: Props) {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AlumniJobsError | null>(null);
  const [created, setCreated] = useState<AlumniJobStaffRow | null>(null);
  const { intentFor, renew } = useJobsIntent();

  const errors = useMemo(() => fieldErrors(fields, Date.now()), [fields]);
  const valid = Object.keys(errors).length === 0;

  if (error?.kind === 'absent') return <JobsStateView state={{ kind: 'absent' }} />;

  const set = (key: keyof Fields) => (value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setCreated(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!valid || !organizationId || !online || busy) return;
    const audience: DraftAudience = {
      graduation_years: parseGraduationYears(fields.years) ?? [],
      // No programme lookup is wired on the portal yet: send none (open question).
      programme_ids: [],
    };
    const input: CreateAlumniJobInput = {
      organization_id: organizationId,
      title: fields.title.trim(),
      company: fields.company.trim(),
      description: fields.description.trim(),
      destination_url: fields.destination.trim(),
      audience_graduation_years: audience.graduation_years,
      audience_programme_ids: audience.programme_ids,
      expires_at: new Date(fields.expires).toISOString(),
    };
    const intentId = intentFor(JSON.stringify(input));
    setBusy(true);
    setError(null);
    try {
      const row = await createAlumniJob(input, intentId);
      renew();
      setCreated(row);
      setFields(EMPTY);
      setTouched(false);
      onCreated(row, audience);
    } catch (caught) {
      const classified = classifyAlumniJobsSaveError(caught);
      setError(classified);
      if (classified.kind === 'absent') onAbsent?.();
    } finally {
      setBusy(false);
    }
  };

  const show = (key: keyof Fields) => (touched ? errors[key] : undefined);
  const disabled = !organizationId || !online;

  return (
    <Box component="form" noValidate onSubmit={(event) => { void submit(event); }} aria-labelledby="alumni-job-draft-heading">
      <Typography id="alumni-job-draft-heading" variant="h6" component="h2" gutterBottom>
        Draft a job posting
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Drafts go to a moderator before anyone can see them. Applicants apply on the employer site;
        BrightPath does not collect CVs or track applications.
      </Typography>
      {!online ? <JobsStateView state={{ kind: 'offline' }} /> : null}
      {!organizationId ? (
        <Alert severity="info" role="note" sx={{ mb: 2 }}>
          Choose a school before drafting a posting.
        </Alert>
      ) : null}
      <Stack spacing={2} sx={{ maxWidth: 720, mt: 1 }}>
        <TextField label="Job title" required value={fields.title} disabled={disabled}
          onChange={(e) => set('title')(e.target.value)} error={!!show('title')}
          helperText={show('title')} inputProps={{ maxLength: 200 }} />
        <TextField label="Company" required value={fields.company} disabled={disabled}
          onChange={(e) => set('company')(e.target.value)} error={!!show('company')}
          helperText={show('company')} inputProps={{ maxLength: 200 }} />
        <TextField label="Description" required multiline minRows={4} value={fields.description}
          disabled={disabled} onChange={(e) => set('description')(e.target.value)}
          error={!!show('description')} helperText={show('description')}
          inputProps={{ maxLength: 5000 }} />
        <TextField label="Employer site link (https)" required type="url" value={fields.destination}
          disabled={disabled} onChange={(e) => set('destination')(e.target.value)}
          error={!!show('destination')}
          helperText={show('destination') ?? 'Checked before moderation and again before every hand-off.'}
          inputProps={{ maxLength: 2048 }} />
        <TextField label="Audience: graduation years" required value={fields.years} disabled={disabled}
          onChange={(e) => set('years')(e.target.value)} error={!!show('years')}
          helperText={show('years') ?? 'Separate years with commas. Only these classes will see the posting.'} />
        <TextField label="Expires" required type="datetime-local" value={fields.expires}
          disabled={disabled} onChange={(e) => set('expires')(e.target.value)}
          error={!!show('expires')} helperText={show('expires')}
          InputLabelProps={{ shrink: true }} />
        {error ? <JobsErrorAlert error={error} /> : null}
        {error?.reason ? (
          <Typography variant="body2">Link check result: {error.reason}</Typography>
        ) : null}
        {created ? (
          <Alert severity="success" icon={<CheckCircleOutlineIcon />} role="status">
            Draft saved and sent for moderation: {created.title}.
          </Alert>
        ) : null}
        <Box>
          <Button type="submit" variant="contained" disabled={disabled || busy} sx={JOBS_TARGET_SX}
            startIcon={busy ? <CircularProgress size={18} aria-hidden /> : undefined}>
            {busy ? 'Saving draft' : 'Save draft for moderation'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
