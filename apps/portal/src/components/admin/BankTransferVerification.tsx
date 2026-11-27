import { useState, useEffect, useCallback } from 'react';
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  loadBankTransferRequests,
  verifyBankTransferRequest,
  type BankTransferRequest,
} from '@/lib/api/bank-transfer';
import { useToast } from '@/hooks/useToast';
import { formatCurrency } from '@/lib/utils';
import { Box } from "@mui/material";
import { getTransferStatusBadge } from "./bankTransferStatusBadge";
import { BankTransferReviewCard } from './BankTransferReviewCard';

export function BankTransferVerification() {
  const [requests, setRequests] = useState<BankTransferRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [filter, setFilter] = useState('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<BankTransferRequest | null>(null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const { toast } = useToast();

  const loadRequests = useCallback(async (cursor?: string, append = false) => {
    if (append) setIsLoadingMore(true);
    else setIsLoading(true);
    try {
      const page = await loadBankTransferRequests({
        status: filter,
        search: searchTerm,
        cursor,
      });
      setRequests((current) => append ? [...current, ...page.data] : page.data);
      setNextCursor(page.meta.next_cursor);
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to load bank transfer requests',
        variant: 'destructive',
      });
    } finally {
      if (append) setIsLoadingMore(false);
      else setIsLoading(false);
    }
  }, [filter, searchTerm, toast]);

  useEffect(() => {
    setNextCursor(null);
    void loadRequests();
  }, [loadRequests]);

  const handleVerify = async (requestId: string, action: 'verify' | 'reject') => {
    setIsVerifying(true);
    try {
      const newStatus = await verifyBankTransferRequest(requestId, action, verificationNotes);

      toast({
        title: 'Success',
        description: `Bank transfer ${newStatus} successfully`,
      });

      setSelectedRequest(null);
      setVerificationNotes('');
      void loadRequests();
    } catch {
      toast({
        title: 'Error',
        description: `Failed to ${action} bank transfer`,
        variant: 'destructive',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const filteredRequests = requests.filter(
    (request) =>
      (request.reference_number ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (request.invoice_number ?? '').toLowerCase().includes(searchTerm.toLowerCase())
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
                  placeholder="Search by reference or invoice..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 4 }}
                />
              </Box>
            </Box>
            {/* SelectTrigger only registers trigger props with the Select
                context — it renders no element, so width has to be set on the
                wrapper the (fullWidth) MUI FormControl actually fills. */}
            <Box sx={{ width: '200px' }}>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Destination</TableHead>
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
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                          {request.reference_number ?? 'Not recorded'}
                        </TableCell>
                        <TableCell>
                          {request.currency
                            ? formatCurrency(request.amount, request.currency)
                            : `${request.amount} (currency unavailable)`}
                        </TableCell>
                        <TableCell>{request.invoice_number ?? 'Not recorded'}</TableCell>
                        <TableCell>
                          {request.destination_account?.account_name ?? 'Not recorded'}
                        </TableCell>
                        <TableCell>{getTransferStatusBadge(request.status)}</TableCell>
                        <TableCell>{new Date(request.created_at).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedRequest(request);
                              setVerificationNotes('');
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
          {nextCursor && (
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <Button
                variant="outline"
                disabled={isLoadingMore}
                onClick={() => void loadRequests(nextCursor, true)}
              >
                {isLoadingMore ? 'Loading…' : 'Load older transfers'}
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {selectedRequest && (
        <BankTransferReviewCard
          request={selectedRequest}
          verificationNotes={verificationNotes}
          onNotesChange={setVerificationNotes}
          onVerify={(id, action) => { void handleVerify(id, action); }}
          onCancel={() => setSelectedRequest(null)}
          isVerifying={isVerifying}
        />
      )}
    </Box>
  );
}
