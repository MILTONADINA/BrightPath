import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency } from '@/lib/utils';
import type { BankTransferRequest } from '@/lib/api/bank-transfer';
import { Box } from "@mui/material";

interface BankTransferReviewCardProps {
  request: BankTransferRequest;
  verificationNotes: string;
  onNotesChange: (notes: string) => void;
  onVerify: (requestId: string, action: 'verify' | 'reject') => void;
  onCancel: () => void;
  isVerifying: boolean;
}

export function BankTransferReviewCard({
  request,
  verificationNotes,
  onNotesChange,
  onVerify,
  onCancel,
  isVerifying,
}: BankTransferReviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Review Transfer - {request.reference_number}</CardTitle>
        <CardDescription>Verify the bank transfer details and approve or reject</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <div>
            <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Customer Details</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              <div>
                <Box component="span" sx={{ color: 'text.secondary' }}>Bank:</Box> {request.user_bank_name}
              </div>
              <div>
                <Box component="span" sx={{ color: 'text.secondary' }}>Account Name:</Box> {request.user_account_name}
              </div>
              <div>
                <Box component="span" sx={{ color: 'text.secondary' }}>Account Number:</Box> {request.user_account_number}
              </div>
            </Box>
          </div>
          <div>
            <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Payment Details</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
              <div>
                <Box component="span" sx={{ color: 'text.secondary' }}>Amount:</Box> {formatCurrency(request.amount)}
              </div>
              <div>
                <Box component="span" sx={{ color: 'text.secondary' }}>Reference:</Box>{' '}
                <Box component="span" sx={{ fontFamily: 'monospace' }}>{request.reference_number}</Box>
              </div>
              <div>
                <Box component="span" sx={{ color: 'text.secondary' }}>Created:</Box>{' '}
                {new Date(request.created_at).toLocaleString()}
              </div>
            </Box>
          </div>
        </Box>

        <div>
          <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1, display: 'block' }}>Verification Notes</Box>
          <Textarea
            placeholder="Add notes about this verification..."
            value={verificationNotes}
            onChange={(e) => onNotesChange(e.target.value)}
            rows={3}
          />
        </div>

        <Alert>
          <AlertDescription>
            Please verify that the payment has been received in the system bank account before approving.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <Button variant="outline" onClick={onCancel} disabled={isVerifying}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => onVerify(request.id, 'reject')}
            disabled={isVerifying}
          >
            {isVerifying ? <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite', mr: 1 }} /> : <CancelIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Reject
          </Button>
          <Button onClick={() => onVerify(request.id, 'verify')} disabled={isVerifying}>
            {isVerifying ? (
              <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite', mr: 1 }} />
            ) : (
              <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />
            )}
            Approve & Activate
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
