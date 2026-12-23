/**
 * Feature 01 portal workspace for one assessment: the current published
 * projection, a learner's authorized version history (publish / correct /
 * withdraw from the one current state) and — only when the school's signed
 * policy has an appeal stage — the staff Appeals tab (FR-009..FR-012).
 */
import { useCallback, useState } from 'react';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import type {
  GradeVersionView,
  PublishedGradeRow,
} from '@/lib/api/academic-publication/grade-publication';
import { AppealsPanel } from './AppealsPanel';
import { GradeHistoryPanel } from './GradeHistoryPanel';
import { PublishedGradesTable } from './PublishedGradesTable';
import { awaitingPublicationKey, publishedGradesKey } from './PublishedGradesTable.helpers';
import { AwaitingPublicationTable } from './AwaitingPublicationTable';
import { LearnerPicker } from './LearnerPicker';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';

type TabKey = 'published' | 'awaiting' | 'history' | 'appeals';

interface Props {
  assessmentId: string;
  /** Server-derived; true only when the signed policy has an appeal stage. */
  appealStageEnabled: boolean;
  learnerLabel?: (learnerId: string) => string;
}

export function GradeLifecycleWorkspace({ assessmentId, appealStageEnabled, learnerLabel }: Props) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('published');
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [appealTarget, setAppealTarget] = useState<GradeVersionView | null>(null);
  const leave = useGuardedLeave();
  // FR-020: the publisher's list is offered on the publish operation alone.
  const mayPublish = useIsOperationAdmitted('BP-GRADE-PUBLISH-001');

  const invalidatePublished = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: publishedGradesKey(assessmentId) });
    void queryClient.invalidateQueries({ queryKey: awaitingPublicationKey(assessmentId) });
    void queryClient.invalidateQueries({
      queryKey: ['academic-publication', 'history', assessmentId],
    });
  }, [queryClient, assessmentId]);

  const openHistory = (row: PublishedGradeRow) => {
    setLearnerId(row.learner_id);
    setTab('history');
  };

  // The Appeals tab is ABSENT (not disabled) without a signed appeal stage.
  const activeTab: TabKey =
    (tab === 'appeals' && !appealStageEnabled) || (tab === 'awaiting' && !mayPublish)
      ? 'published'
      : tab;

  return (
    <Box data-testid="grade-lifecycle-workspace">
      <Tabs
        value={activeTab}
        onChange={(_, v: TabKey) => { void leave(async () => setTab(v)); }}
        aria-label="Grade publication lifecycle"
        sx={{ mb: 2 }}
      >
        <Tab value="published" label="Published" />
        {mayPublish && <Tab value="awaiting" label="Awaiting publication" />}
        <Tab value="history" label="History" />
        {appealStageEnabled && <Tab value="appeals" label="Appeals" />}
      </Tabs>

      {activeTab === 'published' && (
        <PublishedGradesTable
          assessmentId={assessmentId}
          learnerLabel={learnerLabel}
          onOpenHistory={openHistory}
        />
      )}

      {activeTab === 'awaiting' && (
        <AwaitingPublicationTable
          assessmentId={assessmentId}
          learnerLabel={learnerLabel}
          onPublished={invalidatePublished}
        />
      )}

      {activeTab === 'history' && (
        <Box>
          <LearnerPicker onPick={(chosen) => { void leave(async () => setLearnerId(chosen)); }} />
          {learnerId ? (
            <GradeHistoryPanel
              key={learnerId}
              assessmentId={assessmentId}
              learnerId={learnerId}
              onLifecycleChange={invalidatePublished}
              onAppeal={
                appealStageEnabled
                  ? (published) => {
                      setAppealTarget(published);
                      setTab('appeals');
                    }
                  : undefined
              }
            />
          ) : (
            <Alert severity="info">
              Choose a learner from the Published tab or find one above to see the version
              history, including approved versions waiting for publication.
            </Alert>
          )}
        </Box>
      )}

      {activeTab === 'appeals' && appealStageEnabled && (
        <AppealsPanel target={appealTarget} onLifecycleChange={invalidatePublished} />
      )}
    </Box>
  );
}
