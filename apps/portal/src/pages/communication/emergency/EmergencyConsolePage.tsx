/**
 * features/feature-09 US-09.3. Emergency console at /communication/emergency:
 * a separate route with a distinct visual identity. No ordinary compose path
 * links here. The whole workflow stays disabled until a release profile admits
 * it; authority is a named school grant read from the capability projection
 * (FR-024.a), and without one this page shows the denied state. Online only.
 */

import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { type EmergencyStep, initiateIncident } from '@/lib/api/comm-emergency';
import type { CommCapability } from '@/lib/api/comm-safety';
import { useCommCapabilities, useOnline } from '@/components/communication-safety/hooks';
import {
  DeniedState,
  GrantReadFailure,
  LoadingState,
  OfflineBanner,
} from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';
import { EmergencyIncidentPanel } from './EmergencyIncidentPanel';
import { EmergencyStepForm } from './EmergencyStepForm';
import { EMERGENCY_BAND } from './emergencyTheme';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EMERGENCY_CAPS: readonly CommCapability[] = [
  'communication.emergency.initiate',
  'communication.emergency.confirm',
  'communication.emergency.exception',
  'communication.emergency.escalate',
  'communication.emergency.cancel',
  'communication.emergency.close',
];

interface Active {
  id: string;
  state: string | null;
}

export default function EmergencyConsolePage() {
  const caps = useCommCapabilities({ namedOnly: true });
  const online = useOnline();
  const [active, setActive] = useState<Active | null>(null);
  const [openRef, setOpenRef] = useState('');
  const [recipients, setRecipients] = useState<string[]>([]);
  const orgId = caps.organizationId;
  const anyAuthority = EMERGENCY_CAPS.some((c) => caps.has(c));
  const stepCaps = EMERGENCY_CAPS.slice(1).some((c) => caps.has(c));

  const header = (
    <Box sx={EMERGENCY_BAND} component="header">
      <WarningAmberIcon aria-hidden="true" fontSize="large" />
      <Box>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>
          Emergency console
        </Typography>
        <Typography variant="body2">For named emergency authorities only. Every step is recorded.</Typography>
      </Box>
    </Box>
  );

  if (caps.named === 'loading') return <LoadingState label="Checking your authority…" />;
  if (caps.named !== 'ready') {
    return (
      <Box>
        {header}
        <Box sx={{ p: 3 }}>
          <GrantReadFailure status={caps.named} onRetry={caps.retryNamed} />
        </Box>
      </Box>
    );
  }
  if (!anyAuthority || !orgId) {
    return (
      <Box>
        {header}
        <Box sx={{ p: 3 }}>
          <DeniedState message="You are not a named emergency authority for this school." />
        </Box>
      </Box>
    );
  }

  const onStep = (step: EmergencyStep) => setActive({ id: step.incident_id, state: step.state });

  return (
    <Box>
      {header}
      <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 820 }}>
        {!online && <OfflineBanner />}
        {active ? (
          <>
            <EmergencyIncidentPanel
              incidentId={active.id}
              organizationId={orgId}
              state={active.state}
              has={caps.has}
              online={online}
              onStep={onStep}
              lastRecipients={recipients}
              onEscalated={setRecipients}
            />
            <Button
              onClick={() => {
                setActive(null);
                setRecipients([]);
              }}
              sx={TOUCH_TARGET}
            >
              Leave this incident
            </Button>
          </>
        ) : (
          <>
            {caps.has('communication.emergency.initiate') && (
              <EmergencyStepForm
                heading="Start an emergency alert"
                description="Starting does not send anything. A second person must confirm, or you must record why no one can."
                fields={[
                  { name: 'authority', label: 'Emergency authority', help: 'The named authority you act under.', maxLength: 200 },
                  { name: 'purpose', label: 'Purpose code', help: 'The approved emergency purpose.', maxLength: 64 },
                  { name: 'template', label: 'Approved template (optional)', help: 'Leave empty if none is approved.', maxLength: 64, optional: true },
                ]}
                submitLabel="Start alert"
                danger
                disabled={!online}
                submit={(intentId, v) =>
                  initiateIncident({
                    intent_id: intentId,
                    organization_id: orgId,
                    authority_ref: v.authority,
                    purpose_code: v.purpose,
                    ...(v.template ? { template_key: v.template } : {}),
                  })
                }
                onDone={(incident) => setActive({ id: incident.id, state: incident.state })}
              />
            )}
            {stepCaps && (
              <Box
                component="form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  if (UUID_RE.test(openRef.trim())) setActive({ id: openRef.trim(), state: null });
                }}
                sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}
              >
                <TextField
                  label="Incident reference"
                  value={openRef}
                  onChange={(e) => setOpenRef(e.target.value)}
                  helperText="To confirm, send, cancel or close an incident someone else started."
                  sx={{ flex: 1, minWidth: 260 }}
                />
                <Button type="submit" variant="outlined" disabled={!UUID_RE.test(openRef.trim())} sx={TOUCH_TARGET}>
                  Open incident
                </Button>
              </Box>
            )}
          </>
        )}
      </Box>
    </Box>
  );
}
