/**
 * features/feature-09 FR-012 (BP-COMMS-PREFERENCE-001), Screen Requirements
 * "Preferences". Staff/admin portal surface at
 * /communication/preferences?person=<guardian id>. One row per channel and
 * purpose; required notices are read-only; each change shows the effective time
 * the backend fixed and what will be suppressed, including queued messages.
 * Withdrawal and re-subscription go only through the backend, which decides
 * ownership and capability. Guardian/student/payer use is out of scope (LB-08).
 */

import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { errorCode, isDenied, newIntentId } from '@/lib/api/comm-safety';
import {
  type CommPreference,
  fetchPreferences,
  NOT_SWITCHABLE_PURPOSES,
  PREFERENCE_CHANNELS,
  PREFERENCE_PURPOSES,
  type PreferenceChannel,
  type PreferencePurpose,
  type PreferenceState,
  preferenceKey,
  setPreference,
  suppressionStatement,
} from '@/lib/api/comm-preferences';
import { useCommCapabilities, useOnline } from '@/components/communication-safety/hooks';
import {
  DeniedState,
  EmptyState,
  LoadingState,
  OfflineBanner,
  UncheckedState,
} from '@/components/communication-safety/SafetyStates';
import { PreferenceRow } from './PreferenceRow';
import {
  PREFERENCE_DENIED_CODES,
  PREFERENCE_RENEW_CODES,
  preferenceErrorMessage,
  preferenceSaveErrorMessage,
} from './preferenceErrors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Attempt {
  key: string;
  state: PreferenceState;
  intentId: string;
}

function isRefused(error: unknown): boolean {
  const code = errorCode(error);
  return isDenied(error) || (code !== null && PREFERENCE_DENIED_CODES.has(code));
}

export default function CommunicationPreferencesPage() {
  const [params] = useSearchParams();
  const rawPerson = params.get('person');
  const personRef = rawPerson && UUID_RE.test(rawPerson) ? rawPerson : null;
  const caps = useCommCapabilities();
  const online = useOnline();
  const queryClient = useQueryClient();
  const canSet = caps.has('communication.preference.set');
  const attempt = useRef<Attempt | null>(null);
  const [saved, setSaved] = useState<CommPreference | null>(null);

  const queryKey = ['comm-preferences', personRef];
  const query = useQuery({
    queryKey,
    queryFn: () => fetchPreferences(personRef as string),
    enabled: !!personRef && canSet && online,
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: setPreference,
    onSuccess: (result) => {
      attempt.current = null;
      setSaved(result);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code && PREFERENCE_RENEW_CODES.has(code)) attempt.current = null;
    },
  });

  const change = (purpose: PreferencePurpose, channel: PreferenceChannel, state: PreferenceState) => {
    if (!personRef) return;
    const key = preferenceKey(purpose, channel);
    // Reuse the intent only when the user retries the same failed choice.
    const prior = attempt.current;
    const intentId = prior && prior.key === key && prior.state === state ? prior.intentId : newIntentId();
    attempt.current = { key, state, intentId };
    setSaved(null);
    mutation.mutate({ intent_id: intentId, person_ref: personRef, purpose, channel, state });
  };

  if (caps.isLoading) return <LoadingState label="Checking your access…" />;
  if (!canSet || !caps.organizationId) {
    return (
      <Box sx={{ p: 3 }}>
        {caps.unchecked('communication.preference.set') ? <UncheckedState onRetry={caps.retry} /> : <DeniedState />}
      </Box>
    );
  }

  const byKey = new Map((query.data?.items ?? []).map((p) => [preferenceKey(p.purpose, p.channel), p]));

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 840 }}>
      <Typography component="h1" variant="h5" sx={{ mb: 1 }}>
        Contact preferences
      </Typography>
      <Alert severity="info" icon={<InfoOutlinedIcon aria-hidden="true" />} sx={{ mb: 2 }}>
        Choose which messages this person receives, by purpose and channel. Some notices are required
        by law or school policy, such as emergency alerts; they are shown here but cannot be switched off.
        Switching a message off also stops messages that are already waiting to be sent.
      </Alert>
      {!online ? (
        <OfflineBanner />
      ) : !personRef ? (
        <Alert severity="info" role="status">
          Open this page from a person’s record to see their contact preferences.
        </Alert>
      ) : query.isLoading ? (
        <LoadingState label="Loading preferences…" />
      ) : query.error ? (
        isRefused(query.error) ? (
          <DeniedState message={preferenceErrorMessage(query.error)} />
        ) : (
          <Alert severity="error" role="alert">
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
              Preferences unavailable
            </Typography>
            {preferenceErrorMessage(query.error)}
          </Alert>
        )
      ) : (
        <>
          {byKey.size === 0 && (
            <EmptyState message="No choices made yet. Messages are sent unless they are switched off below." />
          )}
          <Paper variant="outlined" sx={{ px: 2 }}>
            <Box component="ul" aria-label="Preferences by purpose and channel" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {PREFERENCE_PURPOSES.flatMap((purpose) =>
                PREFERENCE_CHANNELS.map((channel) => (
                  <PreferenceRow
                    key={preferenceKey(purpose, channel)}
                    purpose={purpose}
                    channel={channel}
                    current={byKey.get(preferenceKey(purpose, channel))}
                    switchable={!NOT_SWITCHABLE_PURPOSES.has(purpose)}
                    enabled={online && !mutation.isPending}
                    onChange={(state) => change(purpose, channel, state)}
                  />
                )),
              )}
            </Box>
          </Paper>
          <Box aria-live="polite" sx={{ mt: 2 }}>
            {mutation.isPending && <LoadingState label="Saving your change…" />}
            {saved && (
              <Alert severity="success" role="status" icon={<CheckCircleIcon aria-hidden="true" />}>
                <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Change saved. In effect from {new Date(saved.effective_at).toLocaleString()}.
                </Typography>
                {suppressionStatement(saved)}
              </Alert>
            )}
            {mutation.error && !mutation.isPending && (
              <Alert severity="error" role="alert">
                {preferenceSaveErrorMessage(mutation.error)}
              </Alert>
            )}
          </Box>
        </>
      )}
    </Box>
  );
}
