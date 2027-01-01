/**
 * Feature 47 FR-007, CO-4 (J174): request, approve and revoke the cost-owner
 * approval of a paid alumni channel. The server decides who may do each act.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  approveCostRequest,
  COST_CHANNELS,
  COST_PURPOSES,
  fetchCostHistory,
  requestCostApproval,
  revokeCostApproval,
  type CostReceipt,
} from '@/lib/api/alumni-cost-approvals';
import { CostActionForm, type CostField } from './alumni-cost/CostActionForm';
import { costMessage, isApproved, isInForce, seenVersion } from './alumni-cost/cost-approval-model';

const REQUEST_FIELDS: CostField[] = [
  { name: 'purpose', label: 'Purpose', options: COST_PURPOSES },
  { name: 'channel', label: 'Paid channel', options: COST_CHANNELS },
  { name: 'budgetReference', label: 'Budget reference' },
  { name: 'amountMinor', label: 'Amount in minor units', pattern: '[1-9][0-9]{0,17}', helper: 'Whole number, for example cents' },
  { name: 'currency', label: 'Currency (ISO 4217)', pattern: '[A-Z]{3}' },
  { name: 'expiresAt', label: 'Expires (optional)', type: 'datetime-local', optional: true },
];

function Summary({ receipt }: { receipt: CostReceipt }) {
  const v = receipt.values;
  return (
    <Stack spacing={0.5}>
      <Typography component="h3" variant="subtitle1">
        {v.purpose} by {v.channel}
      </Typography>
      {receipt.operation !== 'COST_REVOKE' && (
        <>
          <Typography variant="body2">
            {v.amountMinor} minor units of {v.currency}, budget {v.budgetReference}
          </Typography>
          <Typography variant="body2">
            {v.expiresAt ? `Expires ${new Date(v.expiresAt).toLocaleString()}` : 'No expiry'}
          </Typography>
        </>
      )}
      <Typography variant="body2">Reason: {receipt.reason}</Typography>
      <Typography variant="body2">Evidence: {receipt.evidenceRef} ({receipt.provenance})</Typography>
    </Stack>
  );
}

const STATUS = { COST_REQUEST: 'Request', COST_APPROVE: 'Approval', COST_REVOKE: 'Revocation' };

export default function AlumniCostApprovalsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  const [open, setOpen] = useState<string | null>(null);
  const history = useQuery({
    queryKey: ['alumni-cost-approvals', school],
    queryFn: fetchCostHistory,
  });
  const reload = () => void history.refetch();
  const receipts = history.data?.receipts ?? [];
  // Decisions need the whole history, read without error.
  const decidable = !!history.data?.complete && !history.isError && !history.isFetching;
  const rows = [...receipts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <Stack spacing={2} sx={{ p: 2, maxWidth: 720 }}>
      <Typography component="h1" variant="h5">Alumni cost approvals</Typography>
      <Typography component="h2" variant="h6">Request an approval</Typography>
      <CostActionForm
        label="Request approval"
        fields={REQUEST_FIELDS}
        submit={(values, evidence) =>
          requestCostApproval({
            ...evidence,
            purpose: values.purpose ?? '',
            channel: values.channel ?? '',
            budgetReference: values.budgetReference ?? '',
            amountMinor: values.amountMinor ?? '',
            currency: values.currency ?? '',
            expiresAt: values.expiresAt ? new Date(values.expiresAt).toISOString() : null,
          })
        }
        onSettled={reload}
      />
      <Typography component="h2" variant="h6">Requests and decisions</Typography>
      {history.isLoading && <CircularProgress aria-label="Loading" />}
      {history.isError && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={reload}>Retry</Button>}>
          {costMessage(history.error, 'Could not load. Try again.')}
        </Alert>
      )}
      {history.data && !history.data.complete && (
        <Alert severity="warning">The history is too long to read in full, so decisions are withheld.</Alert>
      )}
      {history.data && !history.isError && rows.length === 0 && <Typography>No requests yet.</Typography>}
      {rows.map((receipt) => {
        const canApprove = decidable && receipt.operation === 'COST_REQUEST' && !isApproved(receipts, receipt);
        const canRevoke = decidable && isInForce(receipts, receipt);
        const act = canApprove ? 'Approve' : canRevoke ? 'Revoke' : null;
        return (
          <Card key={receipt.id} variant="outlined">
            <CardContent>
              <Typography variant="overline">
                {STATUS[receipt.operation]}
                {isInForce(receipts, receipt) ? ', in force' : ''}
                {receipt.operation === 'COST_REQUEST' && isApproved(receipts, receipt) ? ', approved' : ''}
              </Typography>
              <Summary receipt={receipt} />
              {act && open !== receipt.id && (
                <Button sx={{ minHeight: 48 }} onClick={() => setOpen(receipt.id)}>
                  {act}
                </Button>
              )}
              {act && open === receipt.id && (
                <CostActionForm
                  label={canApprove ? 'Confirm approval' : 'Confirm revocation'}
                  submit={(_values, evidence) => {
                    const expectedVersion = seenVersion(receipts, receipt);
                    return canApprove
                      ? approveCostRequest(receipt.id, { ...evidence, expectedVersion })
                      : revokeCostApproval({
                          ...evidence,
                          expectedVersion,
                          purpose: receipt.values.purpose ?? '',
                          channel: receipt.values.channel ?? '',
                        });
                  }}
                  onSettled={reload}
                />
              )}
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
}
