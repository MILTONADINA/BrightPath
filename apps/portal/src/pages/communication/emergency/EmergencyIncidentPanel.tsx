/**
 * features/feature-09 US-09.3. Steps on one incident: second-person confirm or
 * a recorded exception, escalate with the manual fallback list, cancel and
 * close. A step renders only when the caller holds its capability and, when
 * the state is known, the state allows it. The backend rechecks both.
 */

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import {
  ESCALATE_MAX_RECIPIENTS,
  EXCEPTION_REASON_MIN,
  allowedEmergencyActions,
  cancelIncident,
  closeIncident,
  confirmIncident,
  escalateIncident,
  recordConfirmationException,
  type EmergencyStep,
} from '@/lib/api/comm-emergency';
import type { CommCapability } from '@/lib/api/comm-safety';
import { EmergencyStepForm } from './EmergencyStepForm';
import { EMERGENCY_CANCEL_COPY, STATE_LABELS } from './emergencyTheme';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRecipients(raw: string): string[] {
  return Array.from(new Set(raw.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean)));
}

function recipientsError(raw: string): string | null {
  const list = parseRecipients(raw);
  if (list.length === 0) return 'Add at least one recipient.';
  if (list.length > ESCALATE_MAX_RECIPIENTS) return `Add at most ${ESCALATE_MAX_RECIPIENTS} recipients per alert.`;
  return list.every((r) => UUID_RE.test(r)) ? null : 'Each recipient must be a person reference (an ID).';
}

export interface EmergencyIncidentPanelProps {
  incidentId: string;
  organizationId: string;
  /** Null when the incident was opened by reference and its state is unknown. */
  state: string | null;
  has: (capability: CommCapability) => boolean;
  online: boolean;
  onStep: (step: EmergencyStep) => void;
  lastRecipients: string[];
  onEscalated: (recipients: string[]) => void;
}

export function EmergencyIncidentPanel(props: EmergencyIncidentPanelProps) {
  const { incidentId, organizationId, state, has, online, onStep } = props;
  const allowed = state ? allowedEmergencyActions(state) : null;
  const can = (action: string, capability: CommCapability) =>
    has(capability) && (allowed === null || allowed.has(action));
  const scoped = (intentId: string) => ({ intent_id: intentId, organization_id: organizationId });
  const disabled = !online;

  return (
    <Box component="section" aria-labelledby="incident-title">
      <Typography id="incident-title" component="h2" variant="h6" sx={{ mb: 1 }}>
        Incident <bdi>{incidentId}</bdi>
      </Typography>
      <Chip
        color={state === 'cancelled' || state === 'closed' ? 'default' : 'error'}
        label={state ? STATE_LABELS[state] ?? state : 'State not loaded'}
        sx={{ mb: 2 }}
      />
      {state === 'cancelled' && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          {EMERGENCY_CANCEL_COPY}
        </Alert>
      )}
      {props.lastRecipients.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          <Typography variant="subtitle2" component="h3">
            Manual fallback list
          </Typography>
          <Typography variant="body2">
            Reach anyone below who does not acknowledge, using the manual fallback you named.
          </Typography>
          <List dense>
            {props.lastRecipients.map((r) => (
              <ListItem key={r} disableGutters>
                <bdi>{r}</bdi>
              </ListItem>
            ))}
          </List>
        </Alert>
      )}
      {can('confirm', 'communication.emergency.confirm') && (
        <EmergencyStepForm
          heading="Confirm as a second person"
          description="You must be a different person from the one who started this alert."
          fields={[]}
          submitLabel="Confirm alert"
          disabled={disabled}
          submit={(id) => confirmIncident(incidentId, scoped(id))}
          onDone={onStep}
        />
      )}
      {can('exception', 'communication.emergency.exception') && (
        <EmergencyStepForm
          heading="Record a confirmation exception"
          description="Use only when no second person can confirm in time. The reason is kept and reviewed afterwards."
          fields={[
            {
              name: 'reason',
              label: 'Why no second person could confirm',
              help: `At least ${EXCEPTION_REASON_MIN} characters.`,
              minLength: EXCEPTION_REASON_MIN,
              maxLength: 1000,
              multiline: true,
            },
          ]}
          submitLabel="Record exception"
          disabled={disabled}
          submit={(id, v) => recordConfirmationException(incidentId, { ...scoped(id), reason: v.reason })}
          onDone={onStep}
        />
      )}
      {can('escalate', 'communication.emergency.escalate') && (
        <EmergencyStepForm
          heading="Send the alert"
          description="Name each recipient. Name the rehearsed manual fallback for anyone who cannot be reached."
          fields={[
            {
              name: 'recipients',
              label: 'Recipients',
              help: 'One person reference per line.',
              maxLength: 4000,
              multiline: true,
              validate: recipientsError,
            },
            {
              name: 'fallback',
              label: 'Manual fallback',
              help: 'For example the phone tree or runner plan reference.',
              maxLength: 200,
            },
          ]}
          submitLabel="Send alert"
          danger
          disabled={disabled}
          submit={(id, v) => {
            const recipients = parseRecipients(v.recipients);
            return escalateIncident(incidentId, {
              ...scoped(id),
              recipient_ids: recipients,
              manual_fallback_ref: v.fallback,
            }).then((step) => {
              props.onEscalated(recipients);
              return step;
            });
          }}
          onDone={onStep}
        />
      )}
      {can('cancel', 'communication.emergency.cancel') && (
        <EmergencyStepForm
          heading="Cancel this alert"
          description="Cancelling stops any further alerts for this incident. Say why, for example a false alarm."
          fields={[{ name: 'reason', label: 'Reason for cancelling', help: 'Kept with the incident.', maxLength: 1000, multiline: true }]}
          submitLabel="Cancel alert"
          danger
          disabled={disabled}
          submit={(id, v) => cancelIncident(incidentId, { ...scoped(id), reason: v.reason })}
          onDone={onStep}
        />
      )}
      {can('close', 'communication.emergency.close') && (
        <EmergencyStepForm
          heading="Close the incident"
          description="Close only with a reference to the after-action review."
          fields={[{ name: 'ref', label: 'After-action review reference', help: 'Reference to the review record.', maxLength: 200 }]}
          submitLabel="Close incident"
          disabled={disabled}
          submit={(id, v) => closeIncident(incidentId, { ...scoped(id), after_action_ref: v.ref })}
          onDone={onStep}
        />
      )}
    </Box>
  );
}
