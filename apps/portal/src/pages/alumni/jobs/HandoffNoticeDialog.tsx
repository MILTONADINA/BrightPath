import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  List,
  ListItem,
  Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import LogoutIcon from '@mui/icons-material/Logout';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  getAlumniJobHandoffNotice,
  issueAlumniJobHandoff,
  type AlumniJobHandoffIssued,
  type AlumniJobHandoffNotice,
} from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsError, classifyAlumniJobsSaveError, type AlumniJobsError } from './jobs-errors';
import { JobsErrorAlert, JobsStateView, JOBS_TARGET_SX } from './JobsStateView';
import { useJobsIntent } from './useJobsIntent';

/**
 * US-47.2 / FR-003 / FR-004 reviewed external hand-off. Opening the dialog
 * only reads the notice (no side effect, no token). Only the explicit
 * "Continue" confirm issues the single-use hand-off token, and even then the
 * page never navigates by itself: the person follows the employer link.
 * MUI Dialog traps focus, closes on Escape and restores focus on close.
 * No CV, upload, application field or application status exists here.
 */

/** Spec Screen Requirements copy; the server notice text is shown when present. */
export const HANDOFF_NOTICE_COPY =
  "You are leaving BrightPath. The employer's site has its own privacy rules. BrightPath does not collect your CV or track your application.";

interface Props {
  open: boolean;
  postingId: string;
  online: boolean;
  onClose: () => void;
  /** The posting is no longer available (expired or withdrawn): Apply is withdrawn. */
  onUnavailable?: () => void;
  /** The operation is not admitted: the Jobs panel becomes absent. */
  onAbsent?: () => void;
}

export function HandoffNoticeDialog({ open, postingId, online, onClose, onUnavailable, onAbsent }: Props) {
  const [notice, setNotice] = useState<AlumniJobHandoffNotice | null>(null);
  const [loadError, setLoadError] = useState<AlumniJobsError | null>(null);
  const [loading, setLoading] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<AlumniJobsError | null>(null);
  const [issued, setIssued] = useState<AlumniJobHandoffIssued | null>(null);
  const { intentFor, renew } = useJobsIntent();
  const unavailable = useRef(onUnavailable);
  unavailable.current = onUnavailable;
  const close = useRef(onClose);
  close.current = onClose;
  const absent = useRef(onAbsent);
  absent.current = onAbsent;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setNotice(null);
    setIssued(null);
    setIssueError(null);
    setLoadError(null);
    if (!online) return;
    setLoading(true);
    getAlumniJobHandoffNotice(postingId)
      .then((value) => {
        if (!cancelled) setNotice(value);
      })
      .catch((caught) => {
        if (cancelled) return;
        const classified = classifyAlumniJobsError(caught);
        setLoadError(classified);
        // Denied = absent: a notice the profile does not admit closes silently.
        if (classified.kind === 'absent') {
          close.current();
          absent.current?.();
        }
        if (classified.kind === 'not_found') unavailable.current?.();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, postingId, online]);

  const confirm = async () => {
    if (!notice || issuing || !online) return;
    const intentId = intentFor(`handoff:${postingId}:${notice.notice.version}`);
    setIssuing(true);
    setIssueError(null);
    try {
      const result = await issueAlumniJobHandoff(postingId, intentId);
      renew();
      setIssued(result);
    } catch (caught) {
      const classified = classifyAlumniJobsSaveError(caught);
      setIssueError(classified);
      if (classified.kind === 'absent') {
        close.current();
        absent.current?.();
      }
      if (classified.kind === 'not_found' || classified.kind === 'destination_invalid') {
        renew();
        if (classified.kind === 'not_found') unavailable.current?.();
      }
    } finally {
      setIssuing(false);
    }
  };

  const askAgain = () => {
    renew();
    setIssued(null);
  };

  if (loadError?.kind === 'absent') return null;
  const link = issued && issued.token && issued.destination_url ? issued.destination_url : null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="alumni-handoff-title"
      aria-describedby="alumni-handoff-notice"
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id="alumni-handoff-title" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <LogoutIcon aria-hidden /> Before you leave BrightPath
      </DialogTitle>
      <DialogContent>
        {!online ? <JobsStateView state={{ kind: 'offline' }} /> : null}
        {loading ? <JobsStateView state={{ kind: 'loading', label: 'Loading the notice' }} /> : null}
        {loadError ? <JobsErrorAlert error={loadError} /> : null}
        {notice ? (
          <Box>
            <Typography id="alumni-handoff-notice" sx={{ fontWeight: 600, mb: 1.5 }}>
              {notice.notice.text || HANDOFF_NOTICE_COPY}
            </Typography>
            <List dense disablePadding aria-label="What happens when you continue">
              <ListItem disableGutters>
                Destination: {notice.company} at {notice.destination_host}
              </ListItem>
              <ListItem disableGutters>{notice.notice.external_identity_boundary}</ListItem>
              <ListItem disableGutters>{notice.notice.data_boundary}</ListItem>
              <ListItem disableGutters>{notice.notice.employer_access_boundary}</ListItem>
            </List>
            <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
              Notice version {notice.notice.version}
            </Typography>
          </Box>
        ) : null}
        {issueError ? <Box sx={{ mt: 2 }}><JobsErrorAlert error={issueError} /></Box> : null}
        {issued && !link ? (
          <Alert severity="info" sx={{ mt: 2 }} role="status"
            action={<Button color="inherit" onClick={askAgain} sx={JOBS_TARGET_SX}>Ask again</Button>}>
            This link was already issued and cannot be shown again. Ask for a new one.
          </Alert>
        ) : null}
        {link ? (
          <Alert severity="success" icon={<CheckCircleOutlineIcon />} sx={{ mt: 2 }} role="status">
            Your link is ready. It works once and expires soon.{' '}
            <Link href={link} target="_blank" rel="noopener noreferrer"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, minHeight: 48 }}>
              Open the employer site (opens external site) <OpenInNewIcon fontSize="small" aria-hidden />
            </Link>
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={JOBS_TARGET_SX}>
          {link ? 'Close' : 'Stay on BrightPath'}
        </Button>
        {!link ? (
          <Button
            variant="contained"
            onClick={() => { void confirm(); }}
            disabled={!notice || issuing || !online || (issued !== null && !link)}
            sx={JOBS_TARGET_SX}
            startIcon={issuing ? <CircularProgress size={18} aria-hidden /> : undefined}
          >
            {issuing ? 'Checking the link' : 'Continue to the employer site'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
