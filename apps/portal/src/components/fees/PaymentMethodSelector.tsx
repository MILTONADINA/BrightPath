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

interface PaymentMethodSelectorProps {
  value: string;
  onValueChange: (value: PaymentMethod) => void;
  label?: string;
  id?: string;
  includeManualMethods?: boolean;
  tenantSettings?: {
    mpesaEnabled?: boolean;
    stripeEnabled?: boolean;
    airtelEnabled?: boolean;
    mtnEnabled?: boolean;
  };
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

    // M-Pesa - check both global config and tenant settings
    const mpesaEnabled = config.payment.mpesa.enabled || tenantSettings?.mpesaEnabled;
    if (mpesaEnabled) {
      methods.push({
        value: "mpesa",
        label: "M-Pesa",
        enabled: true,
        description: "Pay via M-Pesa STK Push",
      });
    }

    // Stripe/Card payment - check both global config and tenant settings
    const stripeEnabled = config.payment.stripe.enabled || tenantSettings?.stripeEnabled;
    if (stripeEnabled) {
      methods.push({
        value: "stripe",
        label: "Card Payment (Stripe)",
        enabled: true,
        description: "Pay with credit/debit card",
      });
    }

    // Card payment (generic) - show if not using Stripe and feature is enabled
    if (config.payment.card.enabled && !stripeEnabled) {
      methods.push({
        value: "card",
        label: "Card Payment",
        enabled: true,
        description: "Credit/Debit Card",
      });
    }

    // Airtel Money - fully implemented
    const airtelEnabled = config.payment.airtelMoney.enabled || tenantSettings?.airtelEnabled !== false;
    if (airtelEnabled) {
      methods.push({
        value: "airtel_money",
        label: "Airtel Money",
        enabled: true,
        description: "Pay via Airtel Money",
      });
    }

    // Bank Transfer - show if enabled
    if (config.payment.bankTransfer.enabled) {
      methods.push({
        value: "bank_transfer",
        label: "Bank Transfer",
        enabled: true,
        description: config.payment.bankTransfer.manualVerification ? "Manual verification required" : "Direct bank transfer",
      });
    }

    // MTN Mobile Money - fully implemented
    const mtnEnabled = config.payment.mtnMobileMoney?.enabled !== false || tenantSettings?.mtnEnabled !== false;
    if (mtnEnabled) {
      methods.push({
        value: "mtn_momo",
        label: "MTN Mobile Money",
        enabled: true,
        description: "Pay via MTN Mobile Money",
      });
    }

    // Manual methods (for admin use)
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

  if (availableMethods.length === 0) {
    return (
      <Box sx={{ '& > * + *': { mt: 1 } }}>
        <Label>{label}</Label>
        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'action.hover' }}>
          <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            No payment methods configured. Please contact your administrator to set up payment gateways.
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ '& > * + *': { mt: 1 } }}>
      <Label htmlFor={id}>{label} *</Label>
      <Select value={value} onValueChange={onValueChange}>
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
