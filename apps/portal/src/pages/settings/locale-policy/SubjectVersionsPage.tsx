/**
 * Subjects (feature 24, US-24.2; FR-007, FR-013). Lists the school's subjects
 * with code, name, curriculum version and status. Archive keeps every
 * reference readable; history shows superseded and archived versions. A new
 * subject is created from an admitted variant (POST /academic/subject-versions).
 * Online-only (FR-006).
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { visuallyHidden } from '@mui/utils';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  archiveSubject,
  createSubject,
  fetchLocalePolicyView,
  fetchSubjects,
  fetchSubjectsInForce,
  localePolicyErrorKind,
  localePolicyResponseLost,
  newLocalePolicyIntentId,
  type LocalePolicySubject,
} from '@/lib/api/locale-policy';
import { EmptyState, FailureState, LoadingState, OfflineBanner } from './LocalePolicyScreenState';
import { useOnline } from './LocalePolicyScreenState.helpers';
import { SubjectSupersedeAction } from './LocaleTransitionActions';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const STATUS_LABEL: Record<LocalePolicySubject['status'], string> = {
  active: 'Active',
  superseded: 'Superseded (history)',
  archived: 'Archived (history kept)',
};

/** The server answered and refused: nothing was written, and the cause is named (BP-GLOBAL-AC-005). */
const CREATE_REFUSED = {
  conflict: 'A subject with this code or name already exists at this school.',
  disabled: 'Saving a subject is not available for your school yet. Nothing was saved.',
  denied: 'You do not have permission to change subjects for this school. Nothing was saved.',
  error: 'The subject was not created. Check the values and try again.',
} as const;

const ARCHIVE_REFUSED = {
  conflict: 'This subject changed since you opened it. Reload and try again.',
  disabled: 'Archiving a subject is not available for your school yet. Nothing was archived.',
  denied: 'You do not have permission to change subjects for this school. Nothing was archived.',
  error: 'The subject was not archived. Try again.',
} as const;

