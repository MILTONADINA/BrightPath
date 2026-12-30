// Feature 45 staff "Mentorship review queue" (FR-005, US-45.4).
// Route (wired by another group): /alumni/mentorship/review.
//
// Online-only (spec "Security, Privacy & Offline"; LB-18): nothing is cached.
// The server already excludes the caller's own proposals; if one is ever
// reviewed by a participant the server's MENTORSHIP.SELF_REVIEW denial is
// shown in the dialog.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Link, Stack, Typography } from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  listMentorshipProposals,
  MENTORSHIP_PROPOSAL_PAGE_DEFAULT,
  type MentorshipProposal,
  type MentorshipProposalPage,
  type MentorshipReviewOutcome,
} from '@/lib/api/alumni-mentorship';
import MentorshipProposalCard from './MentorshipProposalCard';
import MentorshipReviewDialog from './MentorshipReviewDialog';
import { classifyMentorshipError, MENTORSHIP_ERROR_TEXT, type MentorshipError } from './mentorship-errors';
import {
  MentorshipErrorAlert,
  OfflineNotice,
  ReleaseDisabledNotice,
} from './mentorship-ui';
import { TARGET_SX, formatDate, useFocusReturn } from './mentorship-ui.helpers';

type Notice =
  | { kind: 'decided'; outcome: MentorshipReviewOutcome }
  | { kind: 'stale' };

function DecisionNotice({ notice }: { notice: Notice }) {
  if (notice.kind === 'stale') {
    return (
      <Alert severity="warning" role="alert" data-testid="mentorship-stale">
        {MENTORSHIP_ERROR_TEXT['stale-version']}
      </Alert>
    );
  }
  const { outcome } = notice;
  if (outcome.decision === 'APPROVED' && outcome.relationship) {
    const rel = outcome.relationship;
    return (
      <Alert severity="success" role="status">
        Decision recorded: approved. A bounded relationship was created, ending{' '}
        {formatDate(rel.window_end)}.{' '}
        <Link
          component={RouterLink}
          to={`/alumni/mentorship/relationships/${rel.id}`}
          state={{ relationship: rel }}
        >
          Open the relationship
        </Link>
      </Alert>
    );
  }
  return (
    <Alert severity="success" role="status">
      Decision recorded: {outcome.decision === 'APPROVED' ? 'approved' : 'rejected'}. No
      relationship was created.
    </Alert>
  );
}

export default function MentorshipReviewQueue() {
  const online = useOnlineStatus();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focus = useFocusReturn(headingRef);
  // Keyset paging: the start cursor of every page visited so far.
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [page, setPage] = useState<MentorshipProposalPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<MentorshipError | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [reviewing, setReviewing] = useState<MentorshipProposal | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const after = cursors[cursors.length - 1];
  const now = useMemo(() => new Date(), [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async (cursor: string | null) => {
    setLoading(true);
    setLoadError(null);
    try {
      setPage(await listMentorshipProposals({ limit: MENTORSHIP_PROPOSAL_PAGE_DEFAULT, after: cursor }));
    } catch (e) {
      setPage(null);
      setLoadError(classifyMentorshipError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (online) void load(after);
  }, [online, after, reloadTick, load]);

  const reload = () => setReloadTick((t) => t + 1);
  const closeDialog = () => {
    setReviewing(null);
    focus.restore();
  };

  const heading = (
    <Typography ref={headingRef} tabIndex={-1} component="h1" variant="h4" sx={{ outline: 'none' }}>
      Mentorship review queue
    </Typography>
  );

  if (!online) {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          {heading}
          <OfflineNotice what="Mentorship review" />
        </Stack>
      </Box>
    );
  }

  if (loadError?.kind === 'release-disabled') {
    return (
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          {heading}
          <ReleaseDisabledNotice />
        </Stack>
      </Box>
    );
  }

  const rows = page?.data ?? [];
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack spacing={2}>
        {heading}
        <Typography variant="body1">
          Each proposal is explained by programme, industry and availability only. There is no
          score or ranking, and no relationship exists until a reviewer approves it. Proposals you
          are part of are not shown to you.
        </Typography>
        {notice && <DecisionNotice notice={notice} />}
        {loading && (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }} role="status">
            <CircularProgress size={24} aria-hidden />
            <Typography>Loading proposals.</Typography>
          </Stack>
        )}
        {!loading && loadError && (
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <MentorshipErrorAlert error={loadError} />
            <Button variant="outlined" sx={TARGET_SX} onClick={reload}>
              Try again
            </Button>
          </Stack>
        )}
        {!loading && !loadError && rows.length === 0 && (
          <Typography role="status" data-testid="mentorship-queue-empty">
            No proposals are waiting for review.
          </Typography>
        )}
        {!loadError && rows.length > 0 && (
          <Stack spacing={2} component="section" aria-label="Proposals awaiting review">
            {rows.map((p) => (
              <MentorshipProposalCard
                key={p.id}
                proposal={p}
                now={now}
                disabled={reviewing !== null}
                onReview={(proposal) => {
                  focus.remember();
                  setNotice(null);
                  setReviewing(proposal);
                }}
              />
            ))}
          </Stack>
        )}
        <Stack direction="row" spacing={1} component="nav" aria-label="Review queue pages">
          <Button
            variant="outlined"
            sx={TARGET_SX}
            disabled={loading || cursors.length <= 1}
            onClick={() => setCursors((c) => c.slice(0, -1))}
          >
            Previous page
          </Button>
          <Button
            variant="outlined"
            sx={TARGET_SX}
            disabled={loading || !page?.nextCursor}
            onClick={() => page?.nextCursor && setCursors((c) => [...c, page.nextCursor])}
          >
            Next page
          </Button>
        </Stack>
      </Stack>
      {reviewing && (
        <MentorshipReviewDialog
          proposal={reviewing}
          onClose={() => {
            closeDialog();
            reload();
          }}
          onDecided={(outcome) => {
            setNotice({ kind: 'decided', outcome });
            closeDialog();
            reload();
          }}
          onStale={() => {
            setNotice({ kind: 'stale' });
            closeDialog();
            reload();
          }}
        />
      )}
    </Box>
  );
}
