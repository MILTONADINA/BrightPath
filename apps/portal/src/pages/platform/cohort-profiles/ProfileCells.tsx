import { useState } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { OperatorChoices, type Choice } from './OperatorChoices';
import { ProfileCellEditor } from './ProfileCellEditor';
import type { Cell } from './profile-cell-model';
import { useServerList } from './useServerList';
import { useSteppedUpPost } from './useSteppedUpPost';

const BASE = '/profile/cells';
export const PROFILE_CELLS_PATH = '/platform-admin/profile-cells';

interface Draft { id: string; reason: string; cells: Cell[] }
interface Publication { id: string; draft_id: string; profile_version: number }

const line = (cell: Cell) =>
  `${cell.dimension} · ${cell.subject} — ${cell.label}: ${cell.status}${cell.evidence_ref ? ` (${cell.evidence_ref})` : ''}`;

function ProfileCellVersions({ profile }: { profile: string }) {
  const [version, setVersion] = useState(0);
  const drafts = useServerList<Draft>(`${BASE}/drafts`, { profile_key: profile }, version);
  const publications = useServerList<Publication>(`${BASE}/publications`, { profile_key: profile }, version);
  const { send, busy, error, done } = useSteppedUpPost();
  async function act(path: string, body: Record<string, unknown>) {
    if (await send(path, body)) setVersion((n) => n + 1);
  }
  const failed = drafts.error || publications.error;
  if (failed) return <Alert severity="error">{failed}</Alert>;
  const newest = drafts.items?.[0];
  const current = publications.items?.[0];
  const base = current && drafts.items?.find((draft) => draft.id === current.draft_id);
  const waiting = newest && publications.items && !publications.items.some((row) => row.draft_id === newest.id);
  return (
    <Stack spacing={2}>
      {error && <Alert severity="error">{error}</Alert>}
      {done && <Alert severity="success">Saved. A draft is published by a second operator.</Alert>}
      {!drafts.items || !publications.items ? (
        <Typography role="status">Loading versions…</Typography>
      ) : (
        <>
          <Typography>
            {current ? `Published version ${current.profile_version}` : 'Nothing is published for this profile.'}
          </Typography>
          {waiting && (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={1}>
                <Typography component="h2" variant="h6">Waiting for review</Typography>
                <Typography sx={{ overflowWrap: 'anywhere' }}>{newest.reason}</Typography>
                {newest.cells.map((cell) => (
                  <Typography key={line(cell)} sx={{ overflowWrap: 'anywhere' }}>{line(cell)}</Typography>
                ))}
                <Button variant="contained" disabled={busy} sx={{ minHeight: 48 }}
                  onClick={() => void act(`${BASE}/drafts/${newest.id}/publication`, {})}>
                  Publish this draft
                </Button>
              </Stack>
            </Paper>
          )}
          {current && !base ? (
            <>
              <Alert severity="info">Load older drafts to edit the published version.</Alert>
              {drafts.more}
            </>
          ) : (
            <ProfileCellEditor key={current?.draft_id ?? 'empty'} published={base?.cells ?? []} busy={busy}
              draft={(cells, reason) => void act(`${BASE}/drafts`, { profile_key: profile, reason, cells })} />
          )}
        </>
      )}
    </Stack>
  );
}

export default function ProfileCells() {
  const [profile, setProfile] = useState<Choice>();
  const online = useOnlineStatus();
  const projection = useCapabilityProjection();
  if (!online) return <Alert severity="warning">Connect to the internet to change profile cells. Nothing is queued.</Alert>;
  if (projection.status === 'loading') return <Typography role="status">Checking your access…</Typography>;
  if (projection.status !== 'ready' || !projection.admitted.has(NAV_OPERATION_BINDINGS[PROFILE_CELLS_PATH])) {
    return <Alert severity="warning">This screen is not available to your account. It needs a verified operator roster entry and a live grant for this action.</Alert>;
  }
  return (
    <Paper variant="outlined" sx={{ maxWidth: 820, mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Typography component="h1" variant="h5">Profile cells</Typography>
        {profile ? (
          <>
            <Typography sx={{ overflowWrap: 'anywhere' }}>{profile.title}</Typography>
            <Button onClick={() => setProfile(undefined)}>Change selection</Button>
            <ProfileCellVersions key={profile.value} profile={profile.value} />
          </>
        ) : (
          <OperatorChoices schools={false} pick={setProfile} />
        )}
      </Stack>
    </Paper>
  );
}
