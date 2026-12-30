/**
 * Feature 48 US-48.1 (FR-001 / FR-002): Graduation outcome panel (staff).
 *
 * Graduation creates at most a private eligibility record; there is NO alumni
 * profile list here and none is created by inviting. The only action is
 * issuing an invitation to an already verified destination through
 * POST /alumni/invitations (Idempotency-Key header + body intent_id).
 *
 * TODO(feature-48 open question): the spec asks this panel to show
 * "Eligible (private)" counts and invitation states, but the backend exposes no
 * GET read projection for either and the spec defines none. Until one is
 * specified, the panel states truthfully that the counts are not available in
 * this release; it never shows a zero that could be read as "no graduates".
 */

import { useId } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  isAbsentOutcome,
  issueAlumniInvitation,
  type AlumniInvitationResult,
} from '@/lib/api/alumni-onboarding';
import { AlumniOutcomeAlert, AlumniSuccessAlert } from './fund-allocation/AlumniOutcomeAlert';
import { TOUCH_TARGET_SX } from './fund-allocation/AlumniOutcomeAlert.helpers';
import { useAlumniMutation } from './fund-allocation/useAlumniMutation';

/** A private eligibility record the caller already holds (never a profile). */
export interface AlumniEligibilitySelection {
  eligibilityId: string;
  /** Reference to an already verified destination; never a raw address. */
  destinationRef: string;
}

export interface AlumniEligibilityPanelProps {
  /** Selected eligibility; absent while no eligibility read exists. */
  eligibility?: AlumniEligibilitySelection | null;
  onInvitationIssued?: (invitation: AlumniInvitationResult) => void;
}

const INVITATION_CODE_MESSAGES: Record<string, string> = {
  'ALUMNI.ELIGIBILITY.PURPOSE_MISSING':
    'No approved alumni purpose and legal basis exist for this graduate, so no invitation was created.',
  'ALUMNI.INVITATION.DESTINATION_UNVERIFIED':
    'The destination is not verified, so no invitation was created and nothing was disclosed to it.',
  'ALUMNI.PROVIDER.UNADMITTED':
    'No approved delivery channel is available in this release, so no invitation was created.',
  'ALUMNI.VERSION.STALE': 'This eligibility changed after you opened it. Reload and decide again. Nothing was saved.',
  'ALUMNI.INTENT.REUSED': 'This request id was already used with different details. Nothing new was saved.',
};

/** expires_at is a timestamptz instant; show it with its time zone. */
function formatInstant(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'an unreported time';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  }).format(date);
}

export default function AlumniEligibilityPanel({ eligibility = null, onInvitationIssued }: AlumniEligibilityPanelProps) {
  const headingId = useId();
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const online = useOnlineStatus();
  const mutation = useAlumniMutation<AlumniEligibilitySelection, AlumniInvitationResult>((payload, identity) =>
    issueAlumniInvitation(
      { organizationId: organizationId ?? '', eligibilityId: payload.eligibilityId, destinationRef: payload.destinationRef },
      identity,
    ).then((invitation) => {
      onInvitationIssued?.(invitation);
      return invitation;
    }),
  );
  const { state } = mutation;
  const absent = state.phase === 'failed' && isAbsentOutcome(state.outcome);
  const locked = state.phase === 'sending' || (state.phase === 'failed' && state.outcome.kind === 'indeterminate');

  return (
    <Card component="section" aria-labelledby={headingId}>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography id={headingId} variant="h6" component="h2">
          Graduation outcome
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Chip icon={<LockOutlinedIcon />} label="Eligible (private)" variant="outlined" />
          <Typography variant="body2" color="text.secondary">
            Graduates are not listed or searchable. A profile exists only if a graduate accepts and chooses to publish.
          </Typography>
        </Box>
        <Alert severity="info" icon={<InfoOutlinedIcon />} role="status">
          Eligibility counts and invitation states are not available in this release.
        </Alert>

        {!online ? (
          <Alert severity="warning" icon={<CloudOffIcon />} role="status">
            You are offline. Issuing an invitation needs a connection; nothing is saved on this device.
          </Alert>
        ) : null}

        {!organizationId ? (
          <Alert severity="info" icon={<InfoOutlinedIcon />} role="status">
            Your school could not be determined, so invitations cannot be issued.
          </Alert>
        ) : !eligibility ? (
          <Typography variant="body2" color="text.secondary">
            No eligibility record is selected, so there is no invitation to issue.
          </Typography>
        ) : state.phase === 'done' ? (
          <AlumniSuccessAlert title="Invitation issued">
            Sent to the verified destination. It can be used until{' '}
            {formatInstant(state.result.expires_at)}. Ignoring or declining it creates no profile.
          </AlumniSuccessAlert>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {state.phase === 'failed' ? (
              <AlumniOutcomeAlert
                outcome={state.outcome}
                codeMessages={INVITATION_CODE_MESSAGES}
                onReconcile={() => void mutation.reconcile()}
              />
            ) : null}
            {absent ? null : (
              <Box>
                <Button
                  variant="contained"
                  disabled={locked}
                  onClick={() => void mutation.submit(eligibility)}
                  sx={TOUCH_TARGET_SX}
                >
                  {state.phase === 'sending' ? 'Issuing invitation…' : 'Issue invitation'}
                </Button>
              </Box>
            )}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
