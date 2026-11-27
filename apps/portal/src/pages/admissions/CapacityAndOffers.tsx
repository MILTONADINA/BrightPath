/**
 * Capacity and offers (feature 04 Screen Requirements; US-04.4, US-04.5).
 * Reservation state (reserved, released, expired), offer supersession history,
 * school-local deadline with timezone, response status and "Pending, not
 * admitted" for indeterminate states. Posts to /admissions/decisions/:id/offers,
 * /admissions/offers/:id/capacity-reservations and /admissions/offers/:id/response.
 */
import { useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import { getAdmissionsApplication } from '@/lib/api/admissions-api';
import { NoSchoolState, ReadGate } from './components/AdmissionsStatus';
import { ApplicationNav } from './components/ApplicationNav';
import { IssueOfferForm } from './components/IssueOfferForm';
import { OfferHistory, OfferStatusPanel } from './components/OfferStatusPanel';
import { RecordResponseForm } from './components/RecordResponseForm';
import { ReserveCapacityForm } from './components/ReserveCapacityForm';
import { useAdmissionsOrganization, useAdmissionsRead } from './components/useAdmissionsRead';

export default function CapacityAndOffers() {
  const { id = '' } = useParams<{ id: string }>();
  const organizationId = useAdmissionsOrganization();
  const app = useAdmissionsRead(
    organizationId && id ? () => getAdmissionsApplication(organizationId, id) : null,
    [organizationId, id],
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100 }}>
      <ApplicationNav applicationId={id} title="Capacity and offers" />
      {!organizationId ? <NoSchoolState /> : (
        <ReadGate status={app.status} error={app.error} onRetry={app.reload}>
          {app.data ? (
            <>
              <OfferStatusPanel app={app.data} />
              <OfferHistory app={app.data} />
              <Divider sx={{ my: 3 }} />
              <IssueOfferForm app={app.data} organizationId={organizationId} onSaved={app.reload} />
              <ReserveCapacityForm app={app.data} organizationId={organizationId} onSaved={app.reload} />
              <RecordResponseForm app={app.data} organizationId={organizationId} onSaved={app.reload} />
            </>
          ) : null}
        </ReadGate>
      )}
    </Box>
  );
}
