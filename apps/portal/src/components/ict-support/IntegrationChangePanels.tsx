/**
 * Integration change panels (spec Screen Requirements: integration change).
 *
 * Rendered only for holders of the separate `ict.integration.propose` or
 * `ict.integration.review` capability (presentation only; ordinary helpdesk
 * access never sees them, and the server refuses it anyway). There is no
 * apply control: O-20-1 decided that no product route configures a provider,
 * so the configuration effect is unreachable from the portal.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useIctCapabilities, useIctServices, useProposeIctIntegrationChange } from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ICT_CAPABILITIES, ICT_LIMITS } from './ict-types';
import { useIctIntent } from './ict-intent';
import { classifyIctError, classifyIctWriteError, isIctIndeterminate, type IctErrorInfo } from './ict-errors';
import { IctErrorAlert, IctLoadMore } from './IctViewStates';
import { ICT_TARGET_SX } from './IctViewStates.helpers';
import { IntegrationReviewPanel } from './IntegrationReviewPanel';

interface Draft { service_id: string; provider_account_ref: string; environment: string; configuration_ref: string }
const EMPTY: Draft = { service_id: '', provider_account_ref: '', environment: '', configuration_ref: '' };

/** Opaque references only: up to 128 letters, digits, dots, colons, dashes or underscores. */
function refError(value: string, missing: string): string | undefined {
  if (!value.trim()) return missing;
  if (!ICT_LIMITS.opaqueRefPattern.test(value.trim())) {
    return 'Use up to 128 letters, digits, dots, colons, dashes or underscores. Never a password, key or link.';
  }
  return undefined;
}

/** Only a successful read may say there are no records (INV-TRUTH-001). */
function servicePickerHint(services: ReturnType<typeof useIctServices>): string | undefined {
  if (services.isLoading) return 'Loading service dependencies';
  if (services.error) return 'Could not load. Try again.';
  return services.rows.length === 0 ? 'No service records are available to you.' : undefined;
}

function ProposePanel() {
  const online = useOnlineStatus();
  const services = useIctServices();
  const propose = useProposeIctIntegrationChange();
  const intent = useIctIntent();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [failure, setFailure] = useState<IctErrorInfo | null>(null);
  const [saved, setSaved] = useState(false);

  const errors: Partial<Record<keyof Draft, string>> = {
    service_id: draft.service_id ? undefined : 'Choose the service.',
    provider_account_ref: refError(draft.provider_account_ref, 'Enter the provider account reference.'),
    environment: refError(draft.environment, 'Enter the environment.'),
    configuration_ref: refError(draft.configuration_ref, 'Enter the approved configuration reference.'),
  };
  const hasErrors = Object.values(errors).some(Boolean);
  const locked = failure !== null && isIctIndeterminate(failure.kind);
  const err = (k: keyof Draft) => (touched ? errors[k] : undefined) ?? failure?.fieldErrors[k];
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => { setSaved(false); setDraft({ ...draft, [k]: e.target.value }); };

  const submit = () => {
    setTouched(true);
    if (hasErrors || !online) return;
    const intentId = intent.get();
    setFailure(null);
    propose.mutate(
      {
        intentId,
        input: {
          service_id: draft.service_id,
          provider_account_ref: draft.provider_account_ref.trim(),
          environment: draft.environment.trim(),
          configuration_ref: draft.configuration_ref.trim(),
        },
      },
      {
        onSuccess: () => { intent.reset(); setDraft(EMPTY); setTouched(false); setSaved(true); },
        onError: (error) => {
          const info = classifyIctWriteError(error);
          if (!isIctIndeterminate(info.kind)) intent.reset();
          setFailure(info);
        },
      },
    );
  };

  return (
    <Box component="form" noValidate aria-labelledby="ict-propose-heading"
      onSubmit={(e) => { e.preventDefault(); submit(); }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="ict-propose-heading" component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Propose a configuration change
      </Typography>
      <TextField select label="Service" required value={draft.service_id} onChange={set('service_id')} disabled={locked}
        error={!!err('service_id')} helperText={err('service_id') ?? servicePickerHint(services)}>
        {services.rows.map((s) => <MenuItem key={s.id} value={s.id} sx={{ minHeight: 48 }}>{s.name}</MenuItem>)}
      </TextField>
      {services.error && <IctErrorAlert info={classifyIctError(services.error)} onRetry={() => void services.refetch()} />}
      <IctLoadMore hasNextPage={services.hasNextPage} isFetchingNextPage={services.isFetchingNextPage}
        fetchNextPage={services.fetchNextPage} label="service records" />
      <TextField label="Provider account reference" required value={draft.provider_account_ref} onChange={set('provider_account_ref')}
        disabled={locked} error={!!err('provider_account_ref')}
        helperText={err('provider_account_ref') ?? 'A reference only. Never a password, key or token.'} />
      <TextField label="Environment" required value={draft.environment} onChange={set('environment')} disabled={locked}
        error={!!err('environment')} helperText={err('environment')} />
      <TextField label="Approved configuration reference" required value={draft.configuration_ref} onChange={set('configuration_ref')}
        disabled={locked} error={!!err('configuration_ref')}
        helperText={err('configuration_ref') ?? 'A reference to the approved configuration, not the configuration itself.'} />
      {saved && <Alert severity="success" role="status">Proposal recorded. Someone other than you must review it.</Alert>}
      {failure && <IctErrorAlert info={failure} onRetry={locked ? submit : undefined} retryLabel="Retry same request" />}
      <Box>
        <Button type="submit" variant="contained" disabled={propose.isPending || !online} sx={ICT_TARGET_SX}>
          {propose.isPending ? 'Sending' : 'Propose change'}
        </Button>
      </Box>
    </Box>
  );
}

export function IntegrationChangePanels() {
  const caps = useIctCapabilities();
  const canPropose = caps.has(ICT_CAPABILITIES.integrationPropose);
  const canReview = caps.has(ICT_CAPABILITIES.integrationReview);
  if (!canPropose && !canReview) return null;
  return (
    <Box component="section" aria-labelledby="ict-integration-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography id="ict-integration-heading" component="h2" variant="h6">Integration changes</Typography>
      <Alert severity="info">
        Recording or reviewing a change here does not apply it. Provider accounts and keys are managed outside BrightPath.
      </Alert>
      {canPropose && <ProposePanel />}
      {canReview && <IntegrationReviewPanel />}
    </Box>
  );
}
