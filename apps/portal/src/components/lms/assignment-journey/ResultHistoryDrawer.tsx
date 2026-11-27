/**
 * US-64.3 result history: every result version, newest first. A correction is a new
 * version that supersedes the earlier one; nothing is overwritten. Delivery state and
 * learner read state are shown as separate fields (FR-010).
 */
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CloseIcon from '@mui/icons-material/Close';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAssignmentResultHistory } from '@/hooks/queries/useLmsAssignmentJourney';
import { DeliveryStateChip, ReadStateChip, ResultStateChip } from './JourneyChips';
import { JourneyEmptyState, JourneyErrorNotice, JourneyLoadingSkeleton, JourneyOfflineNotice } from './JourneyStateNotice';

interface ResultHistoryDrawerProps {
  open: boolean;
  attemptId: string | null;
  learnerName?: string;
  maxScore?: string | number | null;
  onClose: () => void;
}

export function ResultHistoryDrawer({ open, attemptId, learnerName, maxScore, onClose }: ResultHistoryDrawerProps) {
  const online = useOnlineStatus();
  const history = useAssignmentResultHistory(attemptId, open && online);
  const versions = history.data?.data ?? [];

  return (
    <Drawer anchor="right" open={open} onClose={onClose} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 420 } } } }}>
      <Box role="region" aria-labelledby="result-history-title" sx={{ p: 2 }}>
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography id="result-history-title" variant="h6" component="h2">
            Result history{learnerName ? ` — ${learnerName}` : ''}
          </Typography>
          <IconButton onClick={onClose} aria-label="Close result history"><CloseIcon /></IconButton>
        </Stack>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Corrections create a new version. Earlier versions stay here as history.
        </Typography>
        {!online && <JourneyOfflineNotice />}
        {online && history.isLoading && <JourneyLoadingSkeleton label="Loading result history" />}
        {online && history.error && (
          <JourneyErrorNotice error={history.error} onRetry={() => void history.refetch()} fallbackTitle="Could not load result history" />
        )}
        {online && history.data && versions.length === 0 && <JourneyEmptyState message="No results recorded yet" />}
        {online && versions.length > 0 && (
          <List aria-label="Result versions, newest first" disablePadding>
            {versions.map((version, index) => (
              <Box component="li" key={version.resultId} sx={{ listStyle: 'none' }}>
                {index > 0 && <Divider component="div" />}
                <ListItem component="div" sx={{ display: 'block', px: 0, py: 1.5 }}>
                  <Stack direction="row" sx={{ alignItems: 'baseline', justifyContent: 'space-between' }}>
                    <Typography variant="subtitle2" component="h3">
                      Version {version.resultVersion}{index === 0 ? ' (latest)' : ''}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {new Date(version.createdAt).toLocaleString()}
                    </Typography>
                  </Stack>
                  <Typography variant="body1" sx={{ fontWeight: 600, my: 0.5 }}>
                    Mark: {version.score}{maxScore !== null && maxScore !== undefined ? ` / ${String(maxScore)}` : ''}
                  </Typography>
                  {version.feedback && (
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{version.feedback}</Typography>
                  )}
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                    <ResultStateChip state={version.state} />
                    <DeliveryStateChip state={version.deliveryState} />
                    <ReadStateChip readAt={version.readAt} />
                  </Stack>
                  {version.supersedesId && (
                    <Typography variant="caption" component="p" sx={{ color: 'text.secondary', mt: 0.5 }}>
                      Supersedes an earlier version.
                    </Typography>
                  )}
                </ListItem>
              </Box>
            ))}
          </List>
        )}
      </Box>
    </Drawer>
  );
}
