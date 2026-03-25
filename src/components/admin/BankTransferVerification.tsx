import { useState, useEffect, useCallback } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  loadBankTransferRequests,
  verifyBankTransferRequest,
  logBankTransferPaymentEvent,
  type BankTransferRequest,
} from '@/lib/api/bank-transfer';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/utils';
import { Box } from "@mui/material";

export function BankTransferVerification() {
  const [requests, setRequests] = useState<BankTransferRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('instructions_sent');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<BankTransferRequest | null>(null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const { toast } = useToast();

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await loadBankTransferRequests(filter);
      setRequests(data);
    } catch (_error) {
      toast({
        title: 'Error',
        description: 'Failed to load bank transfer requests',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [filter, toast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleVerify = async (requestId: string, action: 'verify' | 'reject') => {
    setIsVerifying(true);
    try {
      const newStatus = await verifyBankTransferRequest(requestId, action, verificationNotes);

      // Log to payment history
      const request = requests.find((r) => r.id === requestId);
      if (request) {
        await logBankTransferPaymentEvent(
          request,
          newStatus === 'verified' ? 'completed' : 'failed'
        );
      }

      toast({
        title: 'Success',
        description: `Bank transfer ${newStatus} successfully`,
      });

      setSelectedRequest(null);
      setVerificationNotes('');
      loadRequests();
    } catch (_error) {
      toast({
        title: 'Error',
        description: `Failed to ${action} bank transfer`,
        variant: 'destructive',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: 'default' | 'secondary' | 'destructive'; icon: typeof CheckCircle }> = {
      pending: { variant: 'secondary', icon: AccessTimeIcon },
      instructions_sent: { variant: 'default', icon: AccessTimeIcon },
      verified: { variant: 'default', icon: CheckCircleIcon },
      rejected: { variant: 'destructive', icon: CancelIcon },
    };

    const config = variants[status] || variants.pending;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Icon sx={{ height: 12, width: 12 }} />
        {status.replace('_', ' ')}
      </Badge>
    );
  };

  const filteredRequests = requests.filter(
    (request) =>
      request.reference_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.user_account_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Bank Transfer Verification</CardTitle>
          <CardDescription>Review and verify bank transfer payment requests</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 2 }}>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
                <Input
                  placeholder="Search by reference or account name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 4 }}
                />
              </Box>
            </Box>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger sx={{ width: '200px' }}>
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="instructions_sent">Instructions Sent</SelectItem>
                <SelectItem value="under_review">Under Review</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
              <CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite' }} />
            </Box>
          ) : (
            <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Account Name</TableHead>
                    <TableHead>Bank</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} sx={{ textAlign: 'center', color: 'text.secondary' }}>
                        No bank transfer requests found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{request.reference_number}</TableCell>
                        <TableCell>{formatCurrency(request.amount)}</TableCell>
                        <TableCell>{request.user_account_name}</TableCell>
                        <TableCell>{request.user_bank_name}</TableCell>
                        <TableCell>{getStatusBadge(request.status)}</TableCell>
                        <TableCell>{new Date(request.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRequest(request);
                              setVerificationNotes(request.verification_notes || '');
                            }}
                          >
                            <DescriptionIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Box>
          )}
        </CardContent>
      </Card>

      {selectedRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Review Transfer - {selectedRequest.reference_number}</CardTitle>
            <CardDescription>Verify the bank transfer details and approve or reject</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <div>
                <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Customer Details</Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Bank:</Box> {selectedRequest.user_bank_name}
                  </div>
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Account Name:</Box> {selectedRequest.user_account_name}
                  </div>
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Account Number:</Box> {selectedRequest.user_account_number}
                  </div>
                </Box>
              </div>
              <div>
                <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Payment Details</Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Amount:</Box> {formatCurrency(selectedRequest.amount)}
                  </div>
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Reference:</Box>{' '}
                    <Box component="span" sx={{ fontFamily: 'monospace' }}>{selectedRequest.reference_number}</Box>
                  </div>
                  <div>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Created:</Box>{' '}
                    {new Date(selectedRequest.created_at).toLocaleString()}
                  </div>
                </Box>
              </div>
            </Box>

            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1, display: 'block' }}>Verification Notes</label>
              <Textarea
                placeholder="Add notes about this verification..."
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
                rows={3}
              />
            </div>

            <Alert>
              <AlertDescription>
                Please verify that the payment has been received in the system bank account before approving.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
              <Button variant="outline" onClick={() => setSelectedRequest(null)} disabled={isVerifying}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleVerify(selectedRequest.id, 'reject')}
                disabled={isVerifying}
              >
                {isVerifying ? <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite', mr: 1 }} /> : <CancelIcon sx={{ height: 16, width: 16, mr: 1 }} />}
                Reject
              </Button>
              <Button onClick={() => handleVerify(selectedRequest.id, 'verify')} disabled={isVerifying}>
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
      )}
    </Box>
  );
}
