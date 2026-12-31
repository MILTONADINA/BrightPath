/**
 * Single-learner enrolment (BP-ENROLMENT-CREATE-001; feature 96 FR-013, FR-014):
 * authorize a prerequisite, then enrol. Shown only when the live capability
 * projection admits the operation; the school is the signed-in person's current
 * school and is never chosen here.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { NotAvailable } from './EnrolmentNotices';
import { PrerequisitePanel } from './PrerequisitePanel';
import { MembershipPanel, type Handoff } from './MembershipPanel';

export default function EnrolmentMembershipPage() {
  const { getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const organizationId = getCurrentOrganizationId();
  const [handoff, setHandoff] = useState<Handoff | null>(null);

  const body = () => {
    if (projection.status === 'loading') {
      return (
        <Stack direction="row" spacing={2} role="status">
          <CircularProgress size={24} aria-label="Loading" />
          <Typography>Loading</Typography>
        </Stack>
      );
    }
    if (!projectionAdmits(projection, 'BP-ENROLMENT-CREATE-001')) return <NotAvailable />;
    if (!organizationId) {
      return <Alert severity="info">There is no current school for your account, so nobody can be enrolled here.</Alert>;
    }
    return (
      <Stack spacing={3} divider={<Divider />} key={organizationId}>
        <PrerequisitePanel
          organizationId={organizationId}
          onAuthorized={(record, learner) =>
            setHandoff({ organizationId: record.organization_id, recordId: record.id, learner })
          }
        />
        {/* A record authorized for another school (the school changed mid-request) is never carried over. */}
        <MembershipPanel
          organizationId={organizationId}
          handoff={handoff?.organizationId === organizationId ? handoff : null}
        />
      </Stack>
    );
  };

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, md: 3 } }}>
      <Typography variant="h5" component="h1" gutterBottom>
        Enrol one learner
      </Typography>
      {body()}
    </Box>
  );
}
