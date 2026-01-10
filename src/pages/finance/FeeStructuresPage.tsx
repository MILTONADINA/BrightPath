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
import { useTranslation } from "react-i18next";

interface FeeStructure { id: string; name: string; description?: string; amount: number; category?: string; academic_year_id?: string; created_at?: string; }
interface FeeStats { totalInvoiced: number; totalCollected: number; totalOutstanding: number; collectionRate: number; invoiceCount: number; paidInvoices: number; overdueInvoices: number; }

export default function FeeStructuresPage() {
  const { t } = useTranslation('pages');
  const { data: structures, isLoading, error: structuresError } = useFeeStructures();
  const { data: stats, error: statsError } = useFeeStats();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedStructures = (structures || []) as FeeStructure[];
  const typedStats = (stats || { totalInvoiced: 0, totalCollected: 0, totalOutstanding: 0, collectionRate: 0, invoiceCount: 0, paidInvoices: 0, overdueInvoices: 0 }) as FeeStats;

  return (
    <div className="space-y-6">
      <PageHeader title="Fee Structures" description="Configure fee structures and view collection statistics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
            <MonetizationOnIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">${typedStats.totalInvoiced.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Collected</CardTitle>
            <AccountBalanceIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${typedStats.totalCollected.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
            <ReceiptIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">${typedStats.totalOutstanding.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Collection Rate</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.collectionRate.toFixed(1)}%</div><Progress value={typedStats.collectionRate} className="mt-2 h-2" /></CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6 text-center"><div className="text-3xl font-bold">{typedStats.invoiceCount}</div><div className="text-sm text-muted-foreground">Total Invoices</div></CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center"><div className="text-3xl font-bold text-green-600">{typedStats.paidInvoices}</div><div className="text-sm text-muted-foreground">Paid Invoices</div></CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center"><div className="text-3xl font-bold text-red-600">{typedStats.overdueInvoices}</div><div className="text-sm text-muted-foreground">Overdue Invoices</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Fee Structures</CardTitle><CardDescription>{typedStructures.length} structures</CardDescription></CardHeader>
        <CardContent>
          {typedStructures.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedStructures.map((fee) => (
                  <TableRow key={fee.id}>
                    <TableCell className="font-medium">{fee.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{fee.description || "-"}</TableCell>
                    <TableCell><Badge variant="outline">{fee.category || "General"}</Badge></TableCell>
                    <TableCell className="text-right font-bold">${fee.amount?.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><MonetizationOnIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No fee structures</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
