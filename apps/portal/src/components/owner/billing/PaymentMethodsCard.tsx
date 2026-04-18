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
import { useState } from "react";
import { toast } from "sonner";
import { Box } from "@mui/material";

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
  const [enabledMethods, setEnabledMethods] = useState<Record<string, boolean>>({
    mpesa: true,
    bank_transfer: true,
    card: false,
    cash: true,
  });

  const [configured, _setConfigured] = useState<Record<string, boolean>>({
    mpesa: false,
    card: false,
  });

  const toggleMethod = (methodId: string) => {
    if (PAYMENT_METHODS.find(m => m.id === methodId)?.requiresSetup && !configured[methodId]) {
      toast.error("Please configure this payment method first");
      return;
    }

    setEnabledMethods({
      ...enabledMethods,
      [methodId]: !enabledMethods[methodId],
    });

    toast.success(
      enabledMethods[methodId]
        ? `${PAYMENT_METHODS.find(m => m.id === methodId)?.name} disabled`
        : `${PAYMENT_METHODS.find(m => m.id === methodId)?.name} enabled`
    );
  };

  const handleConfigure = (_methodId: string) => {
    // In production, open configuration dialog
    toast.success("Configuration dialog would open here");
  };

  return (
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
                    onCheckedChange={() => toggleMethod(method.id)}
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
  );
}
