/** Feature 09 (J010): one person drafts quiet hours, a school-named approver signs them. */
import { useState } from 'react';
import { Alert, Button, Container, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import {
  draftQuietHours,
  fetchQuietHours,
  signQuietHours,
  type QuietHoursVersion,
} from '@/lib/api/communication/school-quiet-hours';
import { LifecycleList } from './LifecycleList';
import { QuietHoursForm } from './QuietHoursForm';
import { ReasonDialog } from './ReasonDialog';
import { useSchoolWrite } from './useSchoolWrite';

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

function describe(item: QuietHoursVersion): string {
  const window =
    item.window_kind === 'daily' && item.start_minute != null && item.end_minute != null
      ? `${clock(item.start_minute)} to ${clock(item.end_minute)}`
      : 'no quiet hours';
  return `${item.channel}, version ${item.version}: ${window} (${item.timezone}), from ${new Date(item.effective_from).toLocaleString()}`;
}

export default function SchoolQuietHoursPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const queryKey = ['school-quiet-hours', organizationId];
  const draft = useSchoolWrite(queryKey);
  const sign = useSchoolWrite(queryKey);
  const [signing, setSigning] = useState<QuietHoursVersion | null>(null);

  if (!organizationId)
    return <Alert severity="warning">Your account has no school selected.</Alert>;
  const message = sign.message ?? draft.message;
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Typography variant="h5" component="h1">
          School quiet hours
        </Typography>
        {message && (
          <Alert severity={message.ok ? 'success' : 'error'} role="alert">
            {message.text}
          </Alert>
        )}
        <QuietHoursForm
          busy={draft.busy}
          onChange={draft.changed}
          onSave={(values) =>
            void draft.run(
              (id) => draftQuietHours(organizationId, values, id),
              'Draft saved. It has no effect until signed.'
            )
          }
        />
        <LifecycleList<QuietHoursVersion>
          title="Drafts"
          empty="No drafts."
          queryKey={[...queryKey, 'drafts']}
          load={(after) => fetchQuietHours('drafts', organizationId, after)}
          render={(item) => (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{ width: '100%', justifyContent: 'space-between' }}
            >
              <Typography>{describe(item)}</Typography>
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => {
                  sign.changed();
                  setSigning(item);
                }}
              >
                Sign
              </Button>
            </Stack>
          )}
        />
        <LifecycleList<QuietHoursVersion>
          title="Signed versions"
          empty="No signed version."
          queryKey={[...queryKey, 'signed']}
          load={(after) => fetchQuietHours('signed', organizationId, after)}
          render={(item) => (
            <Typography>
              {describe(item)}
              {item.in_force ? ' — in force' : ''}
            </Typography>
          )}
        />
      </Stack>
      {signing && (
        <ReasonDialog
          title={`Sign ${signing.channel} version ${signing.version}?`}
          confirmLabel="Sign"
          busy={sign.busy}
          onCancel={() => setSigning(null)}
          onConfirm={(reason) =>
            void sign
              .run(
                (id) => signQuietHours(organizationId, signing.id, reason, id),
                'Quiet hours signed.'
              )
              .then(() => setSigning(null))
          }
        />
      )}
    </Container>
  );
}