export default function SubjectVersionsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useOnline();
  const queryClient = useQueryClient();
  const [includeHistory, setIncludeHistory] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // Intent per subject being archived; a retry of the same action reuses it.
  const [intents, setIntents] = useState<Record<string, string>>({});

  const subjects = useQuery({
    queryKey: ['locale-subjects', organizationId, includeHistory],
    enabled: Boolean(organizationId) && online,
    queryFn: () => fetchSubjects(organizationId as string, includeHistory),
    retry: false,
  });
  // Subject versions in force on the school's calendar date today (BP-GLOBAL-AC-006).
  const inForce = useQuery({
    queryKey: ['locale-subjects-in-force', organizationId],
    enabled: Boolean(organizationId) && online,
    queryFn: () => fetchSubjectsInForce(organizationId as string),
    retry: false,
  });
  const inForceIds = new Set((inForce.data?.data ?? []).map((s) => s.id));

  const archive = useMutation({
    mutationFn: (subject: LocalePolicySubject) => {
      const intentId = intents[subject.id] ?? newLocalePolicyIntentId();
      setIntents((prev) => ({ ...prev, [subject.id]: intentId }));
      return archiveSubject(organizationId as string, subject, intentId);
    },
    onSuccess: (row) => {
      setIntents((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      setMessage('Subject archived. Existing grades and assignments still show it.');
      void queryClient.invalidateQueries({ queryKey: ['locale-subjects', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['locale-subjects-in-force', organizationId] });
    },
    onError: (error) => {
      if (localePolicyResponseLost(error)) {
        setMessage(
          'We could not confirm whether the subject was archived. Press Archive again to check. Nothing is archived twice.',
        );
        return;
      }
      setMessage(ARCHIVE_REFUSED[localePolicyErrorKind(error)]);
    },
  });

  const view = useQuery({
    queryKey: ['locale-policy-view', organizationId],
    enabled: Boolean(organizationId) && online,
    queryFn: () => fetchLocalePolicyView(organizationId as string),
    retry: false,
  });
  const available = (view.data?.variants ?? []).filter((v) => v.availability === 'available');
  const [form, setForm] = useState({ code: '', name: '', curriculum: '', variantId: '', effectiveFrom: '' });
  const [formError, setFormError] = useState<string | null>(null);
  // A lost response is indeterminate, not a failure: the same intent is retried.
  const [createUnconfirmed, setCreateUnconfirmed] = useState(false);
  // One intent per open form: a retry after a lost response reuses it.
  const [createIntent, setCreateIntent] = useState(newLocalePolicyIntentId);
  const create = useMutation({
    mutationFn: createSubject,
    onSuccess: (row) => {
      setCreateIntent(newLocalePolicyIntentId());
      setMessage(`Subject ${row.code} created as version ${row.version_no}.`);
      void queryClient.invalidateQueries({ queryKey: ['locale-subjects', organizationId] });
      void queryClient.invalidateQueries({ queryKey: ['locale-subjects-in-force', organizationId] });
    },
    onError: (error) => {
      if (localePolicyResponseLost(error)) {
        setCreateUnconfirmed(true);
        return;
      }
      setFormError(CREATE_REFUSED[localePolicyErrorKind(error)]);
    },
  });
  const markSaved = useUnsavedDraft(form, create.isPending || createUnconfirmed);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setCreateUnconfirmed(false);
    if (!organizationId || !online) return;
    if (!form.code.trim() || !form.name.trim() || !form.curriculum.trim()) {
      return setFormError('Enter the code, name and curriculum version.');
    }
    if (!form.variantId) return setFormError('Choose the variant your school has adopted.');
    if (!DATE_PATTERN.test(form.effectiveFrom)) return setFormError('Enter the effective date as YYYY-MM-DD.');
    create.mutate({
      intent_id: createIntent,
      organization_id: organizationId,
      code: form.code.trim(),
      name: form.name.trim(),
      curriculum_version: form.curriculum.trim(),
      schema_variant_id: form.variantId,
      effective_from: form.effectiveFrom,
    }, { onSuccess: () => markSaved(form) });
  };

  const rows = subjects.data?.data ?? [];
  return (
    <Box component="main" aria-labelledby="subjects-title" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id="subjects-title" variant="h4" component="h1" gutterBottom>
        Subjects
      </Typography>
      <OfflineBanner online={online} />
      <FormControlLabel
        control={<Switch checked={includeHistory} onChange={(e) => setIncludeHistory(e.target.checked)} />}
        label="Show history"
      />
      {/* Offline the rows stay, so an open draft survives; they are labelled, not claimed current. */}
      {!online && rows.length > 0 && (
        <Typography variant="body2" role="status" sx={{ mt: 1 }}>
          You are seeing the list as it was last loaded. It may be out of date.
        </Typography>
      )}
      {online && inForce.data?.on_date && (
        <Typography variant="body2" role="status" sx={{ mt: 1 }}>
          Subjects in force on {inForce.data.on_date} (school date): {inForceIds.size}
          {inForce.data.meta.complete ? '' : ' (first 100 are marked)'}.
        </Typography>
      )}
      {message && (
        <Alert severity="info" role="status" sx={{ my: 2 }} onClose={() => setMessage(null)}>
          {message}
        </Alert>
      )}
      {subjects.isLoading && <LoadingState label="Loading subjects" />}
      {subjects.isError && <FailureState error={subjects.error} />}
      {subjects.isSuccess && rows.length === 0 && <EmptyState>No subjects yet.</EmptyState>}
      {rows.length > 0 && (
        <Table aria-label="Subjects" size="small">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Code</TableCell>
              <TableCell scope="col">Name</TableCell>
              <TableCell scope="col">Curriculum version</TableCell>
              <TableCell scope="col">Effective from</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">In force today</TableCell>
              <TableCell scope="col">
                <Box component="span" sx={visuallyHidden}>
                  Actions
                </Box>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.code}</TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{s.name}</TableCell>
                <TableCell>{s.curriculum_version}</TableCell>
                <TableCell>{s.effective_from}</TableCell>
                <TableCell>{STATUS_LABEL[s.status]}</TableCell>
                <TableCell>{online ? (inForceIds.has(s.id) ? 'Yes' : 'No') : 'Unknown offline'}</TableCell>
                <TableCell>
                  {s.status === 'active' && organizationId && <SubjectSupersedeAction row={s}
                    organizationId={organizationId} online={online} variants={available} />}
                  {s.status === 'active' && (
                    <Button
                      size="small"
                      onClick={() => archive.mutate(s)}
                      disabled={!online || archive.isPending}
                      aria-label={`Archive ${s.name}`}
                    >
                      Archive
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {subjects.data && !subjects.data.meta.complete && (
        <Typography variant="body2" role="status" sx={{ mt: 1 }}>
          Showing the first 25 subjects.
        </Typography>
      )}
      {subjects.isSuccess && (
        <Box component="form" noValidate onSubmit={submit} aria-labelledby="create-subject-title" sx={{ mt: 3 }}>
          <Typography id="create-subject-title" component="h2" variant="h6" gutterBottom>
            Create a subject
          </Typography>
          <Stack spacing={2} sx={{ maxWidth: 560 }}>
            <TextField label="Subject code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            <TextField label="Subject name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField
              label="Curriculum version"
              value={form.curriculum}
              onChange={(e) => setForm({ ...form, curriculum: e.target.value })}
            />
            <TextField
              label="Effective from (YYYY-MM-DD)"
              value={form.effectiveFrom}
              onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })}
              inputProps={{ inputMode: 'numeric' }}
            />
            <TextField
              select
              label="Adopted variant"
              value={form.variantId}
              onChange={(e) => setForm({ ...form, variantId: e.target.value })}
              helperText={available.length === 0 ? 'No variant is available for this institution type yet.' : ' '}
            >
              {available.map((v) => (
                <MenuItem key={v.id} value={v.id}>
                  {v.name} (version {v.version})
                </MenuItem>
              ))}
            </TextField>
            {formError && (
              <Alert severity="error" role="alert">
                {formError}
              </Alert>
            )}
            {createUnconfirmed && (
              <Alert severity="warning" role="status">
                We could not confirm whether the subject was created. Press Create subject again with the same
                entries to check. Nothing is created twice.
              </Alert>
            )}
            <Button type="submit" variant="contained" disabled={!online || create.isPending}>
              {create.isPending ? 'Saving…' : 'Create subject'}
            </Button>
          </Stack>
        </Box>
      )}
    </Box>
  );
}
