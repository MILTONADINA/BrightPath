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
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/utils';

interface BankTransferRequest {
  id: string;
  reference_number: string;
  amount: number;
  currency: string;
  user_bank_name: string;
  user_account_name: string;
  user_account_number: string;
  recipient_bank_name: string;
  recipient_account_name: string;
  recipient_account_number: string;
  status: string;
  created_at: string;
  expires_at: string;
  payment_proof_url?: string;
  verification_notes?: string;
}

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
      let query = supabase
        .from('bank_transfer_requests')
        .select('*')
        .order('created_at', { ascending: false });

      if (filter !== 'all') {
        query = query.eq('status', filter);
      }

      const { data, error } = await query;

      if (error) throw error;
      setRequests(data || []);
    } catch (error) {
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
      const newStatus = action === 'verify' ? 'verified' : 'rejected';

      const { error } = await supabase
        .from('bank_transfer_requests')
        .update({
          status: newStatus,
          verified_at: new Date().toISOString(),
          verified_by: (await supabase.auth.getUser()).data.user?.id,
          verification_notes: verificationNotes,
        })
        .eq('id', requestId);

      if (error) throw error;

      // Log to payment history
      const request = requests.find((r) => r.id === requestId);
      if (request) {
        await supabase.rpc('log_payment_event', {
          p_tenant_id: (await supabase.auth.getUser()).data.user?.user_metadata?.tenant_id,
          p_payment_type: 'subscription',
          p_payment_method: 'bank_transfer',
          p_amount: request.amount,
          p_currency: request.currency,
          p_status: newStatus === 'verified' ? 'completed' : 'failed',
          p_transaction_id: request.reference_number,
          p_description: `Bank transfer ${newStatus} - ${request.reference_number}`,
        });
      }

      toast({
        title: 'Success',
        description: `Bank transfer ${newStatus} successfully`,
      });

      setSelectedRequest(null);
      setVerificationNotes('');
      loadRequests();
    } catch (error) {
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
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className="h-3 w-3" />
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
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Bank Transfer Verification</CardTitle>
          <CardDescription>Review and verify bank transfer payment requests</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by reference or account name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[200px]">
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
          </div>

          {isLoading ? (
            <div className="flex justify-center p-8">
              <CircularProgress className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="rounded-md border">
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
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No bank transfer requests found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredRequests.map((request) => (
                      <TableRow key={request.id}>
                        <TableCell className="font-mono text-sm">{request.reference_number}</TableCell>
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
                            <DescriptionIcon className="h-4 w-4 mr-1" />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedRequest && (
        <Card>
          <CardHeader>
            <CardTitle>Review Transfer - {selectedRequest.reference_number}</CardTitle>
            <CardDescription>Verify the bank transfer details and approve or reject</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h4 className="font-semibold mb-2">Customer Details</h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Bank:</span> {selectedRequest.user_bank_name}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Account Name:</span> {selectedRequest.user_account_name}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Account Number:</span> {selectedRequest.user_account_number}
                  </div>
                </div>
              </div>
              <div>
                <h4 className="font-semibold mb-2">Payment Details</h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="text-muted-foreground">Amount:</span> {formatCurrency(selectedRequest.amount)}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Reference:</span>{' '}
                    <span className="font-mono">{selectedRequest.reference_number}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Created:</span>{' '}
                    {new Date(selectedRequest.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Verification Notes</label>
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

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSelectedRequest(null)} disabled={isVerifying}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => handleVerify(selectedRequest.id, 'reject')}
                disabled={isVerifying}
              >
                {isVerifying ? <CircularProgress className="h-4 w-4 animate-spin mr-2" /> : <CancelIcon className="h-4 w-4 mr-2" />}
                Reject
              </Button>
              <Button onClick={() => handleVerify(selectedRequest.id, 'verify')} disabled={isVerifying}>
                {isVerifying ? (
                  <CircularProgress className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <CheckCircleIcon className="h-4 w-4 mr-2" />
                )}
                Approve & Activate
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
