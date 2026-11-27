// Feature 45 staff "Relationship detail" (FR-006, US-45.4).
// Route (wired by another group): /alumni/mentorship/relationships/:id.
//
// There is NO backend read for a relationship or its check-in log in this
// release, so this screen shows only what it was handed by the review
// decision (router state) and what its own mutations return, and says that
// history is not available. Neither party's contact details or user ids are
// ever displayed. "Report a concern" is rendered in every state.

import { useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Alert, Box, Button, Divider, List, ListItem, Stack, Typography } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  toRelationshipSummary,
  type MentorshipCheckInRecord,
  type MentorshipComplaintRecord,
  type MentorshipExitRecord,
} from '@/lib/api/alumni-mentorship';
import MentorshipCheckInForm from './MentorshipCheckInForm';
import MentorshipConcernDialog from './MentorshipConcernDialog';
import MentorshipExitDialog from './MentorshipExitDialog';
import { MENTORSHIP_ERROR_TEXT, type MentorshipError } from './mentorship-errors';
import {
  OfflineNotice,
  ReleaseDisabledNotice,
} from './mentorship-ui';
import { TARGET_SX, formatDate, isUuid, useFocusReturn } from './mentorship-ui.helpers';

const STATE_TEXT: Record<string, string> = {
  ACTIVE: 'Active',
  SUSPENDED: 'Paused while safeguarding reviews a concern',
  ENDED: 'Ended',
  NOT_ACTIVE: 'Not active',
};

type DialogKind = 'concern' | 'exit' | null;

export default function MentorshipRelationshipDetail() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const online = useOnlineStatus();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focus = useFocusReturn(headingRef);
  const validId = isUuid(id) ? id : null;
  const handed = toRelationshipSummary((location.state as { relationship?: unknown } | null)?.relationship);
  const summary = handed && handed.id === validId ? handed : null;

  const [relState, setRelState] = useState<string | null>(summary?.state ?? null);
  const [releaseDisabled, setReleaseDisabled] = useState(false);
  const [notFound, setNotFound] = useState(validId === null);
  const [checkIns, setCheckIns] = useState<MentorshipCheckInRecord[]>([]);
  const [complaint, setComplaint] = useState<MentorshipComplaintRecord | null>(null);
  const [exit, setExit] = useState<MentorshipExitRecord | null>(null);
  const [dialog, setDialog] = useState<DialogKind>(null);

  const ended = relState === 'ENDED' || relState === 'NOT_ACTIVE';
  const actionsDisabled = !online || releaseDisabled || notFound || validId === null;

  const onError = (error: MentorshipError) => {
    if (error.kind === 'release-disabled') setReleaseDisabled(true);
    if (error.kind === 'not-found') setNotFound(true);
    if (error.kind === 'inactive') setRelState('NOT_ACTIVE');
  };
  const open = (kind: DialogKind) => {
    focus.remember();
    setDialog(kind);
  };
  const close = () => {
    setDialog(null);
    focus.restore();
  };

  const concernUnavailable = !online
    ? 'You are offline, so a report cannot be sent from here.'
    : releaseDisabled
      ? 'Online reporting is not available in this release.'
      : notFound || validId === null
        ? 'This relationship could not be found, so a report cannot be sent from here.'
        : null;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
        >
          <Typography ref={headingRef} tabIndex={-1} component="h1" variant="h4" sx={{ outline: 'none' }}>
            Mentorship relationship
          </Typography>
          {/* Always visible, in every state (spec Screen Requirements). */}
          <Button
            variant="contained"
            color="error"
            sx={TARGET_SX}
            onClick={() => open('concern')}
            data-testid="mentorship-report-concern"
          >
            Report a concern
          </Button>
        </Stack>
        <Typography variant="body2">
          Contact details for the mentor and the mentee are never shown here.
        </Typography>
        {!online && <OfflineNotice what="Mentorship" />}
        {releaseDisabled && <ReleaseDisabledNotice />}
        {notFound && (
          <Alert severity="error" role="alert">
            {MENTORSHIP_ERROR_TEXT['not-found']}
          </Alert>
        )}

        <Box component="section" aria-labelledby="mentorship-window-title">
          <Typography id="mentorship-window-title" component="h2" variant="h6">
            Relationship window
          </Typography>
          {summary ? (
            <Typography>
              Runs from {formatDate(summary.window_start)} to {formatDate(summary.window_end)}.
            </Typography>
          ) : (
            <Typography>The relationship window is not available in this release.</Typography>
          )}
          <Typography role="status" data-testid="mentorship-relationship-state">
            Status: {relState ? STATE_TEXT[relState] ?? 'Not available' : 'Not available in this release'}
          </Typography>
        </Box>

        {complaint && (
          <Alert severity="info" role="status">
            Your concern was sent to {complaint.routed_to === 'SAFEGUARDING' ? 'the safeguarding team' : 'review'}.
            The relationship is paused while it is reviewed.
          </Alert>
        )}
        {exit && (
          <Alert severity="info" role="status">
            {exit.mode === 'REASSIGN'
              ? 'This match has ended. We will help find another.'
              : 'This match has ended.'}
          </Alert>
        )}

        <Divider />
        {validId && (
          <MentorshipCheckInForm
            relationshipId={validId}
            disabled={actionsDisabled || ended}
            onRecorded={(r) => setCheckIns((list) => [r, ...list].slice(0, 50))}
            onError={onError}
          />
        )}

        <Box component="section" aria-labelledby="mentorship-log-title">
          <Typography id="mentorship-log-title" component="h2" variant="h6">
            Check-in log
          </Typography>
          <Typography variant="body2" data-testid="mentorship-history-unavailable">
            Earlier check-ins and relationship history are not available in this release. Only
            check-ins you record on this page now are listed.
          </Typography>
          {checkIns.length > 0 && (
            <List aria-label="Check-ins recorded on this page">
              {checkIns.map((c) => (
                <ListItem key={c.id || c.occurred_at} disableGutters>
                  {formatDate(c.occurred_at)}: {c.status === 'CONCERN' ? 'concern noted' : 'going well'}
                </ListItem>
              ))}
            </List>
          )}
        </Box>

        <Divider />
        <Box component="section" aria-labelledby="mentorship-actions-title">
          <Typography id="mentorship-actions-title" component="h2" variant="h6" sx={{ mb: 1 }}>
            Actions
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button variant="outlined" sx={TARGET_SX} onClick={() => open('concern')}>
              Raise a complaint
            </Button>
            <Button
              variant="outlined"
              sx={TARGET_SX}
              disabled={actionsDisabled || ended}
              onClick={() => open('exit')}
            >
              End or reassign
            </Button>
          </Stack>
        </Box>
      </Stack>

      {dialog === 'concern' && (
        <MentorshipConcernDialog
          relationshipId={validId}
          unavailableReason={concernUnavailable}
          onClose={close}
          onRaised={(r) => {
            setComplaint(r);
            if (relState === null || relState === 'ACTIVE') setRelState('SUSPENDED');
            close();
          }}
          onError={onError}
        />
      )}
      {dialog === 'exit' && validId && (
        <MentorshipExitDialog
          relationshipId={validId}
          onClose={close}
          onEnded={(r) => {
            setExit(r);
            setRelState('ENDED');
            close();
          }}
          onError={onError}
        />
      )}
    </Box>
  );
}
