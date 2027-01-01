/**
 * FR-009..FR-012 — authorized version history of one learner's grade (newest
 * first, keyset paginated, at most 100 rows per page). Every version is an
 * immutable appended row; links (supersedes / correction of / appeal) are
 * shown so the prior value, reason and actor stay verifiable. The newest
 * version is the ONE current state and is the only one that can be acted on:
 * APPROVED → publish; PUBLISHED → correct, withdraw or (if the school's policy
 * has an appeal stage) appeal.
 */
import { useCallback, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  fetchGradeHistory,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import { describeLifecycleError } from './lifecycle-errors';
import { GradeStateChip, LifecycleErrorAlert } from './LifecycleAlerts';
import { formatGradeValue } from './LifecycleAlerts.helpers';
import { PublishGradeDialog } from './PublishGradeDialog';
import { CorrectGradeDialog } from './CorrectGradeDialog';
import { gradeScopeKey, useGradeScope } from './PublishedGradesTable.helpers';
import { WithdrawGradeDialog } from './WithdrawGradeDialog';

export const HISTORY_PAGE_SIZE = 25;

const gradeHistoryKey = (scope: string, assessmentId: string, learnerId: string) =>
  [...gradeScopeKey(scope), 'history', assessmentId, learnerId] as const;

interface Props {
  assessmentId: string;
  learnerId: string;
  /** Present only when the school's signed policy has an appeal stage. */
  onAppeal?: (published: GradeVersionView) => void;
  /** Invalidate the published projection after a lifecycle change. */
  onLifecycleChange?: () => void;
}

type DialogKind = 'publish' | 'correct' | 'withdraw';

/** The dialog keeps the version it was opened on, so a refresh cannot swap it. */
interface DialogTarget {
  kind: DialogKind;
  version: GradeVersionView;
}

function VersionLinks({ v }: { v: GradeVersionView }) {
  const links: string[] = [];
  if (v.base_version !== null) links.push(`based on v${v.base_version}`);
  if (v.correction_of_version_id) links.push('correction of a published version');
  if (v.supersedes_version_id) links.push('supersedes an earlier version');
  if (v.appeal_id) links.push('linked to an appeal');
  if (links.length === 0) return null;
  return (
    <Typography variant="caption" color="text.secondary" component="div">
      {links.join(' · ')}
    </Typography>
  );
}

export function GradeHistoryPanel({ assessmentId, learnerId, onAppeal, onLifecycleChange }: Props) {
  const [dialog, setDialog] = useState<DialogTarget | null>(null);
  // FR-024: each act is offered on its admitted operation, never a role label.
  // Presentation only; the server decides every call.
  const mayPublish = useIsOperationAdmitted('BP-GRADE-PUBLISH-001');
  const mayCorrect = useIsOperationAdmitted('BP-GRADE-CORRECT-001');
  const mayWithdraw = useIsOperationAdmitted('BP-GRADE-WITHDRAW-001');
  const query = useInfiniteQuery({
    queryKey: gradeHistoryKey(useGradeScope(), assessmentId, learnerId),
    refetchOnMount: 'always',
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) =>
      fetchGradeHistory({
        assessmentId,
        learnerId,
        beforeVersion: pageParam,
        limit: HISTORY_PAGE_SIZE,
      }),
    getNextPageParam: (last) => last.next_before_version ?? undefined,
    enabled: Boolean(assessmentId && learnerId),
  });

  const { refetch } = query;
  const refresh = useCallback(() => {
    void refetch();
    onLifecycleChange?.();
  }, [refetch, onLifecycleChange]);

  if (query.isLoading || query.isRefetching) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
        <CircularProgress size={24} />
      </Box>
    );
  }
  if (query.isPaused) {
    return <Button onClick={() => void refetch()}>Could not load. Try again.</Button>;
  }
  if (query.error) {
    return <LifecycleErrorAlert error={describeLifecycleError(query.error)} />;
  }

  const versions = query.data?.pages.flatMap((p) => p.items) ?? [];
  const current = versions[0] ?? null;

  return (
    <Box data-testid="grade-history-panel">
      {current ? (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2, flexWrap: 'wrap' }}>
          <Typography variant="subtitle2">Current state:</Typography>
          <GradeStateChip state={current.state} />
          {current.state === 'APPROVED' && mayPublish && (
            <Button size="small" variant="contained" onClick={() => setDialog({ kind: 'publish', version: current })}>
              Publish
            </Button>
          )}
          {current.state === 'PUBLISHED' && (
            <>
              {mayCorrect && (
                <Button size="small" variant="outlined" onClick={() => setDialog({ kind: 'correct', version: current })}>
                  Correct
                </Button>
              )}
              {mayWithdraw && (
                <Button
                  size="small"
                  variant="outlined"
                  color="warning"
                  onClick={() => setDialog({ kind: 'withdraw', version: current })}
                >
                  Withdraw
                </Button>
              )}
              {onAppeal && (
                <Button size="small" variant="outlined" onClick={() => onAppeal(current)}>
                  File appeal
                </Button>
              )}
            </>
          )}
        </Stack>
      ) : (
        <Alert severity="info">No grade versions for this learner on this assessment.</Alert>
      )}

      <List dense aria-label="Grade version history">
        {versions.map((v) => (
          <ListItem key={v.id} divider data-testid={`history-version-${v.version}`} sx={{ display: 'block' }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                v{v.version}
              </Typography>
              <GradeStateChip state={v.state} />
              <Typography variant="body2">{formatGradeValue(v.value, v.max_value)}</Typography>
              <Typography variant="caption" color="text.secondary">
                {new Date(v.acted_at).toLocaleString()}
              </Typography>
            </Stack>
            {v.reason && (
              <Typography variant="caption" component="div">
                Reason: {v.reason}
              </Typography>
            )}
            <VersionLinks v={v} />
          </ListItem>
        ))}
      </List>
      {query.hasNextPage && (
        <Button
          size="small"
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          Load older versions
        </Button>
      )}

      <PublishGradeDialog
        open={dialog?.kind === 'publish'}
        version={dialog?.kind === 'publish' ? dialog.version : null}
        onClose={() => setDialog(null)}
        onPublished={() => {
          setDialog(null);
          refresh();
        }}
      />
      <CorrectGradeDialog
        open={dialog?.kind === 'correct'}
        version={dialog?.kind === 'correct' ? dialog.version : null}
        onClose={() => setDialog(null)}
        onCorrected={refresh}
        onStale={refresh}
      />
      <WithdrawGradeDialog
        open={dialog?.kind === 'withdraw'}
        version={dialog?.kind === 'withdraw' ? dialog.version : null}
        onClose={() => setDialog(null)}
        onWithdrawn={refresh}
        onStale={refresh}
      />
    </Box>
  );
}
