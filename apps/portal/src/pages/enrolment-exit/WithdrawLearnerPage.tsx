/**
 * Route page for Students > Enrolment > Withdraw (feature 14, US-14.5).
 * Route: /academic/enrollments/:enrolmentId/withdraw (registered by the
 * integrator; see .git/p5-stage/portal-operator-tenant-screens/wiring.md).
 *
 * The school time zone comes only from the server-loaded tenant locale; the
 * placeholder default used before the config loads is never used, so the
 * date picker stays disabled until the real zone is known. The backend
 * resolves the effective school day in the same tenant zone.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import { useParams } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { WITHDRAW_COPY as COPY } from './withdraw-copy';
import { WithdrawLearnerPanel } from './WithdrawLearnerPanel';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function WithdrawLearnerPage() {
  const { enrolmentId = '' } = useParams<{ enrolmentId: string }>();
  const { config, isLoading } = useTenantConfig();
  const schoolTimeZone = config ? config.locale.timezone : null;

  return (
    <DashboardLayout>
      <Box sx={{ display: 'grid', gap: 2, p: { xs: 2, md: 3 }, maxWidth: 880 }}>
        <Box>
          <Typography id="withdraw-learner-title" component="h1" variant="h5" sx={{ fontWeight: 600 }}>
            {COPY.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {COPY.description}
          </Typography>
        </Box>
        {!UUID.test(enrolmentId) ? (
          <Alert severity="error">{COPY.notFound}</Alert>
        ) : isLoading ? (
          <Typography role="status">{COPY.loading}</Typography>
        ) : (
          <WithdrawLearnerPanel enrolmentId={enrolmentId} schoolTimeZone={schoolTimeZone} />
        )}
      </Box>
    </DashboardLayout>
  );
}
