/**
 * Feature 77 FR-032: the student picks their own research project and submits
 * the fingerprint of the chosen file (PROVISIONAL: the file is not uploaded).
 * Authority is decided by the backend for every call.
 */
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress, MenuItem, TextField, Typography } from '@mui/material';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { submitThesis } from '@/lib/api/university/research-examination';
import { fetchOwnResearchProjects, fileDigest } from '@/lib/api/university/thesis-submission';
import { toExaminationFailure } from '@/pages/university/research-examination/examination-errors';
import { useExaminationSubmit } from '@/pages/university/research-examination/useExaminationSubmit';

const NOT_IN_RELEASE = "This is not available in your school's release.";
const DISABLED = 'RELEASE.OPERATION.DISABLED';

export default function StudentThesis() {
  const online = useOnlineStatus();
  const projects = useQuery({ queryKey: ['student-thesis-projects'], queryFn: fetchOwnResearchProjects });
  const [projectId, setProjectId] = useState('');
  const [chosen, setChosen] = useState<{ name: string; digest: string } | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const action = useExaminationSubmit(submitThesis);
  const fixed = action.submitting || action.locked;

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setChosen(null);
    setUnreadable(false);
    action.reset();
    if (!file) return;
    try {
      setChosen({ name: file.name, digest: await fileDigest(file) });
    } catch {
      setUnreadable(true);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!online || !projectId || !chosen) return;
    void action.submit({ projectId, content_digest: chosen.digest });
  };

  const readDisabled = projects.isError && toExaminationFailure(projects.error).code === DISABLED;

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 720, mx: 'auto' }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Submit thesis
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        This records a fingerprint of your file and gives you a receipt. The file is not uploaded here; keep the exact
        file you chose.
      </Typography>
      {!online && <Alert severity="warning" role="alert" sx={{ mb: 2 }}>You are offline. Connect to submit.</Alert>}

      {projects.isPending ? (
        <CircularProgress aria-label="Loading your research projects" />
      ) : projects.isError ? (
        <Alert
          severity="error"
          role="alert"
          action={
            readDisabled ? undefined : (
              <Button color="inherit" sx={{ minHeight: 48 }} onClick={() => void projects.refetch()}>
                Retry
              </Button>
            )
          }
        >
          {readDisabled ? NOT_IN_RELEASE : 'Could not load. Try again.'}
        </Alert>
      ) : projects.data.length === 0 ? (
        <Alert severity="info">No research project is recorded for you.</Alert>
      ) : (
        <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            select
            label="Research project"
            value={projectId}
            disabled={fixed}
            onChange={(event) => {
              setProjectId(event.target.value);
              action.reset();
            }}
          >
            {projects.data.map((project) => (
              <MenuItem key={project.id} value={project.id}>
                {project.title}
              </MenuItem>
            ))}
          </TextField>
          <Button component="label" variant="outlined" startIcon={<UploadFileIcon />} disabled={fixed} sx={{ minHeight: 48 }}>
            {chosen ? `Thesis file: ${chosen.name}` : 'Choose thesis file'}
            <input type="file" hidden aria-label="Thesis file" onChange={(event) => void onFile(event)} />
          </Button>
          {unreadable && <Alert severity="error" role="alert">The file could not be read. Choose it again.</Alert>}
          <Button
            type="submit"
            variant="contained"
            disabled={!online || !projectId || !chosen || fixed}
            sx={{ minHeight: 48 }}
          >
            {action.submitting ? 'Submitting…' : 'Submit thesis'}
          </Button>
        </Box>
      )}

      {action.failure && (
        <Alert
          severity="error"
          role="alert"
          sx={{ mt: 2 }}
          action={
            action.locked && action.failure.code !== DISABLED ? (
              <Button color="inherit" sx={{ minHeight: 48 }} disabled={!online} onClick={() => void action.retry()}>
                Retry submission
              </Button>
            ) : undefined
          }
        >
          {action.failure.code === DISABLED ? NOT_IN_RELEASE : action.failure.message}
        </Alert>
      )}
      {action.result && (
        <Alert severity="success" sx={{ mt: 2 }}>
          Submitted as version {action.result.version}. Receipt {action.result.receipt_id}.
        </Alert>
      )}
    </Box>
  );
}
