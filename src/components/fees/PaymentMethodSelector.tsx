import { useMemo } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { getConfig } from "@/lib/config";
import { useTranslation } from "react-i18next";

export type PaymentMethod = "mpesa" | "stripe" | "card" | "airtel_money" | "bank_transfer" | "cash" | "mtn_momo" | "tigopesa" | "orange_money";

interface PaymentMethodOption {
  value: PaymentMethod;
  label: string;
  enabled: boolean;
  comingSoon?: boolean;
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
  const { t } = useTranslation();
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

    // Card payment (generic) - only show if not using Stripe and feature is enabled
    if (config.payment.card.enabled && !stripeEnabled) {
      methods.push({
        value: "card",
        label: "Card Payment",
        enabled: false,
        comingSoon: config.payment.card.comingSoon,
        description: "Credit/Debit Card",
      });
    }

    // Airtel Money - always available (fully implemented)
    // Check tenant settings if available, otherwise enable by default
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

    // MTN Mobile Money - always available (fully implemented)
    // Check tenant settings if available, otherwise enable by default
    const mtnEnabled = config.payment.mtnMobileMoney?.enabled !== false || tenantSettings?.mtnEnabled !== false;
    if (mtnEnabled) {
      methods.push({
        value: "mtn_momo",
        label: "MTN Mobile Money",
        enabled: true,
        description: "Pay via MTN Mobile Money",
      });
    }

    // Tigo Pesa
    const tigoEnabled = config.payment.tigoPesa?.enabled !== false || tenantSettings?.tigoEnabled !== false;
    if (tigoEnabled) {
      methods.push({
        value: "tigopesa",
        label: "Tigo Pesa",
        enabled: true,
        description: "Pay via Tigo Pesa",
      });
    }

    // Orange Money
    const orangeEnabled = config.payment.orangeMoney?.enabled !== false || tenantSettings?.orangeEnabled !== false;
    if (orangeEnabled) {
      methods.push({
        value: "orange_money",
        label: "Orange Money",
        enabled: true,
        description: "Pay via Orange Money",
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
  const comingSoonMethods = paymentMethods.filter((m) => !m.enabled);

  if (availableMethods.length === 0 && comingSoonMethods.length === 0) {
    return (
      <div className="space-y-2">
        <Label>{label}</Label>
        <div className="p-4 border rounded-md bg-muted">
          <p className="text-sm text-muted-foreground">
            No payment methods configured. Please contact your administrator to set up payment gateways.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label} *</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id}>
          <SelectValue placeholder="Select payment method" />
        </SelectTrigger>
        <SelectContent>
          {availableMethods.map((method) => (
            <SelectItem key={method.value} value={method.value}>
              <div className="flex items-center gap-2">
                <span>{method.label}</span>
                {method.description && (
                  <span className="text-xs text-muted-foreground">
                    ({method.description})
                  </span>
                )}
              </div>
            </SelectItem>
          ))}

          {comingSoonMethods.length > 0 && (
            <>
              {availableMethods.length > 0 && (
                <div className="px-2 py-1.5">
                  <div className="border-t"></div>
                </div>
              )}
              {comingSoonMethods.map((method) => (
                <SelectItem key={method.value} value={method.value} disabled>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{method.label}</span>
                    <Badge variant="outline" className="text-xs">{t("common.comingSoon")}</Badge>
                  </div>
                </SelectItem>
              ))}
            </>
          )}
        </SelectContent>
      </Select>

      {comingSoonMethods.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t("payments.additionalMethodsComingSoon")}
        </p>
      )}
    </div>
  );
}

