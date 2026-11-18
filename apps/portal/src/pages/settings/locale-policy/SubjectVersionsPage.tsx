/**
 * Subjects (feature 24, US-24.2; FR-007, FR-013). Lists the school's subjects
 * with code, name, curriculum version and status. Archive keeps every
 * reference readable; history shows superseded and archived versions.
 * Online-only (FR-006).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { visuallyHidden } from '@mui/utils';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  archiveSubject,
  fetchSubjects,
  localePolicyErrorKind,
  newLocalePolicyIntentId,
  type LocalePolicySubject,
} from '@/lib/api/locale-policy';
import { EmptyState, FailureState, LoadingState, OfflineBanner, useOnline } from './LocalePolicyScreenState';

const STATUS_LABEL: Record<LocalePolicySubject['status'], string> = {
  active: 'Active',
  superseded: 'Superseded (history)',
  archived: 'Archived (history kept)',
};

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

  const archive = useMutation({
    mutationFn: (subject: LocalePolicySubject) => {
      const intentId = intents[subject.id] ?? newLocalePolicyIntentId();
      setIntents((prev) => ({ ...prev, [subject.id]: intentId }));
      return archiveSubject(organizationId as string, subject, intentId);
    },
    onSuccess: async (row) => {
      setIntents((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      setMessage('Subject archived. Existing grades and assignments still show it.');
      await queryClient.invalidateQueries({ queryKey: ['locale-subjects', organizationId] });
    },
    onError: (error) =>
      setMessage(
        localePolicyErrorKind(error) === 'conflict'
          ? 'This subject changed since you opened it. Reload and try again.'
          : 'The subject was not archived. Try again.',
      ),
  });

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
              <TableCell scope="col">Status</TableCell>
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
                <TableCell>{STATUS_LABEL[s.status]}</TableCell>
                <TableCell>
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
    </Box>
  );
}
