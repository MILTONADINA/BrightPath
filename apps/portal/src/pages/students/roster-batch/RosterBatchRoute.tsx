/**
 * Entry points for the roster batch screen, kept in a NEW file so the shared
 * route table and Students.tsx need only a one-line import each (see
 * .git/p5-stage/g1-portal-roster-batch/wiring.md for the integrator).
 *
 * - `RosterBatchRoutePage`: lazy page for `/students/roster-batch`.
 * - `RosterBatchEntryButton`: Students-area button, rendered only for actors
 *   holding the roster batch grant (presentation only; the server re-checks).
 */
import { lazy } from 'react';
import Button from '@mui/material/Button';
import PlaylistAddOutlined from '@mui/icons-material/PlaylistAddOutlined';
import { Link as RouterLink } from 'react-router-dom';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { canUseRosterBatch } from './roster-batch-access';
import { useRosterBatchStrings } from './roster-batch.strings';

export const ROSTER_BATCH_PATH = '/students/roster-batch';

export const RosterBatchRoutePage = lazy(() => import('./RosterBatchPage'));

export function RosterBatchEntryButton() {
  const t = useRosterBatchStrings();
  const projection = useCapabilityProjection();
  if (!canUseRosterBatch(projection)) return null;
  return (
    <Button
      component={RouterLink}
      to={ROSTER_BATCH_PATH}
      variant="outlined"
      startIcon={<PlaylistAddOutlined />}
      sx={{ minBlockSize: 48 }}
    >
      {t('title')}
    </Button>
  );
}
