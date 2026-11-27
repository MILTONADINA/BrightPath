/**
 * Correction / withdrawal / appeal (feature 04 Screen Requirements; US-04.6).
 * Stale-base conflict view; reason required; appeal notice shows the current
 * version; conflicted-reviewer error. Posts to /corrections, /withdrawal,
 * /admissions/decisions/:id/appeals and /admissions/appeals/:id/resolution.
 * Expiry is a server-side job only; this screen offers no client-clock expiry.
 */
import { useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import { getAdmissionsApplication } from '@/lib/api/admissions-api';
import { AppealForms } from './components/AppealForms';
import { NoSchoolState, ReadGate } from './components/AdmissionsStatus';
import { ApplicationNav } from './components/ApplicationNav';
import { CorrectionForm } from './components/CorrectionForm';
import { WithdrawalForm } from './components/WithdrawalForm';
import { useAdmissionsOrganization, useAdmissionsRead } from './components/useAdmissionsRead';

export default function CorrectionWithdrawalAppeal() {
  const { id = '' } = useParams<{ id: string }>();
  const organizationId = useAdmissionsOrganization();
  const app = useAdmissionsRead(
    organizationId && id ? () => getAdmissionsApplication(organizationId, id) : null,
    [organizationId, id],
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 960 }}>
      <ApplicationNav applicationId={id} title="Correction, withdrawal and appeal" />
      {!organizationId ? <NoSchoolState /> : (
        <ReadGate status={app.status} error={app.error} onRetry={app.reload}>
          {app.data ? (
            <>
              <CorrectionForm app={app.data} organizationId={organizationId} onSaved={app.reload} />
              <Divider sx={{ my: 3 }} />
              <WithdrawalForm app={app.data} organizationId={organizationId} onSaved={app.reload} />
              <Divider sx={{ my: 3 }} />
              <AppealForms app={app.data} organizationId={organizationId} onSaved={app.reload} />
            </>
          ) : null}
        </ReadGate>
      )}
    </Box>
  );
}
