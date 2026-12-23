/**
 * Provisioning status (feature 14, US-14.4 / FR-013: BP-TENANT-PROVISION-001).
 *
 * The operator sends one provisioning request or looks one up by reference.
 * One intent id is the `Idempotency-Key` and the body `intent_id`; Retry
 * resends the same intent with the same details, so a lost response or a
 * double click resolves the same aggregate instead of a second school. States:
 * loading, empty, error, denied, offline ("Online required").
 */
import { useEffect, useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { useNetworkStatus } from '@/hooks/useOffline';
import { useStepUp } from '@/components/web-session/useStepUp';
import { provisioningStepUpBinding } from '@/lib/web-session/provisioning-step-up-binding';
import {
  UUID_PATTERN,
  getProvisioningIntent,
  provisionTenant,
  type ProvisionResultView,
  type ProvisionTenantRequest,
} from '@/lib/api/platform-tenant-lifecycle';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import { COPY, classifyFailure, type LifecycleFailure } from './tenant-lifecycle-copy';
import {
  ProvisioningRequestForm,
  type ProvisioningFormValues,
} from './ProvisioningRequestForm';
import { EMPTY_PROVISIONING_FORM } from './ProvisioningRequestForm.helpers';
import { ProvisioningStatusCard, type ProvisioningStatusCardProps } from './ProvisioningStatusCard';

const BLOCKING: readonly LifecycleFailure['kind'][] = ['denied', 'session'];

function requestFrom(values: ProvisioningFormValues, intentId: string): ProvisionTenantRequest {
  return {
    owner_contact_email: values.ownerContactEmail.trim(),
    country_code: values.countryCode,
    institution_type: values.institutionType,
    institution_name: values.institutionName.trim(),
    legal_ack: values.legalAck,
    topology: 'STANDALONE',
    intent_id: intentId,
  };
}

type CommittedLinks = ProvisioningStatusCardProps['committedLinks'];

export function ProvisioningStatusPanel({ committedLinks }: { committedLinks?: CommittedLinks }) {
  const T = COPY.provisioning;
  const { isOnline } = useNetworkStatus();
  const { runWithStepUp } = useStepUp();
  const [values, setValues] = useState<ProvisioningFormValues>(EMPTY_PROVISIONING_FORM);
  const [lookup, setLookup] = useState('');
  const [result, setResult] = useState<ProvisionResultView | null>(null);
  const [busy, setBusy] = useState<'sending' | 'loading' | null>(null);
  const [failure, setFailure] = useState<LifecycleFailure | null>(null);
  /** Request last sent; Retry resends exactly this. Null after a look-up (details unknown). */
  const [sent, setSent] = useState<ProvisionTenantRequest | null>(null);
  const submittedValues = useRef(values);
  const markSaved = useUnsavedDraft(values, busy === 'sending');
  const markLookupSaved = useUnsavedDraft(lookup, busy === 'loading');
  const leave = useGuardedLeave();
  const intent = useRef<IntentSlot | null>(null);
  /** Intent adopted from a look-up; the next send with re-entered details resumes it. */
  const adopted = useRef<string | null>(null);
  const failureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (failure) failureRef.current?.focus();
  }, [failure]);

  const fail = (error: unknown) => {
    const classified = classifyFailure(error, 'provisioning');
    setFailure(!isOnline && classified.kind === 'unconfirmed' ? { ...classified, message: COPY.offline } : classified);
  };

  const send = async (request: ProvisionTenantRequest) => {
    if (!isOnline) {
      setFailure({ kind: 'unconfirmed', message: COPY.offline, code: null });
      return;
    }
    setBusy('sending');
    setFailure(null);
    setSent(request);
    try {
      // Provisioning needs a step-up bound to this exact request (ADR-007
      // Amendment 4 point 7): the dialog sends the request's own digests.
      const binding = await provisioningStepUpBinding(request);
      const receipt = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () => provisionTenant(request), binding);
      setResult(receipt);
      if (receipt.state === 'COMMITTED') markSaved(submittedValues.current);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const submitForm = () => {
    submittedValues.current = values;
    const digest = JSON.stringify(requestFrom(values, ''));
    // An abandoned intent cannot be resumed; any further send needs a new one.
    if (result?.state === 'ABANDONED') {
      intent.current = null;
      adopted.current = null;
    }
    if (adopted.current) {
      intent.current = { intentId: adopted.current, digest };
      adopted.current = null;
    } else {
      intent.current = intentFor(intent.current, digest);
    }
    void send(requestFrom(values, intent.current.intentId));
  };

  const readStatus = async (intentId: string) => {
    if (!isOnline) {
      setFailure({ kind: 'unconfirmed', message: COPY.offline, code: null });
      return;
    }
    setBusy('loading');
    setFailure(null);
    try {
      const receipt = await getProvisioningIntent(intentId);
      setResult(receipt);
      markLookupSaved(lookup);
      if (receipt.state === 'COMMITTED' && sent?.intent_id === intentId) markSaved(submittedValues.current);
    } catch (error) {
      setResult(null);
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const lookUp = () => {
    const intentId = lookup.trim();
    if (!UUID_PATTERN.test(intentId)) return;
    if (intent.current?.intentId !== intentId) {
      intent.current = null;
      adopted.current = intentId;
      setSent(null);
    }
    void readStatus(intentId);
  };

  const startNew = () => {
    intent.current = null;
    adopted.current = null;
    setSent(null);
    setResult(null);
    setFailure(null);
    setValues(EMPTY_PROVISIONING_FORM);
  };

  if (failure && BLOCKING.includes(failure.kind)) {
    return (
      <Alert severity="warning" icon={<BlockOutlinedIcon />} role="alert">
        {failure.message}
      </Alert>
    );
  }

  const currentIntent = sent?.intent_id ?? adopted.current ?? intent.current?.intentId ?? null;

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      {!isOnline && (
        <Alert severity="warning" icon={<CloudOffOutlinedIcon />} role="status">
          {COPY.onlineRequired}
        </Alert>
      )}
      {failure && (
        <Alert
          ref={failureRef}
          tabIndex={-1}
          severity="error"
          icon={<ErrorOutlineIcon />}
          role="alert"
          action={
            failure.kind === 'unconfirmed' && sent ? (
              <Button onClick={() => void send(sent)} disabled={busy !== null} sx={{ minHeight: 48 }}>
                {T.retry}
              </Button>
            ) : undefined
          }
        >
          {failure.message}
        </Alert>
      )}
      {busy && (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <CircularProgress size={20} aria-hidden />
          <Typography variant="body2">{busy === 'sending' ? T.sending : T.loading}</Typography>
        </Box>
      )}

      {result && currentIntent ? (
        <ProvisioningStatusCard
          committedLinks={committedLinks}
          intentId={currentIntent}
          result={result}
          canRetry={sent !== null && isOnline}
          busy={busy !== null}
          onRetry={() => sent && void send(sent)}
          onRefresh={() => void readStatus(currentIntent)}
          onStartNew={() => { void leave(async () => { startNew(); markSaved(EMPTY_PROVISIONING_FORM); }); }}
        />
      ) : (
        !busy && !failure && <Typography variant="body2">{T.empty}</Typography>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'flex-start' }}>
        <TextField
          id="provision-lookup"
          label={T.lookupLabel}
          helperText={T.lookupHelp}
          value={lookup}
          onChange={(event) => setLookup(event.target.value)}
          disabled={busy !== null || !isOnline}
          sx={{ minWidth: 320 }}
        />
        <Button
          variant="outlined"
          onClick={() => {
            if (JSON.stringify(values) === JSON.stringify(EMPTY_PROVISIONING_FORM)) lookUp();
            else void leave(async () => lookUp());
          }}
          disabled={busy !== null || !isOnline || !UUID_PATTERN.test(lookup.trim())}
          sx={{ minHeight: 56 }}
        >
          {T.lookup}
        </Button>
      </Box>

      {result?.state !== 'COMMITTED' && (
        <ProvisioningRequestForm
          values={values}
          disabled={busy !== null || !isOnline}
          onChange={setValues}
          onSubmit={submitForm}
        />
      )}
    </Box>
  );
}
