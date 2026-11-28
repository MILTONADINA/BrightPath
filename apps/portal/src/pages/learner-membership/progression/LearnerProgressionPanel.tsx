/**
 * Learner progression panel (Screen Requirements; US-22.1 to US-22.4). Current membership,
 * the decision history (GET /progression/learners/:learnerId/history, keyset pages of at
 * most 100) and the decision form with its visible "no automatic decision" notice. Online
 * only: every page is read when asked, nothing is cached or kept after the screen closes.
 */
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  PROGRESSION_PAGE_DEFAULT,
  PROGRESSION_UUID_PATTERN,
  getLearnerProgressionHistory,
  type ProgressionDecision,
  type ProgressionHistory,
} from '@/lib/api/learner-membership/progression';
import { ACTIVE_MEMBERSHIP_STATUS, NO_DECISIONS_YET, PROGRESSION_ROUTES } from '../progression-copy';
import { classifyProgressionError, offlineFailure, type ProgressionFailure } from '../progression-errors';
import { ProgressionCorrectionDialog } from './ProgressionCorrectionDialog';
import { ProgressionDecisionForm } from './ProgressionDecisionForm';
import { CurrentMembershipCard, ProgressionHistoryTimeline } from './ProgressionHistoryTimeline';
import {
  ProgressionEmpty,
  ProgressionFailureView,
  ProgressionLoading,
  ProgressionOfflineBanner,
} from './ProgressionStateViews';
import { TARGET_SX } from './ProgressionStateViews.helpers';
import { useProgressionLoad } from './useProgressionRequest';

const REENTRY_REASONS = new Set(['withdrawn', 'graduated']);

function mergeById<T extends { id: string }>(first: T[], later: T[]): T[] {
  const seen = new Set(first.map((row) => row.id));
  return [...first, ...later.filter((row) => !seen.has(row.id))];
}

function mergeHistory(base: ProgressionHistory, page: ProgressionHistory): ProgressionHistory {
  return {
    memberships: mergeById(base.memberships, page.memberships),
    memberships_complete: base.memberships_complete || page.memberships_complete,
    decisions: mergeById(base.decisions, page.decisions),
    corrections: mergeById(base.corrections, page.corrections),
    corrections_complete: base.corrections_complete || page.corrections_complete,
    next_cursor: page.next_cursor,
    complete: page.complete,
  };
}

export function LearnerProgressionPanel() {
  const { learnerId = '' } = useParams<{ learnerId: string }>();
  const online = useOnlineStatus();
  const validId = PROGRESSION_UUID_PATTERN.test(learnerId);
  const first = useProgressionLoad(`history|${learnerId}`, () =>
    validId
      ? getLearnerProgressionHistory(learnerId, { limit: PROGRESSION_PAGE_DEFAULT })
      : Promise.reject({ response: { status: 404, data: null } }),
  );
  const [history, setHistory] = useState<ProgressionHistory | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreFailure, setMoreFailure] = useState<ProgressionFailure | null>(null);
  const [correcting, setCorrecting] = useState<ProgressionDecision | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const baseRef = useRef<ProgressionHistory | null>(null);
  const recorded = (message: string) => {
    setNotice(message);
    setCorrecting(null);
    first.reload();
  };

  // A new first page (reload) drops every later page; nothing is kept.
  useEffect(() => {
    baseRef.current = first.data;
    setHistory(first.data);
    setMoreFailure(null);
    setMoreBusy(false);
  }, [first.data]);

  const loadOlder = async () => {
    if (!history?.next_cursor || moreBusy) return;
    if (!online) {
      setMoreFailure(offlineFailure());
      return;
    }
    const startedFor = baseRef.current;
    setMoreBusy(true);
    setMoreFailure(null);
    try {
      const page = await getLearnerProgressionHistory(learnerId, { limit: PROGRESSION_PAGE_DEFAULT, cursor: history.next_cursor });
      if (baseRef.current === startedFor) setHistory((previous) => (previous ? mergeHistory(previous, page) : page));
    } catch (error) {
      if (baseRef.current === startedFor) setMoreFailure(classifyProgressionError(error, { mutation: false }));
    } finally {
      if (baseRef.current === startedFor) setMoreBusy(false);
    }
  };

  const current = history?.memberships.find((m) => m.status === ACTIVE_MEMBERSHIP_STATUS) ?? null;
  const canReenter = !current && Boolean(history?.memberships.some((m) => REENTRY_REASONS.has(m.closed_reason ?? '')));

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">Learner progression</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Each promotion, repeat, graduation and re-entry is a separate decision made by a person.
        Earlier decisions and memberships are kept.
      </Typography>
      <ProgressionOfflineBanner online={online} />
      {notice ? <Alert severity="success" role="status" data-state="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert> : null}

      {first.status === 'loading' ? <ProgressionLoading label="Loading the learner's history…" /> : null}
      {first.status === 'failed' ? <ProgressionFailureView failure={first.failure} onRetry={first.reload} /> : null}

      {first.status === 'ready' && history ? (
        <>
          <CurrentMembershipCard memberships={history.memberships} />
          {history.decisions.length === 0 ? (
            <ProgressionEmpty title={NO_DECISIONS_YET}>No promotion, repeat or graduation has been recorded for this learner.</ProgressionEmpty>
          ) : (
            <ProgressionHistoryTimeline
              memberships={history.memberships}
              membershipsComplete={history.memberships_complete}
              decisions={history.decisions}
              corrections={history.corrections}
              correctionsComplete={history.corrections_complete}
              onCorrect={setCorrecting}
            />
          )}
          <Typography role="status" variant="body2" sx={{ mt: 2 }}>
            {history.complete ? 'The whole history is shown.' : 'Older decisions may exist.'}
          </Typography>
          {moreFailure ? <ProgressionFailureView failure={moreFailure} onRetry={() => void loadOlder()} /> : null}
          {history.next_cursor ? (
            <Button variant="outlined" onClick={() => void loadOlder()} disabled={moreBusy || !online} sx={{ mt: 1, ...TARGET_SX }}>
              {moreBusy ? 'Loading…' : 'Load older decisions'}
            </Button>
          ) : null}

          <Box sx={{ mt: 4 }}>
            {current ? (
              <ProgressionDecisionForm
                key={current.id}
                learnerId={learnerId}
                sourceMembershipId={current.id}
                online={online}
                onRecorded={() => recorded('Decision recorded. The history below has been reloaded.')}
                onReload={first.reload}
              />
            ) : canReenter ? (
              <Typography>
                This learner left by withdrawal or graduation.{' '}
                <Link component={RouterLink} to={PROGRESSION_ROUTES.reentry(learnerId)}>Record a re-entry</Link>{' '}
                to start a new membership. The earlier membership is kept as it is.
              </Typography>
            ) : null}
          </Box>
        </>
      ) : null}

      {correcting ? (
        <ProgressionCorrectionDialog
          decision={correcting}
          online={online}
          onClose={() => setCorrecting(null)}
          onRecorded={() => recorded('Correction recorded and linked to its decision. The history below has been reloaded.')}
          onReload={first.reload}
        />
      ) : null}
    </Box>
  );
}

export default LearnerProgressionPanel;
