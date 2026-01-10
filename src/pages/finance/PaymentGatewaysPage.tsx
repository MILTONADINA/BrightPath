/**
 * Payment Gateways
 * Configure and manage payment integrations
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { IconButton } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SettingsIcon from "@mui/icons-material/Settings";
import HistoryIcon from "@mui/icons-material/History";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { usePaymentGateways, usePaymentTransactions } from "@/hooks/usePaymentGateways";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Gateway { id: string; provider: string; is_active: boolean; is_test_mode: boolean; created_at: string; }
interface Transaction { id: string; amount: number; currency: string; status: string; payment_method?: string; created_at: string; }

export default function PaymentGatewaysPage() {
  const { t } = useTranslation('pages');
  const { gateways, isLoading, toggleGateway } = usePaymentGateways();
  const { transactions } = usePaymentTransactions();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const typedGateways = (gateways || []) as Gateway[];
  const typedTransactions = (transactions || []) as Transaction[];
  const activeGateways = typedGateways.filter(g => g.is_active);
  const completed = typedTransactions.filter(t => t.status === "completed");
  const totalRevenue = completed.reduce((sum, t) => sum + t.amount, 0);

  const statusColors: Record<string, string> = { completed: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", processing: "bg-blue-100 text-blue-800", failed: "bg-red-100 text-red-800", refunded: "bg-gray-100 text-gray-800" };
  const providerColors: Record<string, string> = { mpesa: "bg-green-100 text-green-800", stripe: "bg-purple-100 text-purple-800", paypal: "bg-blue-100 text-blue-800", flutterwave: "bg-orange-100 text-orange-800", paystack: "bg-teal-100 text-teal-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Payment Gateways" description="Configure and manage payment integrations" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gateways</CardTitle>
            <PaymentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedGateways.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeGateways.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Transactions</CardTitle>
            <HistoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedTransactions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <PaymentIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">${totalRevenue.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Payment Gateways</CardTitle><CardDescription>{typedGateways.length} configured</CardDescription></CardHeader>
        <CardContent>
          {typedGateways.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Provider</TableHead><TableHead className="text-center">Mode</TableHead><TableHead className="text-center">Active</TableHead><TableHead>Created</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGateways.map((gw) => (
                  <TableRow key={gw.id}>
                    <TableCell><Badge className={providerColors[gw.provider] || ""}>{gw.provider.toUpperCase()}</Badge></TableCell>
                    <TableCell className="text-center">{gw.is_test_mode ? <Badge variant="outline">Test</Badge> : <Badge>Live</Badge>}</TableCell>
                    <TableCell className="text-center"><Switch checked={gw.is_active} onCheckedChange={(checked) => toggleGateway({ id: gw.id, is_active: checked })} /></TableCell>
                    <TableCell>{format(new Date(gw.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-right">
                      <IconButton size="small" aria-label="Settings">
                        <SettingsIcon className="h-4 w-4 text-muted-foreground" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><PaymentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No payment gateways</p></div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>Last 100 transactions</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.slice(0, 20).map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.created_at), "MMM d, HH:mm")}</TableCell>
                    <TableCell>{tx.payment_method || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[tx.status] || ""}>{tx.status}</Badge></TableCell>
                    <TableCell className="text-right font-bold">{tx.currency} {tx.amount.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-8 text-muted-foreground">No transactions</div>)}
        </CardContent>
      </Card>
    </div>
  );
}
