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
import type { PaymentGateway } from "@/lib/api/financial/gateway-settings";

import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';

interface Gateway { id: string; provider: string; is_active: boolean; is_test_mode: boolean; created_at: string; }

/** The backend gateway DTO carries provider/is_active/is_test_mode/created_at beyond the declared client type. */
function toGateway(gw: PaymentGateway): Gateway {
  const raw: Record<string, unknown> = { ...gw };
  const { provider, is_active, is_test_mode, created_at } = raw;
  return {
    id: gw.id,
    provider: typeof provider === "string" ? provider : gw.type,
    is_active: typeof is_active === "boolean" ? is_active : gw.is_enabled,
    is_test_mode: typeof is_test_mode === "boolean" ? is_test_mode : false,
    created_at: typeof created_at === "string" ? created_at : "",
  };
}
interface Transaction { id: string; amount: string; currency: string; status: string; payment_method?: string; created_at: string; }

/**
 * Providers without a secure initiate-*-payment edge function cannot process
 * payments, so they must not be activatable from this monitoring page. Keep them
 * visible (a tenant may have a legacy row) but lock activation behind a
 * "Coming soon" state. Supported providers (mpesa, airtel, mtn, stripe) stay
 * fully toggleable.
 */
const COMING_SOON_PROVIDERS = new Set(["flutterwave", "paystack"]);

export default function PaymentGatewaysPage() {
  const { gateways, isLoading, error: gatewaysError, refetch: refetchGateways, toggleGateway } = usePaymentGateways();
  const { transactions, settledAggregates, total, isLoading: transactionsLoading, error: transactionsError, refetch: refetchTransactions } = usePaymentTransactions();

  if (isLoading || transactionsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }
  const readError = gatewaysError || transactionsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchGateways(), refetchTransactions()])} />;

  const typedGateways = (gateways || []).map(toGateway);
  const typedTransactions = (transactions || []) as Transaction[];
  const activeGateways = typedGateways.filter(g => g.is_active);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { completed: "success", pending: "warning", processing: "secondary", failed: "destructive", refunded: "outline" };
  const providerColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { mpesa: "success", stripe: "secondary", paypal: "secondary", flutterwave: "warning", paystack: "success" };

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{total ?? typedTransactions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Revenue</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1rem', fontWeight: 700, color: 'green.600' }}>{settledAggregates?.length ? settledAggregates.map((aggregate) => `${aggregate.currency} ${aggregate.amount}`).join(' · ') : 'No completed revenue'}</Box></CardContent>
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
                        <Badge variant={providerColors[gw.provider] || "outline"}>{gw.provider.toUpperCase()}</Badge>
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
                    <TableCell>{gw.created_at ? format(new Date(gw.created_at), "MMM d, yyyy") : "—"}</TableCell>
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
        <CardHeader><CardTitle>Recent Transactions</CardTitle><CardDescription>{typedTransactions.length} transactions loaded</CardDescription></CardHeader>
        <CardContent>
          {typedTransactions.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'right' }}>Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTransactions.map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell>{format(new Date(tx.created_at), "MMM d, HH:mm")}</TableCell>
                    <TableCell>{tx.payment_method || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[tx.status] || "outline"}>{tx.status}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'right', fontWeight: 700 }}>{tx.currency} {tx.amount}</TableCell>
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
