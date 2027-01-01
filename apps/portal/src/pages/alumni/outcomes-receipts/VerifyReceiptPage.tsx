/** Feature 49 FR-019: a second, named person verifies and publishes. */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useContentIntent } from './useContentIntent';
import {
  publishReceipt,
  verifyReceipt,
  type EvidenceReceipt,
} from '@/lib/api/alumni-evidence-receipts';
import { ReceiptList } from './ReceiptList';
import { receiptsKey } from './receipt-model';
import { ActionFailure } from './ActionFailure';

type Act = { school: string; receipt: EvidenceReceipt };

function Workspace({ school }: { school: string }) {
  const verify = useContentIntent<Act>(
    'verify',
    (v, intent) => verifyReceipt(v.school, v.receipt, intent),
    receiptsKey(school)
  );
  const publish = useContentIntent<Act>(
    'publish',
    (v, intent) => publishReceipt(v.school, v.receipt, intent),
    receiptsKey(school)
  );
  const busy = verify.isPending || publish.isPending;
  return (
    <Stack spacing={2}>
      <ActionFailure error={verify.error ?? publish.error} />
      <ReceiptList
        school={school}
        actions={(receipt) => (
          <>
            {receipt.status === 'ENTERED' && (
              <Button disabled={busy} onClick={() => verify.mutate({ school, receipt })}>
                Verify
              </Button>
            )}
            {receipt.status === 'SUBMITTED' && (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() => publish.mutate({ school, receipt })}
              >
                Publish
              </Button>
            )}
          </>
        )}
      />
    </Stack>
  );
}

export default function VerifyReceiptPage() {
  const school = useAuth().getCurrentOrganizationId();
  return (
    <Stack component="main" spacing={2} sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">
        Verify outcome receipts
      </Typography>
      <Typography>
        You must be a named approver and must not be the person who entered the receipt.
      </Typography>
      {school ? (
        <Workspace key={school} school={school} />
      ) : (
        <Alert severity="info">No school is selected for this account.</Alert>
      )}
    </Stack>
  );
}
