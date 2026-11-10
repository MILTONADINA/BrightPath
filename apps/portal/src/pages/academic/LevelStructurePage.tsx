/**
 * Level structure view (feature-24 US-24.1, FR-007). Read-only timeline of the
 * school's versioned grade/level structure. Reads go through backendApi (same-origin
 * /api BFF); nothing is queued, cached or stored locally (FR-006).
 */
import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/api/backend-api-client';
import {
  levelScreenState,
  LevelStructureSummary,
  versionLine,
} from '@/lib/academic/level-structure-screen-state';

interface LoadResult {
  rows: LevelStructureSummary[];
  failed: boolean;
  httpStatus?: number;
}

async function loadStructures(): Promise<LoadResult> {
  try {
    const { data } = await backendApi.get<{ data: LevelStructureSummary[] }>(
      '/academic/level-structures',
      { params: { limit: 25 } },
    );
    return { rows: data.data, failed: false };
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    return { rows: [], failed: true, httpStatus: status };
  }
}

export default function LevelStructurePage() {
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [result, setResult] = useState<LoadResult>({ rows: [], failed: false });

  const load = useCallback(async () => {
    setLoading(true);
    setResult(await loadStructures());
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, [load]);

  const state = levelScreenState({
    loading,
    online,
    httpStatus: result.httpStatus,
    failed: result.failed,
    count: result.rows.length,
  });

  return (
    <Box component="main" sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 3 }}>
      <Typography component="h1" variant="h5">
        Level structure
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Your school enters its own levels from its own calendar and curriculum. Past records keep the level name they had.
      </Typography>

      {state === 'loading' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }} role="status">
          <CircularProgress size={24} aria-label="Loading level structure" />
          <Typography variant="body2">Loading level structure…</Typography>
        </Box>
      )}

      {state === 'offline' && (
        <Alert severity="warning" role="status">
          You are offline. Nothing is saved on this device. Reconnect to see the level structure.
        </Alert>
      )}

      {state === 'denied' && (
        <Alert severity="error" role="alert">
          You do not have permission to view the level structure for this school.
        </Alert>
      )}

      {state === 'error' && (
        <Alert
          severity="error"
          role="alert"
          action={<Button color="inherit" size="small" onClick={() => void load()}>Try again</Button>}
        >
          The level structure could not be loaded. Try again.
        </Alert>
      )}

      {state === 'empty' && (
        <Alert severity="info" role="status">
          No levels yet. Add the school&apos;s first level structure to begin.
        </Alert>
      )}

      {state === 'ready' && (
        <List aria-label="Level structure versions" disablePadding>
          {result.rows.map((row) => (
            <ListItem key={row.id} divider>
              <ListItemText primary={versionLine(row)} secondary={`Institution type: ${row.institution_type}`} />
            </ListItem>
          ))}
        </List>
      )}
    </Box>
  );
}
