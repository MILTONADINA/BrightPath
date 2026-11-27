import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import LocalAtmIcon from "@mui/icons-material/LocalAtm";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Box } from "@mui/material";
import {
  fetchPaymentGateway,
  upsertPaymentGateway,
} from "@/lib/api/settings/payment-gateways";
import {
  ConfigureGatewayDialog,
  type ConfigureGatewayMethod,
} from "./ConfigureGatewayDialog";

// Each card method maps to a backend payment-gateway provider key. Card payments
// run through the Stripe gateway (shared with the Integrations page), so the
// configured/enabled state stays consistent across surfaces.
const PROVIDER_BY_METHOD: Record<string, string> = {
  mpesa: "mpesa",
  bank_transfer: "bank_transfer",
  card: "stripe",
  cash: "cash",
};

const PAYMENT_METHODS = [
  {
    id: "mpesa",
    name: "M-Pesa",
    icon: SmartphoneIcon,
    description: "Mobile money payments via M-Pesa",
    requiresSetup: true,
    setupFields: ["Business Short Code", "Consumer Key", "Consumer Secret"],
  },
  {
    id: "bank_transfer",
    name: "Bank Transfer",
    icon: BusinessIcon,
    description: "Direct bank transfers",
    requiresSetup: false,
  },
  {
    id: "card",
    name: "Credit/Debit Card",
    icon: CreditCardIcon,
    description: "Card payments (requires payment gateway)",
    requiresSetup: true,
    setupFields: ["API Key", "Secret Key", "Webhook URL"],
  },
  {
    id: "cash",
    name: "Cash",
    icon: LocalAtmIcon,
    description: "In-person cash payments",
    requiresSetup: false,
  },
];

export function PaymentMethodsCard() {
  const [enabledMethods, setEnabledMethods] = useState<Record<string, boolean>>({});
  const [configured, setConfigured] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [configureMethod, setConfigureMethod] =
    useState<ConfigureGatewayMethod | null>(null);

  // Rehydrate enablement + configured state from the backend gateway settings
  // (one row per provider, tenant-scoped) so reloads reflect what was saved.
  const reload = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const rows = await Promise.all(
        PAYMENT_METHODS.map(async (m) => ({
          id: m.id,
          settings: await fetchPaymentGateway(PROVIDER_BY_METHOD[m.id]),
        }))
      );
      const enabled: Record<string, boolean> = {};
      const isConf: Record<string, boolean> = {};
      for (const { id, settings } of rows) {
        enabled[id] = settings?.is_enabled ?? false;
        isConf[id] = settings?.is_configured ?? false;
      }
      setEnabledMethods(enabled);
      setConfigured(isConf);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Payment methods could not be loaded");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const toggleMethod = async (methodId: string) => {
    const method = PAYMENT_METHODS.find((m) => m.id === methodId);
    if (method?.requiresSetup && !configured[methodId]) {
      toast.error("Please configure this payment method first");
      return;
    }

    const next = !enabledMethods[methodId];
    setEnabledMethods((prev) => ({ ...prev, [methodId]: next }));
    try {
      // No config blob — preserve-on-empty keeps any stored credentials intact.
      await upsertPaymentGateway(PROVIDER_BY_METHOD[methodId], {
        is_enabled: next,
      });
      toast.success(`${method?.name} ${next ? "enabled" : "disabled"}`);
    } catch {
      setEnabledMethods((prev) => ({ ...prev, [methodId]: !next }));
      toast.error(`Failed to update ${method?.name}`);
    }
  };

  const handleConfigure = (methodId: string) => {
    const method = PAYMENT_METHODS.find((m) => m.id === methodId);
    if (method) setConfigureMethod(method);
  };

  if (isLoading) {
    return (
      <Card><CardHeader><CardTitle>Payment Methods</CardTitle></CardHeader>
        <CardContent role="status">Loading payment methods…</CardContent>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card>
        <CardHeader><CardTitle>Payment Methods</CardTitle></CardHeader>
        <CardContent role="alert" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box>Payment gateway settings could not be loaded. No provider is being reported as inactive or unconfigured.</Box>
          <Box sx={{ color: "text.secondary" }}>{loadError}</Box>
          <Button variant="outline" onClick={() => { void reload(); }}>Retry</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle>Payment Methods</CardTitle>
        <CardDescription>Manage accepted payment methods for subscriptions</CardDescription>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {PAYMENT_METHODS.map((method) => {
          const Icon = method.icon;
          const isEnabled = enabledMethods[method.id];
          const isConfigured = !method.requiresSetup || configured[method.id];

          return (
            <Box
              key={method.id}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' } }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'action.selected' }}>
                  <Icon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ fontWeight: 500 }}>{method.name}</Box>
                    {isConfigured && (
                      <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    )}
                    {!isConfigured && method.requiresSetup && (
                      <Badge variant="secondary">Setup Required</Badge>
                    )}
                  </Box>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {method.description}
                  </Box>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                {method.requiresSetup && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleConfigure(method.id)}
                  >
                    {isConfigured ? "Reconfigure" : "Configure"}
                  </Button>
                )}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={() => { void toggleMethod(method.id); /* toggleMethod catches its own errors */ }}
                    disabled={method.requiresSetup && !isConfigured}
                  />
                  <Label sx={{ fontSize: '0.875rem', cursor: 'pointer' }}>
                    {isEnabled ? "Enabled" : "Disabled"}
                  </Label>
                </Box>
              </Box>
            </Box>
          );
        })}

        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Payment Gateway Status</Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>M-Pesa Integration</span>
              <Badge variant={configured.mpesa ? "default" : "secondary"}>
                {configured.mpesa ? "Active" : "Inactive"}
              </Badge>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Card Payments</span>
              <Badge variant={configured.card ? "default" : "secondary"}>
                {configured.card ? "Active" : "Inactive"}
              </Badge>
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>

    <ConfigureGatewayDialog
      method={configureMethod}
      provider={configureMethod ? PROVIDER_BY_METHOD[configureMethod.id] : ""}
      isEnabled={
        configureMethod ? !!enabledMethods[configureMethod.id] : false
      }
      onClose={() => setConfigureMethod(null)}
      onSaved={() => void reload()}
    />
    </>
  );
}
