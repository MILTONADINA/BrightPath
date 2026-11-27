/**
 * Review and decision (feature 04 Screen Requirements; US-04.2, US-04.3).
 * Minimum decision packet only; conflict declaration; reasons required; score
 * labelled "evidence only"; stale-base blocking error; duplicate/shared-contact
 * warning with no auto-merge. Reads GET /admissions/applications/:id/review-packet.
 */
import { useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import { getAdmissionsReviewPacket } from '@/lib/api/admissions-api';
import { NoSchoolState, ReadGate } from './components/AdmissionsStatus';
import { ApplicationNav } from './components/ApplicationNav';
import { DecisionForm } from './components/DecisionForm';
import { PacketSummary } from './components/PacketSummary';
import { ReviewForm } from './components/ReviewForm';
import { useAdmissionsOrganization, useAdmissionsRead } from './components/useAdmissionsRead';

export default function ReviewAndDecision() {
  const { id = '' } = useParams<{ id: string }>();
  const organizationId = useAdmissionsOrganization();
  const packet = useAdmissionsRead(
    organizationId && id ? () => getAdmissionsReviewPacket(organizationId, id) : null,
    [organizationId, id],
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 960 }}>
      <ApplicationNav applicationId={id} title="Review and decision" />
      {!organizationId ? <NoSchoolState /> : (
        <ReadGate status={packet.status} error={packet.error} onRetry={packet.reload}>
          {packet.data ? (
            <>
              <PacketSummary packet={packet.data} />
              <Divider sx={{ my: 3 }} />
              <ReviewForm packet={packet.data} organizationId={organizationId} onSaved={packet.reload} />
              <Divider sx={{ my: 3 }} />
              <DecisionForm packet={packet.data} organizationId={organizationId} onSaved={packet.reload} />
            </>
          ) : null}
        </ReadGate>
      )}
    </Box>
  );
}
