import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import {
  getReadiness,
  isDenied,
  messageFor,
  PREPARATION_ONLY_LABEL,
  type Readiness,
  type RegistrationCase,
} from './professionalRegistrationApi';
import { CreateCaseForm } from './CreateCaseForm';
import { EvidenceForm } from './EvidenceForm';
import { ReadinessChecklist } from './ReadinessChecklist';

type Load = { kind: 'idle' } | { kind: 'loading' } | { kind: 'denied' } | { kind: 'error'; message: string };

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/**
 * features/feature-62 FR-019 / US-62.8 "Registration preparation" screen for
 * an advisor or registrar (the learner-facing view is LB-08, out of scope).
 * Online-only (LB-18): nothing is cached or queued. The backend denies by
 * default until the profile row (O-62-5) and capability grants exist; this
 * screen never submits to a regulator, claims eligibility, a registration or
 * a licence.
 */
export default function ProfessionalRegistrationPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useOnline();
  const [caseId, setCaseId] = useState<string | null>(null);
  const [openId, setOpenId] = useState('');
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [load, setLoad] = useState<Load>({ kind: 'idle' });
  const [correctedNotice, setCorrectedNotice] = useState(false);

  const refresh = useCallback(async (id: string) => {
    setLoad({ kind: 'loading' });
    try {
      setReadiness(await getReadiness(id));
      setLoad({ kind: 'idle' });
    } catch (err) {
      setReadiness(null);
      setLoad(isDenied(err) ? { kind: 'denied' } : { kind: 'error', message: messageFor(err) });
    }
  }, []);

  useEffect(() => {
    if (caseId && online) void refresh(caseId);
  }, [caseId, online, refresh]);

  const onCreated = (created: RegistrationCase) => {
    setCorrectedNotice(Boolean(created.supersedes_id));
    setCaseId(created.id);
  };

  const onBound = (corrected: boolean) => {
    if (corrected) setCorrectedNotice(true);
    if (caseId) void refresh(caseId);
  };

  const openCase = (e: FormEvent) => {
    e.preventDefault();
    const id = openId.trim();
    if (!id) return;
    setCorrectedNotice(false);
    if (id === caseId) void refresh(id);
    else setCaseId(id);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Professional registration preparation
      </Typography>
      <Alert severity="info" role="note" sx={{ mb: 2, fontWeight: 600 }}>
        {PREPARATION_ONLY_LABEL}
      </Alert>
      {!online && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          You are offline. This screen needs a connection; nothing is saved or queued while offline.
        </Alert>
      )}
      {!organizationId ? (
        <Alert severity="info">Choose a school before preparing a registration case.</Alert>
      ) : (
        <Stack spacing={3}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <CreateCaseForm organizationId={organizationId} online={online} onCreated={onCreated} />
            <Divider sx={{ my: 2 }} />
            <Box component="form" onSubmit={openCase} aria-label="Open an existing case">
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ maxWidth: 520 }}>
                <TextField
                  label="Existing case id"
                  value={openId}
                  onChange={(e) => setOpenId(e.target.value)}
                  size="small"
                  fullWidth
                />
                <Button type="submit" variant="outlined" disabled={!openId.trim() || !online}>
                  Open case
                </Button>
              </Stack>
            </Box>
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }} aria-live="polite">
            {load.kind === 'loading' && (
              <Stack direction="row" spacing={1} alignItems="center" role="status">
                <CircularProgress size={20} aria-hidden />
                <Typography>Loading preparation readiness…</Typography>
              </Stack>
            )}
            {load.kind === 'denied' && (
              <Alert severity="error" role="alert">
                You are not authorized for registration preparation at this school, or it is not enabled.
              </Alert>
            )}
            {load.kind === 'error' && (
              <Alert
                severity="error"
                role="alert"
                action={
                  caseId ? (
                    <Button color="inherit" size="small" onClick={() => void refresh(caseId)} disabled={!online}>
                      Retry
                    </Button>
                  ) : undefined
                }
              >
                {load.message}
              </Alert>
            )}
            {load.kind === 'idle' && !readiness && (
              <Typography color="text.secondary">
                No preparation case is open. Create a case or open an existing one.
              </Typography>
            )}
            {load.kind === 'idle' && readiness && (
              <Stack spacing={3}>
                {correctedNotice && (
                  <Alert severity="warning" role="status">
                    Evidence or the case was corrected. Earlier readiness is stale; the checklist below is recomputed.
                  </Alert>
                )}
                <ReadinessChecklist readiness={readiness} />
                {caseId && readiness.items.length > 0 && (
                  <EvidenceForm caseId={caseId} items={readiness.items} online={online} onBound={onBound} />
                )}
              </Stack>
            )}
          </Paper>
        </Stack>
      )}
    </Box>
  );
}
