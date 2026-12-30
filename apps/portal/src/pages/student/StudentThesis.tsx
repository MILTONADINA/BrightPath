import { useState } from 'react';
import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import { fetchOwnResearchProjects, submitThesis } from '@/lib/api/university/research-own';
import { useResearchIntent } from '@/pages/university/research-supervision/use-research-intent.helper';

async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A student submits a thesis version for one of their own research projects. */
export default function StudentThesis() {
  const [projectId, setProjectId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const { intentFor, settle } = useResearchIntent();
  const projects = useInfiniteQuery({
    queryKey: ['own-research-projects'],
    queryFn: ({ pageParam }) => fetchOwnResearchProjects(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
  });
  const submit = useMutation({
    mutationFn: async (input: { projectId: string; file: File }) => {
      const content_digest = await sha256Hex(input.file);
      const intent_id = intentFor(`${input.projectId}:${content_digest}`);
      return submitThesis(input.projectId, { intent_id, content_digest });
    },
    onSuccess: () => settle(),
  });
  const items = projects.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 560 }}>
      <PageHeader title="Thesis submission" description="Submit a version of your thesis" />
      {projects.isLoading && <CircularProgress aria-label="Loading your projects" />}
      {projects.isError && (
        <Alert severity="error" action={<Button onClick={() => void projects.refetch()}>Retry</Button>}>
          Your research projects could not be loaded.
        </Alert>
      )}
      {projects.isSuccess && items.length === 0 && (
        <Alert severity="info">You have no research project to submit for.</Alert>
      )}
      {items.length > 0 && (
        <>
          <TextField
            select
            label="Research project"
            value={projectId}
            onChange={(event) => {
              setProjectId(event.target.value);
              submit.reset();
            }}
          >
            {items.map((project) => (
              <MenuItem key={project.id} value={project.id}>
                {project.title}
              </MenuItem>
            ))}
          </TextField>
          {projects.hasNextPage && (
            <Button onClick={() => void projects.fetchNextPage()}>Show more projects</Button>
          )}
          <Button variant="outlined" component="label">
            {file ? file.name : 'Choose the thesis file'}
            <input
              hidden
              type="file"
              aria-label="Thesis file"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                submit.reset();
              }}
            />
          </Button>
          <Typography variant="body2" color="text.secondary">
            The file stays on this device. Only its fingerprint is sent, to prove which version you submitted.
          </Typography>
          <Button
            variant="contained"
            disabled={!projectId || !file || submit.isPending}
            onClick={() => file && submit.mutate({ projectId, file })}
          >
            Submit thesis version
          </Button>
        </>
      )}
      {submit.isError && (
        <Alert severity="error">The submission was not accepted. Check your connection and try again.</Alert>
      )}
      {submit.isSuccess && (
        <Alert severity="success">
          Version {submit.data.version} recorded. Receipt {submit.data.receipt_id}.
        </Alert>
      )}
    </Box>
  );
}
