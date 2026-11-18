/**
 * Activities Dashboard (BPA-ACTIVITIES D4, features/feature-03-activities.md).
 * Staff-only, through the canonical backend API. Hosts the read-only register
 * plus the schedule (US-03.3), participation roster (US-03.2), results
 * (US-03.4) and recognition review (US-03.5) panels as tabs. A result is
 * selected for recognition review from the Results tab ("Review recognition",
 * rendered only when ACTIVITY_RECOGNITION_PUBLISH is enabled). The media
 * publication review (US-03.6) is its own route, MediaPublicationReviewPage.
 *
 * INV-TRUTH-003 and spec line 205: every mutation control renders only when
 * `enabledOperations` contains its operation. OPEN QUESTION: the spec names no
 * client-readable source for the release profile's enabled set, so it defaults
 * to empty (deny by default) and, while it is empty, this page renders no
 * publish, withdraw, schedule, enrol or record control.
 */
import { useId, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import {
  NO_ENABLED_ACTIVITY_OPERATIONS,
  type EnabledActivityOperations,
  type RecognitionState,
} from './activitiesApi';
import ActivityRegister, { type ActivitySummary } from './ActivityRegister';
import EventSchedulePanel from './EventSchedulePanel';
import ParticipationRosterPanel from './ParticipationRosterPanel';
import RecognitionReviewPanel from './RecognitionReviewPanel';
import ResultsPanel from './ResultsPanel';
import type { ReviewFactsLoader } from './publicationReview';

export { fetchActivityPage } from './ActivityRegister';
export type { ActivityPage, ActivitySummary } from './ActivityRegister';

const TABS = ['Register', 'Schedule', 'Participation', 'Results', 'Recognition review'] as const;
type TabName = (typeof TABS)[number];

interface Props {
  enabledOperations?: EnabledActivityOperations;
  /** Result whose recognition is under review at first render; none by default. */
  reviewResultId?: string | null;
  loadRecognitionFacts?: ReviewFactsLoader;
}

export default function ActivitiesDashboard({
  enabledOperations = NO_ENABLED_ACTIVITY_OPERATIONS,
  reviewResultId = null,
  loadRecognitionFacts,
}: Props) {
  const baseId = useId();
  const [tab, setTab] = useState<TabName>('Register');
  const [activity, setActivity] = useState<ActivitySummary | null>(null);
  const [review, setReview] = useState<{ id: string; state: RecognitionState | null } | null>(
    reviewResultId ? { id: reviewResultId, state: null } : null,
  );
  const tabId = (name: TabName) => `${baseId}-tab-${TABS.indexOf(name)}`;
  const panelId = (name: TabName) => `${baseId}-panel-${TABS.indexOf(name)}`;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 2 }}>
      <Typography variant="h5" component="h1">
        Activities
      </Typography>

      <Alert severity="info">
        Publication of results, recognition and media is disabled in this release. Activity records
        stay private to the school.
      </Alert>

      {activity ? (
        <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          Showing schedule and roster for: {activity.activity_name}
        </Typography>
      ) : null}

      <Tabs
        value={tab}
        onChange={(_event, value: TabName) => setTab(value)}
        aria-label="Activity sections"
        variant="scrollable"
        allowScrollButtonsMobile
      >
        {TABS.map((name) => (
          <Tab key={name} value={name} label={name} id={tabId(name)} aria-controls={panelId(name)} />
        ))}
      </Tabs>

      <Box role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)}>
        {tab === 'Register' ? (
          <ActivityRegister
            selectedId={activity?.id ?? null}
            onSelect={(next) => {
              setActivity(next);
              setTab('Schedule');
            }}
          />
        ) : null}
        {tab === 'Schedule' ? (
          <EventSchedulePanel activityId={activity?.id ?? null} enabledOperations={enabledOperations} />
        ) : null}
        {tab === 'Participation' ? (
          <ParticipationRosterPanel
            activityId={activity?.id ?? null}
            enabledOperations={enabledOperations}
          />
        ) : null}
        {tab === 'Results' ? (
          <ResultsPanel
            enabledOperations={enabledOperations}
            onReviewRecognition={(id, state) => {
              setReview({ id, state });
              setTab('Recognition review');
            }}
          />
        ) : null}
        {tab === 'Recognition review' ? (
          review ? (
            <RecognitionReviewPanel
              key={review.id}
              resultId={review.id}
              recognitionState={review.state}
              enabledOperations={enabledOperations}
              loadReviewFacts={loadRecognitionFacts}
            />
          ) : (
            <Alert severity="info">
              No result is under recognition review. Results stay private unless a separate,
              reviewed recognition is published.
            </Alert>
          )
        ) : null}
      </Box>
    </Box>
  );
}
