import { useState } from 'react';

import CircularProgress from "@mui/material/CircularProgress";
import { downloadDayLabel } from "@/lib/utils/download";

import DownloadIcon from "@mui/icons-material/Download";
import SearchIcon from "@mui/icons-material/Search";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import BusinessIcon from "@mui/icons-material/Business";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { usePaymentHistory } from '@/hooks/queries/usePayments';
import { ErrorState } from '@/components/shared/ErrorState';
import { buildPaymentHistoryCsv } from './payment-history-csv';
import { cohortExportsBuildEnabled } from '@/lib/cohort-exports/flag';
import { routeClientExportToServerJob } from '@/lib/cohort-exports/client-export-gate';
import { Box } from "@mui/material";

export function PaymentHistoryView() {
  const [filterMethod, setFilterMethod] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const {
    data: history = [],
    isLoading,
    isError,
    isSuccess,
    error,
    refetch,
  } = usePaymentHistory({
    method: filterMethod, 
    status: filterStatus 
  });

  const getMethodIcon = (method: string) => {
    const icons: Record<string, typeof CreditCardIcon> = {
      card: CreditCardIcon,
      mpesa: SmartphoneIcon,
      bank_transfer: BusinessIcon,
    };
    const Icon = icons[method] || CreditCardIcon;
    return <Icon sx={{ height: 16, width: 16 }} />;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      completed: 'default',
      pending: 'secondary',
      failed: 'destructive',
      refunded: 'secondary',
      cancelled: 'destructive',
    };

    return <Badge variant={variants[status] || 'secondary'}>{status}</Badge>;
  };

  const exportToCSV = async () => {
    // FR-008: loaded payment rows are never built into a browser file when the
    // cohort-export flag is ON (no server purpose exists, so it is refused).
    if (
      cohortExportsBuildEnabled() &&
      (await routeClientExportToServerJob({ label: 'Payment history', server: null }))
    ) {
      return;
    }
    const csv = buildPaymentHistoryCsv(filteredHistory);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payment-history-${downloadDayLabel()}.csv`;
    a.click();
  };

  const filteredHistory = history.filter(
    (h) =>
      h.transaction_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      h.transaction_ref?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      h.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Payment History</CardTitle>
            <CardDescription>View all payment transactions and their statuses</CardDescription>
          </div>
          <Button
            onClick={() => { void exportToCSV(); }}
            variant="outline"
            size="sm"
            disabled={!isSuccess || isError || isLoading}
          >
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Export CSV
          </Button>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', left: 8, top: 10, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search by transaction ID or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                sx={{ pl: 4 }}
              />
            </Box>
          </Box>
          <Select value={filterMethod} onValueChange={setFilterMethod}>
            <SelectTrigger sx={{ width: '180px' }}>
              <SelectValue placeholder="Payment method" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Methods</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="mpesa">M-Pesa</SelectItem>
              <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger sx={{ width: '180px' }}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress size={24} />
          </Box>
        ) : isError ? (
          <ErrorState
            error={error}
            title="Payment history unavailable"
            message="The ledger could not be loaded. Retry before viewing or exporting payments."
            retry={() => { void refetch(); }}
            retryLabel="Retry payment history"
          />
        ) : (
          <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHistory.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} sx={{ textAlign: 'center', color: 'text.secondary' }}>
                      No payment history found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredHistory.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell sx={{ fontSize: '0.875rem' }}>{new Date(item.created_at).toLocaleDateString()}</TableCell>
                      <TableCell sx={{ textTransform: 'capitalize' }}>{item.payment_type}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          {getMethodIcon(item.payment_method)}
                          <Box component="span" sx={{ textTransform: 'capitalize' }}>{item.payment_method.replace('_', ' ')}</Box>
                        </Box>
                      </TableCell>
                      {/* payments.currency is per-row; every sibling table already passes it. */}
                      <TableCell sx={{ fontWeight: 500 }}>{formatCurrency(item.amount, item.currency ?? undefined)}</TableCell>
                      <TableCell>{getStatusBadge(item.status)}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                        {item.transaction_id || item.transaction_ref || '-'}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.description || '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Box>
        )}

        {!isLoading && !isError && filteredHistory.length > 0 && (
          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Showing {filteredHistory.length} of {history.length} transactions
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
