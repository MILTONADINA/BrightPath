import { useMemo } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { getConfig } from "@/lib/config";


export type PaymentMethod = "mpesa" | "stripe" | "card" | "airtel_money" | "bank_transfer" | "cash" | "mtn_momo";

interface PaymentMethodOption {
  value: PaymentMethod;
  label: string;
  enabled: boolean;
  description?: string;
}

/**
 * The tenant's OWN provider agreements. A gateway-backed method is offered
 * only when the flag for it is explicitly `true`.
 *
 * INV-TRUTH-002: this used to be an optional escape hatch that no call site
 * supplied, while availability was decided by build-time config defaults
 * (`airtelMoney.enabled` and `mtnMobileMoney.enabled` both default to TRUE in
 * lib/config.ts) combined with `tenantSettings?.x !== false` — which is `true`
 * for `undefined`. So every payer, on every tenant, was offered Airtel Money
 * and MTN Mobile Money whether or not the school held an agreement with either,
 * while M-Pesa (build default `false`) was HIDDEN from a Kenyan school that had
 * nothing else. Selecting one started a charge against a provider the tenant
 * had never configured.
 */
export interface TenantPaymentProviderSettings {
  mpesaEnabled?: boolean;
  stripeEnabled?: boolean;
  cardEnabled?: boolean;
  airtelEnabled?: boolean;
  mtnEnabled?: boolean;
}

interface PaymentMethodSelectorProps {
  value: string;
  onValueChange: (value: PaymentMethod) => void;
  label?: string;
  id?: string;
  includeManualMethods?: boolean;
  /**
   * Omitted means "this tenant's providers are UNKNOWN", not "all of them".
   * No gateway-backed method is offered in that case.
   */
  tenantSettings?: TenantPaymentProviderSettings;
}

export function PaymentMethodSelector({
  value,
  onValueChange,
  label = "Payment Method",
  id = "payment-method",
  includeManualMethods = true,
  tenantSettings,
}: PaymentMethodSelectorProps) {
  const config = getConfig();

  const paymentMethods = useMemo((): PaymentMethodOption[] => {
    const methods: PaymentMethodOption[] = [];

    /**
     * A gateway-backed provider is offered only when the TENANT says so.
     * `lib/config` contains UI defaults, not a tenant capability contract: its
     * M-Pesa default is false while Airtel/MTN default true, so treating those
     * defaults as grants or vetoes recreates the exact cross-tenant lie this
     * component is closing. Provider enablement comes from persisted tenant
     * settings; deployment support is enforced by the backend when charging.
     */
    const offered = (tenantFlag: boolean | undefined) => tenantFlag === true;

    if (offered(tenantSettings?.mpesaEnabled)) {
      methods.push({
        value: "mpesa",
        label: "M-Pesa",
        enabled: true,
        description: "Pay via M-Pesa STK Push",
      });
    }

    const stripeOffered = offered(
      tenantSettings?.stripeEnabled,
    );
    if (stripeOffered) {
      methods.push({
        value: "stripe",
        label: "Card Payment (Stripe)",
        enabled: true,
        description: "Pay with credit/debit card",
      });
    }

    // Generic card acquiring — only where the tenant has one and Stripe is not
    // already covering cards.
    if (!stripeOffered && offered(tenantSettings?.cardEnabled)) {
      methods.push({
        value: "card",
        label: "Card Payment",
        enabled: true,
        description: "Credit/Debit Card",
      });
    }

    if (offered(tenantSettings?.airtelEnabled)) {
      methods.push({
        value: "airtel_money",
        label: "Airtel Money",
        enabled: true,
        description: "Pay via Airtel Money",
      });
    }

    if (offered(tenantSettings?.mtnEnabled)) {
      methods.push({
        value: "mtn_momo",
        label: "MTN Mobile Money",
        enabled: true,
        description: "Pay via MTN Mobile Money",
      });
    }

    // Manual settlement paths. These commit the payer to no provider — the
    // bank-transfer dialog resolves the school's own account row, and cash is
    // recorded by a member of staff — so they are not gated on a gateway
    // agreement.
    if (config.payment.bankTransfer.enabled) {
      methods.push({
        value: "bank_transfer",
        label: "Bank Transfer",
        enabled: true,
        description: config.payment.bankTransfer.manualVerification ? "Manual verification required" : "Direct bank transfer",
      });
    }

    if (includeManualMethods) {
      methods.push(
        {
          value: "cash",
          label: "Cash",
          enabled: true,
          description: "Cash payment (manual entry)",
        }
      );
    }

    return methods;
  }, [config, includeManualMethods, tenantSettings]);

  const availableMethods = paymentMethods.filter((m) => m.enabled);
  // Nothing told us what this school has agreed to, so nothing electronic is
  // offered — and the payer is told why rather than shown a shorter list with
  // no explanation.
  const providersUnknown = !tenantSettings;

  if (availableMethods.length === 0) {
    return (
      <Box sx={{ '& > * + *': { mt: 1 } }}>
        <Label>{label}</Label>
        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'action.hover' }}>
          <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {providersUnknown
              ? "This school's payment providers could not be confirmed, so no online payment method is offered. Please contact the school office."
              : 'No payment methods configured. Please contact your administrator to set up payment gateways.'}
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ '& > * + *': { mt: 1 } }}>
      <Label htmlFor={id}>{label} *</Label>
      {providersUnknown && (
        <Typography role="status" sx={{ fontSize: '0.75rem', color: 'warning.dark', mb: 1 }}>
          Online payment providers could not be confirmed for this school, so only
          the methods below are available.
        </Typography>
      )}
      <Select
        value={value}
        onValueChange={(next) => {
          const match = availableMethods.find((m) => m.value === next);
          if (match) onValueChange(match.value);
        }}
      >
        <SelectTrigger id={id}>
          <SelectValue placeholder="Select payment method" />
        </SelectTrigger>
        <SelectContent>
          {availableMethods.map((method) => (
            <SelectItem key={method.value} value={method.value}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <span>{method.label}</span>
                {method.description && (
                  <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    ({method.description})
                  </Box>
                )}
              </Box>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Box>
  );
}
