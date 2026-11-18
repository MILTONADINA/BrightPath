/**
 * Tenant lifecycle (feature 14, US-14.4 / FR-011: BP-TENANT-ARCHIVE-001).
 *
 * Shows the tenant's current lifecycle state and ONLY the next transitions the
 * server publishes as allowed; a forbidden or undecided edge is not shown. The
 * feature 14 API publishes no lifecycle read and no allowed-edge list, and the
 * archivable states are undecided on the backend, so today no transition is
 * offered (deny by default). When the server refuses a transition the refusal
 * is shown and nothing is reported as done: success is shown only from the
 * server's returned transition.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { useNetworkStatus } from '@/hooks/useOffline';
import {
  UUID_PATTERN,
  archiveTenant,
  publishedLifecycleTransitions,
  restoreTenant,
  type TenantLifecycleTransition,
  type TenantLifecycleView,
} from '@/lib/api/platform-tenant-lifecycle';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import {
  COPY,
  TRANSITION_DONE,
  TRANSITION_LABEL,
  classifyFailure,
  formatInstant,
  localInputToInstant,
  type LifecycleFailure,
} from './tenant-lifecycle-copy';
import { TenantLifecycleDialog, type LifecycleDialogValues } from './TenantLifecycleDialog';

const pad = (value: number) => String(value).padStart(2, '0');

function nowLocalInput(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export interface TenantLifecyclePanelProps {
  initialTenantId?: string;
}

export function TenantLifecyclePanel({ initialTenantId = '' }: TenantLifecyclePanelProps) {
  const T = COPY.lifecycle;
  const { isOnline } = useNetworkStatus();
  const [tenantId, setTenantId] = useState(initialTenantId);
  /** Latest transition the server returned in this session; never inferred. */
  const [latest, setLatest] = useState<TenantLifecycleView | null>(null);
  const [done, setDone] = useState<TenantLifecycleTransition | null>(null);
  const [transition, setTransition] = useState<TenantLifecycleTransition | null>(null);
  const [values, setValues] = useState<LifecycleDialogValues>({ reason: '', effectiveLocal: nowLocalInput() });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<LifecycleFailure | null>(null);
  const intent = useRef<IntentSlot | null>(null);
  const failureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (failure) failureRef.current?.focus();
  }, [failure]);

  const validTenant = UUID_PATTERN.test(tenantId.trim());
  const stateOfThisTenant = latest && latest.tenant_id === tenantId.trim() ? latest : null;
  const transitions = validTenant ? publishedLifecycleTransitions(stateOfThisTenant) : [];

  const open = (next: TenantLifecycleTransition) => {
    setFailure(null);
    setDone(null);
    setTransition(next);
  };

  const confirm = async () => {
    if (!transition) return;
    if (!isOnline) {
      setFailure({ kind: 'unconfirmed', message: COPY.offline, code: null });
      setTransition(null);
      return;
    }
    const id = tenantId.trim();
    const reason = values.reason.trim();
    const effectiveAt = transition === 'ARCHIVE' ? localInputToInstant(values.effectiveLocal) : null;
    if (transition === 'ARCHIVE' && effectiveAt === null) return;
    intent.current = intentFor(intent.current, JSON.stringify([transition, id, reason, effectiveAt]));
    const intentId = intent.current.intentId;
    setBusy(true);
    setFailure(null);
    try {
      const view =
        transition === 'ARCHIVE'
          ? await archiveTenant(id, { reason, effective_at: effectiveAt as string, intent_id: intentId })
          : await restoreTenant(id, { reason, intent_id: intentId });
      setLatest(view);
      setDone(transition);
      setTransition(null);
      intent.current = null;
    } catch (error) {
      const classified = classifyFailure(error, 'lifecycle');
      setFailure(!isOnline && classified.kind === 'unconfirmed' ? { ...classified, message: COPY.offline } : classified);
      setTransition(null);
    } finally {
      setBusy(false);
    }
  };

  if (failure && (failure.kind === 'denied' || failure.kind === 'session')) {
    return (
      <Alert severity="warning" icon={<BlockOutlinedIcon />} role="alert">
        {failure.message}
      </Alert>
    );
  }

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      {!isOnline && (
        <Alert severity="warning" icon={<CloudOffOutlinedIcon />} role="status">
          {COPY.onlineRequired}
        </Alert>
      )}
      {failure && (
        <Alert ref={failureRef} tabIndex={-1} severity="error" icon={<ErrorOutlineIcon />} role="alert">
          {failure.message}
        </Alert>
      )}
      {done && stateOfThisTenant && (
        <Alert severity="success" icon={<CheckCircleOutlineIcon />} role="status">
          {TRANSITION_DONE[done]}
        </Alert>
      )}

      <TextField
        id="tenant-lifecycle-tenant-id"
        label={T.tenantIdLabel}
        helperText={tenantId !== '' && !validTenant ? T.tenantIdInvalid : T.tenantIdHelp}
        error={tenantId !== '' && !validTenant}
        value={tenantId}
        onChange={(event) => {
          setTenantId(event.target.value);
          setDone(null);
          setFailure(null);
        }}
        disabled={busy}
        sx={{ maxWidth: 480 }}
      />

      {validTenant && (
        <Paper variant="outlined" component="section" aria-label={T.currentState} sx={{ p: 2, display: 'grid', gap: 1.5 }}>
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
            {T.currentState}
          </Typography>
          {stateOfThisTenant ? (
            <>
              <Typography variant="body1">{T.stateValue(stateOfThisTenant.to_state)}</Typography>
              <Typography variant="body2" color="text.secondary">
                {T.lastChange(formatInstant(stateOfThisTenant.effective_at))}
              </Typography>
            </>
          ) : (
            <Typography variant="body2">{T.statePending}</Typography>
          )}
          {transitions.length === 0 ? (
            <Typography variant="body2">{T.noTransitions}</Typography>
          ) : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {transitions.map((next) => (
                <Button
                  key={next}
                  variant="outlined"
                  onClick={() => open(next)}
                  disabled={busy || !isOnline}
                  sx={{ minHeight: 48 }}
                >
                  {TRANSITION_LABEL[next]}
                </Button>
              ))}
            </Box>
          )}
        </Paper>
      )}

      <TenantLifecycleDialog
        transition={transition}
        values={values}
        busy={busy}
        onChange={setValues}
        onConfirm={() => void confirm()}
        onCancel={() => setTransition(null)}
      />
    </Box>
  );
}
