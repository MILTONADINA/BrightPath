import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import { toast } from "sonner";
import {
  addPaymentMethod,
  downloadInvoice,
  fetchBillingInvoices,
  fetchPaymentMethods,
  removePaymentMethod,
  setDefaultPaymentMethod,
  type Invoice,
  type PaymentMethod,
} from "@/lib/api/tenant";
import { usePlanDefinitions, useTenantPlan } from "@/hooks/usePlanGating";
import { ErrorState } from "@/components/shared/ErrorState";
import { downloadFile } from "@/lib/utils/download";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { formatDbDate } from "@/lib/db-calendar-date";

const INVOICE_KEY = ["owner-billing-invoices"] as const;
const METHOD_KEY = ["owner-billing-payment-methods"] as const;
const methodLabel = (type: PaymentMethod["type"]) =>
  ({ card: "Card", bank_transfer: "Bank transfer", mpesa: "M-Pesa" })[type];
const titleCase = (value: string) => value ? value[0].toUpperCase() + value.slice(1) : "No active plan";

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export default function OrganizationBilling() {
  const queryClient = useQueryClient();
  const [methodType, setMethodType] = useState<PaymentMethod["type"]>("card");
  const [lastFour, setLastFour] = useState("");
  const invoicesQuery = useQuery({ queryKey: INVOICE_KEY, queryFn: () => fetchBillingInvoices() });
  const methodsQuery = useQuery({ queryKey: METHOD_KEY, queryFn: fetchPaymentMethods });
  const planQuery = useTenantPlan();
  const plansQuery = usePlanDefinitions();

  const refreshMethods = () => queryClient.invalidateQueries({ queryKey: METHOD_KEY });
  const downloadMutation = useMutation({
    mutationFn: async (invoice: Invoice) => {
      const url = await downloadInvoice(invoice.id);
      downloadFile(url, `invoice-${invoice.invoice_number}.pdf`);
    },
    onSuccess: () => toast.success("Invoice downloaded"),
    onError: () => toast.error("Failed to download invoice"),
  });
  const addMethodMutation = useMutation({
    mutationFn: () => addPaymentMethod({
      type: methodType,
      is_default: (methodsQuery.data?.length ?? 0) === 0,
      ...(lastFour ? { last_four: lastFour, brand: methodType } : {}),
    }),
    onSuccess: () => {
      setLastFour("");
      void refreshMethods();
      toast.success("Payment method added");
    },
    onError: () => toast.error("Failed to add payment method"),
  });
  const defaultMutation = useMutation({
    mutationFn: (methodId: string) => setDefaultPaymentMethod(methodId),
    onSuccess: () => { void refreshMethods(); toast.success("Default payment method updated"); },
    onError: () => toast.error("Failed to update payment method"),
  });
  const removeMutation = useMutation({
    mutationFn: (methodId: string) => removePaymentMethod(methodId),
    onSuccess: () => { void refreshMethods(); toast.success("Payment method removed"); },
    onError: () => toast.error("Failed to remove payment method"),
  });

  const loading = invoicesQuery.isLoading || methodsQuery.isLoading ||
    planQuery.isLoading || plansQuery.isLoading;
  const error = invoicesQuery.error || methodsQuery.error || planQuery.error || plansQuery.error;
  if (loading) {
    return (
      <Box sx={{ minHeight: 240, display: "flex", alignItems: "center", justifyContent: "center", gap: 1.5 }}>
        <CircularProgress size={24} />
        <Typography>Loading billing data…</Typography>
      </Box>
    );
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Billing data unavailable"
        message="Invoices, plans, and payment methods could not be loaded."
        retry={() => {
          void invoicesQuery.refetch();
          void methodsQuery.refetch();
          void planQuery.refetch();
          void plansQuery.refetch();
        }}
      />
    );
  }

  const invoices = invoicesQuery.data ?? [];
  const methods = methodsQuery.data ?? [];
  const canAddMethod = methodType !== "card" || /^\d{4}$/.test(lastFour);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Box>
        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>Billing &amp; Plans</Typography>
        <Typography color="text.secondary">Manage your subscription, invoices, and payment methods</Typography>
      </Box>

      <Card variant="outlined">
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Typography variant="h6">Current plan</Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
            <Typography sx={{ fontWeight: 600 }}>{titleCase(planQuery.data?.plan_tier ?? "")}</Typography>
            {planQuery.data && <Chip size="small" label={titleCase(planQuery.data.status)} color="success" />}
            {planQuery.data?.expires_at && (
              <Typography variant="body2" color="text.secondary">
                Current period ends {new Date(planQuery.data.expires_at).toLocaleDateString()}
              </Typography>
            )}
          </Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {(plansQuery.data ?? []).filter((plan) => plan.is_active).map((plan) => (
              <Chip
                key={plan.id}
                variant="outlined"
                label={`${plan.name} · ${formatMoney(plan.monthly_price, PLAN_CATALOG_CURRENCY)}/month`}
              />
            ))}
          </Box>
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Typography variant="h6">Invoices &amp; history</Typography>
          {invoices.length === 0 ? (
            <Typography color="text.secondary">No invoices yet</Typography>
          ) : invoices.map((invoice) => (
            <Box key={invoice.id} sx={{ display: "flex", alignItems: "center", gap: 2, justifyContent: "space-between", borderTop: 1, borderColor: "divider", pt: 1.5 }}>
              <Box>
                <Typography sx={{ fontWeight: 600 }}>{invoice.invoice_number}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {formatMoney(invoice.amount, invoice.currency)} · Due {formatDbDate(invoice.due_date, "PP")}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Chip size="small" label={titleCase(invoice.status)} />
                <Button
                  size="small"
                  startIcon={<DownloadIcon />}
                  aria-label={`Download ${invoice.invoice_number}`}
                  disabled={downloadMutation.isPending}
                  onClick={() => downloadMutation.mutate(invoice)}
                >
                  Download
                </Button>
              </Box>
            </Box>
          ))}
        </CardContent>
      </Card>

      <Card variant="outlined">
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Typography variant="h6">Saved payment methods</Typography>
          {methods.length === 0 && <Typography color="text.secondary">No saved payment methods</Typography>}
          {methods.map((method) => (
            <Box key={method.id} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
              <Typography>
                {methodLabel(method.type)}{method.last_four ? ` ending ${method.last_four}` : ""}
                {method.is_default ? " · Default" : ""}
              </Typography>
              <Box sx={{ display: "flex", gap: 1 }}>
                {!method.is_default && (
                  <Button size="small" aria-label={`Set ${methodLabel(method.type)} default`} onClick={() => defaultMutation.mutate(method.id)}>
                    Set default
                  </Button>
                )}
                <Button color="error" size="small" aria-label={`Remove ${methodLabel(method.type)}`} onClick={() => removeMutation.mutate(method.id)}>
                  Remove
                </Button>
              </Box>
            </Box>
          ))}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "180px 1fr auto" }, gap: 1.5, alignItems: "center", pt: 1.5, borderTop: 1, borderColor: "divider" }}>
            <FormControl size="small">
              <InputLabel id="payment-method-type-label">Method</InputLabel>
              <Select labelId="payment-method-type-label" label="Method" value={methodType} onChange={(event) => setMethodType(event.target.value as PaymentMethod["type"])}>
                <MenuItem value="card">Card</MenuItem>
                <MenuItem value="mpesa">M-Pesa</MenuItem>
                <MenuItem value="bank_transfer">Bank transfer</MenuItem>
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Last four digits"
              value={lastFour}
              onChange={(event) => setLastFour(event.target.value.replace(/\D/g, "").slice(0, 4))}
            />
            <Button variant="contained" disabled={!canAddMethod || addMethodMutation.isPending} onClick={() => addMethodMutation.mutate()}>
              Add payment method
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
