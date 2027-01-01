import { useState } from 'react';
import { Alert, Button, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useMutation } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import { fetchAllRows } from '@/lib/api/pagination';
import { useStepUp } from '@/components/web-session/useStepUp';

const root = '/university/research/supervisor-projects';
type Project = { id: string; label: string; version: number };
type Assignment = { id: string; role: string };
const readProjects = (school: string) =>
  fetchAllRows<Project>(async (cursor) => {
    const { data } = await backendApi.get<{ projects: Project[]; next_cursor: string | null }>(
      root,
      { params: { organization_id: school, ...(cursor ? { cursor } : {}) } }
    );
    return {
      data: data.projects,
      meta: { hasMore: !!data.next_cursor, nextCursor: data.next_cursor },
    };
  });
export function Assignments({ school, staff }: { school: string; staff: string }) {
  const [id, select] = useState('');
  const projects = useQuery({
    queryKey: ['supervisor-projects', school],
    queryFn: () => readProjects(school),
    retry: false,
  });
  if (projects.isError)
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => void projects.refetch()}>Retry projects</Button>}
      >
        Projects unavailable. Check the school’s supervisor assignment grant.
      </Alert>
    );
  if (!projects.data) return <LinearProgress aria-label="Loading projects" />;
  if (!projects.data.length) return <Alert severity="info">No research projects available.</Alert>;
  const project = projects.data.find((p) => p.id === id);
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        Supervision assignments
      </Typography>
      <TextField
        label="Project"
        select
        value={id}
        onChange={(e) => select(e.target.value)}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="">Choose…</option>
        {projects.data.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label} · proposal {p.version}
          </option>
        ))}
      </TextField>
      {project && (
        <ProjectAssignment
          key={`${id}:${project.version}`}
          project={project}
          staff={staff}
          school={school}
        />
      )}
    </Stack>
  );
}
function ProjectAssignment({
  project,
  staff,
  school,
}: {
  project: Project;
  staff: string;
  school: string;
}) {
  const { runWithStepUp } = useStepUp();
  const path = `${root}/${project.id}/assignments`;
  const [reason, setReason] = useState('');
  const [role, setRole] = useState('supervisor');
  const [ending, setEnding] = useState('');
  const [intent, renew] = useState(() => crypto.randomUUID());
  const list = useQuery({
    queryKey: ['supervisor-assignments', school, project.id, staff],
    queryFn: async () =>
      (await backendApi.get<{ items: Assignment[] }>(path, { params: { supervisor_id: staff } }))
        .data.items,
    retry: false,
  });
  const save = useMutation({
    mutationFn: ({ url, body }: { url: string; body: object }) =>
      runWithStepUp('ROLE_GRANT', () => backendApi.post(url, body)),
    onSuccess: async () => {
      renew(crypto.randomUUID());
      setReason('');
      setEnding('');
      await list.refetch();
    },
  });
  if (list.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void list.refetch()}>Retry assignments</Button>}
      >
        Assignments unavailable.
      </Alert>
    );
  if (!list.data) return <LinearProgress aria-label="Loading assignments" />;
  const busy = save.isPending || list.isFetching;
  return (
    <Stack spacing={2}>
      {save.isError && (
        <Alert severity="error">
          Change not confirmed. Check eligibility, the published programme rule, your authority and
          verification. Another holder must end the assignment.
        </Alert>
      )}
      {save.isSuccess && <Alert severity="success">Assignment updated.</Alert>}
      {list.data.length ? (
        <>
          <TextField
            label="Ending reason"
            disabled={busy}
            value={ending}
            onChange={(e) => setEnding(e.target.value)}
          />
          {list.data.map((row) => (
            <Stack key={row.id}>
              <Typography>{row.role === 'supervisor' ? 'Supervisor' : 'Co-supervisor'}</Typography>
              <Button
                disabled={busy || !ending.trim()}
                onClick={() =>
                  save.mutate({ url: `${path}/${row.id}/end`, body: { reason: ending.trim() } })
                }
              >
                End assignment
              </Button>
            </Stack>
          ))}
        </>
      ) : (
        <>
          <Typography>No current assignment for this supervisor.</Typography>
          <TextField
            select
            label="Role"
            disabled={busy}
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              renew(crypto.randomUUID());
            }}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="supervisor">Supervisor</option>
            <option value="co_supervisor">Co-supervisor</option>
          </TextField>
          <TextField
            label="Assignment reason"
            disabled={busy}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              renew(crypto.randomUUID());
            }}
          />
          <Button
            disabled={busy || !reason.trim()}
            onClick={() =>
              save.mutate({
                url: path,
                body: {
                  supervisor_id: staff,
                  proposal_version: project.version,
                  role,
                  reason: reason.trim(),
                  intent_id: intent,
                },
              })
            }
          >
            Assign supervisor
          </Button>
        </>
      )}
    </Stack>
  );
}
