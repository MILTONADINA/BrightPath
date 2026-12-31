/**
 * Feature 09 FR-031: draft a notice for one class, and decide the notices other
 * people drafted. What is offered follows the live projection only; the backend
 * authorizes every call.
 */
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { DraftNoticeForm } from './DraftNoticeForm';
import { NoticeList } from './NoticeList';
import { STRINGS } from './bulk-notices.strings';

export default function BulkNoticesPage() {
  const projection = useCapabilityProjection();
  const drafts = projectionAdmits(projection, 'communication.message.send');
  const approves = projectionAdmits(projection, 'communication.dispatch');

  return (
    <Stack spacing={3} sx={{ p: 2, maxWidth: 720 }}>
      <Typography variant="h4" component="h1">{STRINGS.heading}</Typography>
      {!drafts && !approves ? (
        <Alert severity="info" role="status">{STRINGS.unavailable}</Alert>
      ) : (
        <Alert severity="info" role="status">{STRINGS.testOnly}</Alert>
      )}
      {drafts && (
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">New notice</Typography>
          <DraftNoticeForm />
          <Typography variant="h6" component="h2">My notices</Typography>
          <NoticeList queue="own" />
        </Stack>
      )}
      {approves && (
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">Waiting for approval</Typography>
          <NoticeList queue="pending" />
        </Stack>
      )}
    </Stack>
  );
}
