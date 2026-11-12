/**
 * Shared pieces of the feature 48 operator view: the per-tab consent
 * indicator (FR-009), the truthful "list not available" state, the 48 px
 * capability-gated action button and the context every tab receives.
 */
import { createContext, useContext, type ReactNode } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button, { type ButtonProps } from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import PrivacyTipOutlinedIcon from '@mui/icons-material/PrivacyTipOutlined';
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined';

import type {
  AlumniEventOpsCapability,
  AlumniEventOpsCapabilitySet,
  AlumniEventOpsOperation,
} from './capabilities';

export interface AlumniEventOpsContextValue {
  eventId: string;
  organizationId: string;
  eventVersion: number;
  capabilities: AlumniEventOpsCapabilitySet;
  disabledOps: ReadonlySet<AlumniEventOpsOperation>;
  markDisabled: (op: AlumniEventOpsOperation) => void;
}

const AlumniEventOpsContext = createContext<AlumniEventOpsContextValue | null>(null);

export const AlumniEventOpsProvider = AlumniEventOpsContext.Provider;

export function useAlumniEventOpsContext(): AlumniEventOpsContextValue {
  const value = useContext(AlumniEventOpsContext);
  if (!value) throw new Error('Alumni event operations context is missing.');
  return value;
}

/** True only when the capability is held AND the release has not answered disabled. */
export function useOpAllowed(capability: AlumniEventOpsCapability, op: AlumniEventOpsOperation): boolean {
  const { capabilities, disabledOps } = useAlumniEventOpsContext();
  return capabilities.has(capability) && !disabledOps.has(op);
}

export const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

export function OpsButton(props: ButtonProps) {
  const { sx, ...rest } = props;
  return <Button variant="outlined" {...rest} sx={{ ...TARGET_SX, ...(sx as object) }} />;
}

const CONSENT_TEXT = {
  media:
    'Media consent is separate. Attending or checking in never permits publishing anyone’s photo or details; the server re-checks each identifiable person’s current media consent when you publish.',
  feedback:
    'Feedback consent is separate. Attending never permits collecting feedback; only a participant with the exact current feedback grant can submit, once.',
  thanks:
    'Messaging consent is separate. Attending never permits sending a message; the server re-checks the recipient’s current consent at dispatch.',
} as const;

export type ConsentPurpose = keyof typeof CONSENT_TEXT;

/** FR-009: each disclosure tab states its own consent rule; attendance implies none. */
export function ConsentIndicator({ purpose }: { purpose: ConsentPurpose }) {
  return (
    <Alert
      severity="info"
      icon={<PrivacyTipOutlinedIcon fontSize="inherit" />}
      data-testid={`consent-indicator-${purpose}`}
      sx={{ mb: 2 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 0.5 }}>
        <Chip size="small" label={`${purpose} consent: checked by the server`} />
        <Chip size="small" variant="outlined" label="Not granted by attendance" />
      </Box>
      {CONSENT_TEXT[purpose]}
    </Alert>
  );
}

/**
 * Truthful empty state: no read projection exists for this list in this
 * release, so the view shows only outcomes returned by this session's actions.
 */
export function ListNotAvailable({ what, children }: { what: string; children?: ReactNode }) {
  // TODO(OQ-48-PORTAL-READS): no GET projection for this list is defined in
  // the feature 48 API Requirements; do not invent one.
  return (
    <Alert severity="info" icon={<ViewListOutlinedIcon fontSize="inherit" />} role="status" sx={{ my: 1 }}>
      A saved list of {what} is not available in this release. Only results of actions taken in this session are
      shown, and they are not kept after you leave the page.
      {children}
    </Alert>
  );
}

export function NoActionsHeld({ area }: { area: string }) {
  return (
    <Alert severity="info" role="status" sx={{ my: 1 }}>
      No {area} actions are available to you for this event.
    </Alert>
  );
}
