/**
 * Stage tracker of the external transfer saga (FR-011): request, source decision,
 * destination decision, effective handover, source closure, destination enrolment. Every
 * stage states its status in words, so a pending or failed stage is never colour only.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { TransferStageStatus, TransferStageView } from './transfer-stage-model';
import { WRAP_ANYWHERE_SX } from './TransferStateViews.helpers';

const BORDER: Record<TransferStageStatus, string> = {
  done: 'success.main',
  pending: 'grey.500',
  failed: 'error.main',
  refused: 'warning.main',
  not_reached: 'grey.400',
};

export function TransferStageTracker({ stages }: { stages: TransferStageView[] }) {
  const current = stages.find((stage) => stage.status === 'pending' || stage.status === 'failed');
  return (
    <Box
      component="ol"
      aria-label="Transfer stages"
      sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}
    >
      {stages.map((stage, index) => (
        <Box
          component="li"
          key={stage.key}
          data-stage={stage.key}
          data-status={stage.status}
          aria-current={current?.key === stage.key ? 'step' : undefined}
          sx={{
            borderLeft: 4,
            borderColor: BORDER[stage.status],
            pl: 2,
            py: 1,
            bgcolor: current?.key === stage.key ? 'action.hover' : 'transparent',
          }}
        >
          <Typography component="p" sx={{ fontWeight: 600, ...WRAP_ANYWHERE_SX }}>
            {index + 1}. {stage.label}: {stage.statusText}
          </Typography>
          {stage.detail ? (
            <Typography variant="body2" color="text.secondary" sx={WRAP_ANYWHERE_SX}>
              {stage.detail}
            </Typography>
          ) : null}
        </Box>
      ))}
    </Box>
  );
}
