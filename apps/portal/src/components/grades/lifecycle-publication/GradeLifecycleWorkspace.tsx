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
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import type {
  GradeVersionView,
  PublishedGradeRow,
} from '@/lib/api/academic-publication/grade-publication';
import { AppealsPanel } from './AppealsPanel';
import { GradeHistoryPanel } from './GradeHistoryPanel';
import { PublishedGradesTable } from './PublishedGradesTable';
import { awaitingPublicationKey, publishedGradesKey } from './PublishedGradesTable.helpers';
import { AwaitingPublicationTable } from './AwaitingPublicationTable';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const [learnerInput, setLearnerInput] = useState('');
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
    setLearnerInput(row.learner_id);
    setTab('history');
  };

  const lookupValid = UUID_PATTERN.test(learnerInput.trim());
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
          <Stack direction="row" spacing={1} sx={{ mb: 2 }} alignItems="flex-start">
            <TextField
              size="small"
              label="Learner id"
              value={learnerInput}
              onChange={(e) => setLearnerInput(e.target.value)}
              error={learnerInput.length > 0 && !lookupValid}
              helperText={learnerInput.length > 0 && !lookupValid ? 'Enter a valid learner id' : ' '}
            />
            <Button
              variant="outlined"
              disabled={!lookupValid}
              onClick={() => { void leave(async () => setLearnerId(learnerInput.trim())); }}
            >
              Show history
            </Button>
          </Stack>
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
              Choose a learner from the Published tab or enter a learner id to see the version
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
