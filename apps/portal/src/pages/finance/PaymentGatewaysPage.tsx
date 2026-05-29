/**
 * Payment Gateways
 * Configure and manage payment integrations
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { IconButton } from "@mui/material";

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

import Box from "@mui/material/Box";

interface Gateway { id: string; provider: string; is_active: boolean; is_test_mode: boolean; created_at: string; }
interface Transaction { id: string; amount: number; currency: string; status: string; payment_method?: string; created_at: string; }

/**
 * Providers without a secure initiate-*-payment edge function cannot process
 * payments, so they must not be activatable from this monitoring page. Keep them
 * visible (a tenant may have a legacy row) but lock activation behind a
 * "Coming soon" state. Supported providers (mpesa, airtel, mtn, stripe) stay
 * fully toggleable.
 */
const COMING_SOON_PROVIDERS = new Set(["flutterwave", "paystack"]);

export default function PaymentGatewaysPage() {
  const { gateways, isLoading, toggleGateway } = usePaymentGateways();
  const { transactions } = usePaymentTransactions();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }

  const typedGateways = (gateways || []) as Gateway[];
  const typedTransactions = (transactions || []) as Transaction[];
  const activeGateways = typedGateways.filter(g => g.is_active);
  const completed = typedTransactions.filter(t => t.status === "completed");
  const totalRevenue = completed.reduce((sum, t) => sum + t.amount, 0);

  const statusColors: Record<string, string> = { completed: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", processing: "bg-blue-100 text-blue-800", failed: "bg-red-100 text-red-800", refunded: "bg-gray-100 text-gray-800" };
  const providerColors: Record<string, string> = { mpesa: "bg-green-100 text-green-800", stripe: "bg-purple-100 text-purple-800", paypal: "bg-blue-100 text-blue-800", flutterwave: "bg-orange-100 text-orange-800", paystack: "bg-teal-100 text-teal-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Payment Gateways" description="Configure and manage payment integrations" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Gateways</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedGateways.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeGateways.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Transactions</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedTransactions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Revenue</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>${totalRevenue.toLocaleString()}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Payment Gateways</CardTitle><CardDescription>{typedGateways.length} configured</CardDescription></CardHeader>
        <CardContent>
          {typedGateways.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Provider</TableHead><TableHead sx={{ textAlign: 'center' }}>Mode</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead>Created</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedGateways.map((gw) => {
                  const isComingSoon = COMING_SOON_PROVIDERS.has(gw.provider.toLowerCase());
                  return (
                  <TableRow key={gw.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Badge className={providerColors[gw.provider] || ""}>{gw.provider.toUpperCase()}</Badge>
                        {isComingSoon && <Badge variant="outline">Coming soon</Badge>}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{gw.is_test_mode ? <Badge variant="outline">Test</Badge> : <Badge>Live</Badge>}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Switch
                        checked={gw.is_active && !isComingSoon}
                        disabled={isComingSoon}
                        onCheckedChange={(checked) => { if (!isComingSoon) toggleGateway({ id: gw.id, is_active: checked }); }}
                      />
                    </TableCell>
                    <TableCell>{format(new Date(gw.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <IconButton size="small" aria-label="Settings" disabled={isComingSoon}>
                        <SettingsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No payment gateways</p></Box>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>Last 100 transactions</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.slice(0, 20).map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.created_at), "MMM d, HH:mm")}</TableCell>
                    <TableCell>{tx.payment_method || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[tx.status] || ""}>{tx.status}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{tx.currency} {tx.amount.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No transactions</Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
