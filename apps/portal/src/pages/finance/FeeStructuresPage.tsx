/**
 * Fee Structures Manager
 * Configure fee structures and view statistics
 */

import MonetizationOnIcon from "@mui/icons-material/MonetizationOn";
import { ErrorState } from "@/components/shared/ErrorState";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import ReceiptIcon from "@mui/icons-material/Receipt";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useFeeStructures, useFeeStats } from "@/hooks/queries/useFinancial";
import { formatFeeAggregate, type FeeCurrencyResolution } from "@/lib/fee-currency";

import Box from "@mui/material/Box";

interface FeeStructure { id: string; name: string; description?: string; amount: string; category?: string; academic_year_id?: string; created_at?: string; }
interface FeeStats { currency: string | null; totalInvoiced: string; totalCollected: string; totalOutstanding: string; collectionRate: number; invoiceCount: number; paidInvoices: number; overdueInvoices: number; }

export default function FeeStructuresPage() {
  const { data: structures, isLoading, error: structuresError, refetch: refetchStructures } = useFeeStructures();
  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useFeeStats();

  if (isLoading || statsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  const readError = structuresError || statsError;
  // INV-TRUTH-001: failed structure/stat reads are not zero collections or an
  // empty fee-structure registry.
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void Promise.all([refetchStructures(), refetchStats()])}
      />
    );
  }
  const typedStructures = (structures || []) as FeeStructure[];
  const typedStats = (stats || { currency: null, totalInvoiced: "0.00", totalCollected: "0.00", totalOutstanding: "0.00", collectionRate: 0, invoiceCount: 0, paidInvoices: 0, overdueInvoices: 0 }) as FeeStats;

  // A tenant's ledger may be KES, NGN, USD or any other ISO-4217 code, so the
  // old hardcoded "$" mislabelled every non-USD school's fees (a KES 15,000 fee
  // shown as "$15,000" misstates it ~130x). The unit comes from the backend
  // aggregate, which scopes /finance/stats to exactly one currency and names it.
  // `formatFeeAggregate` (which wraps lib/utils.formatCurrency — the formatter
  // already used across pages/finance, unlike lib/payments/currency whose
  // closed `Currency` union cannot accept an arbitrary server-supplied code)
  // refuses to invent a denomination when the unit is unknown. fee_structures
  // has no currency column, so its amounts are in that same tenant unit.
  const feeCurrency: FeeCurrencyResolution = typedStats.currency
    ? { kind: "single", currency: typedStats.currency }
    : { kind: "unavailable" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Fee Structures" description="Configure fee structures and view collection statistics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoiced</CardTitle>
            <MonetizationOnIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{formatFeeAggregate(typedStats.totalInvoiced, feeCurrency)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collected</CardTitle>
            <AccountBalanceIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{formatFeeAggregate(typedStats.totalCollected, feeCurrency)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Outstanding</CardTitle>
            <ReceiptIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{formatFeeAggregate(typedStats.totalOutstanding, feeCurrency)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collection Rate</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.collectionRate.toFixed(1)}%</Box><Progress value={typedStats.collectionRate} sx={{ mt: 1, height: 8 }} /></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardContent sx={{ pt: 3, textAlign: 'center' }}><Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{typedStats.invoiceCount}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Invoices</Box></CardContent>
        </Card>
        <Card>
          <CardContent sx={{ pt: 3, textAlign: 'center' }}><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'green.600' }}>{typedStats.paidInvoices}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Paid Invoices</Box></CardContent>
        </Card>
        <Card>
          <CardContent sx={{ pt: 3, textAlign: 'center' }}><Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'red.600' }}>{typedStats.overdueInvoices}</Box><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overdue Invoices</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Fee Structures</CardTitle><CardDescription>{typedStructures.length} structures</CardDescription></CardHeader>
        <CardContent>
          {typedStructures.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead>Category</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedStructures.map((fee) => (
                  <TableRow key={fee.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{fee.name}</TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fee.description || "-"}</TableCell>
                    <TableCell><Badge variant="outline">{fee.category || "General"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{formatFeeAggregate(fee.amount, feeCurrency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MonetizationOnIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No fee structures</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
