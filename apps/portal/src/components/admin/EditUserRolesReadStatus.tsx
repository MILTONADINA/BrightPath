import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { RolesOnRecord } from '@/components/staff/RolesOnRecord';
import type { useEditUserRoleTicks } from './useEditUserRoleTicks';

/** What the read after a failed save found, or that it could not be made. */
export function EditUserRolesReadStatus({
  ticks,
}: {
  ticks: ReturnType<typeof useEditUserRoleTicks>;
}) {
  if (!ticks.needsRead) return null;
  if (ticks.readFailed) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            type="button"
            color="inherit"
            onClick={ticks.retryRead}
            sx={{ minHeight: 48, minWidth: 48 }}
          >
            Retry
          </Button>
        }
      >
        Could not load. Try again.
      </Alert>
    );
  }
  if (ticks.isReady && !ticks.hasChanges) return null;
  return <RolesOnRecord roles={ticks.shownRoles} isReading={!ticks.isReady} />;
}
