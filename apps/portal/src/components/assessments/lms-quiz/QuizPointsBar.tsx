import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import { compareDecimals, sumDecimals, toUnits } from './quiz-decimal';

interface QuizPointsBarProps {
  points: string[];
  maxScore: string | null;
}

/**
 * Points reconciliation: exact decimal total of question points against the
 * policy maximum, computed with scaled BigInt (never floats). The status is
 * spelled out in words; colour is only a supplement.
 */
export default function QuizPointsBar({ points, maxScore }: QuizPointsBarProps) {
  const total = sumDecimals(points) ?? '0';
  const cmp = maxScore === null ? null : compareDecimals(total, maxScore);
  const status =
    maxScore === null
      ? 'No maximum yet: bind a policy to reconcile.'
      : cmp === 0
        ? 'Reconciled: total equals the maximum.'
        : cmp === -1
          ? 'Under: total is below the maximum.'
          : 'Over: total exceeds the maximum.';

  // Progress percentage for the visual bar only, from integer units (no float input).
  let percent = 0;
  const t = toUnits(total);
  const m = maxScore === null ? null : toUnits(maxScore);
  if (t !== null && m !== null && m > BigInt(0)) {
    const scaled = (t * BigInt(100)) / m;
    percent = scaled > BigInt(100) ? 100 : Number(scaled);
  }

  return (
    <Box component="section" aria-label="Points reconciliation" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography role="status" aria-live="polite">
        Points: <strong>{total}</strong> of <strong>{maxScore ?? '—'}</strong>. {status}
      </Typography>
      <LinearProgress
        variant="determinate"
        value={percent}
        color={cmp === 0 ? 'success' : cmp === 1 ? 'error' : 'primary'}
        aria-label={`Points total ${total} of ${maxScore ?? 'unset'}`}
        sx={{ height: 8, borderRadius: 1 }}
      />
    </Box>
  );
}
