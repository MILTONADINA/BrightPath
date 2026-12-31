import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { readSchoolStanding, type SchoolStandingView } from '@/lib/api/self-signup/school-standing-api';

/**
 * INV-AUTHZ-555: the caller's own school standing. Presentation only; the
 * backend guard decides what may be written. It renders nothing while loading,
 * for a paid school and where there is no standing to report.
 */
export function SchoolStandingBanner() {
  const [standing, setStanding] = useState<SchoolStandingView | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback((alive: () => boolean = () => true) => {
    setFailed(false);
    readSchoolStanding()
      .then((value) => { if (alive()) setStanding(value); })
      .catch(() => { if (alive()) { setStanding(null); setFailed(true); } });
  }, []);
  useEffect(() => {
    let current = true;
    load(() => current);
    return () => { current = false; };
  }, [load]);

  if (!failed && (!standing || standing.state === 'paid')) return null;
  return (
    <Box component="section" aria-label="School subscription standing" sx={{ mb: 2 }}>
      {failed && (
        <Alert severity="error" action={<Button sx={{ minHeight: 48 }} onClick={() => load()}>Retry</Button>}>
          Could not load. Try again.
        </Alert>
      )}
      {standing?.state === 'trial' && (
        <Alert severity="info" role="status">
          {`Free trial: ${standing.daysLeft} days left. It ends on ${standing.trialEndsAt.slice(0, 10)}.`}
        </Alert>
      )}
      {standing?.state === 'read_only' && (
        <Alert severity="warning" role="status">
          Read-only: you can view and export your data, but not change it. Nothing is deleted for non-payment.
        </Alert>
      )}
      {standing?.state === 'restricted' && (
        <Alert severity="warning" role="status">School access is restricted.</Alert>
      )}
      {standing?.state === 'grace' && (
        <Alert severity="warning" role="status">Renewal is overdue. Full access continues during the grace period.</Alert>
      )}
    </Box>
  );
}
