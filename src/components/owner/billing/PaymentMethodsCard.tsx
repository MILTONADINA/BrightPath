import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";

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
    icon: Banknote,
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

      <CardContent className="space-y-4">
        {PAYMENT_METHODS.map((method) => {
          const Icon = method.icon;
          const isEnabled = enabledMethods[method.id];
          const isConfigured = !method.requiresSetup || configured[method.id];

          return (
            <div
              key={method.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"
            >
              <div className="flex items-center gap-4">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <div className="font-medium">{method.name}</div>
                    {isConfigured && (
                      <CheckCircleIcon className="h-4 w-4 text-green-600" />
                    )}
                    {!isConfigured && method.requiresSetup && (
                      <Badge variant="secondary">Setup Required</Badge>
                    )}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {method.description}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {method.requiresSetup && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleConfigure(method.id)}
                  >
                    {isConfigured ? "Reconfigure" : "Configure"}
                  </Button>
                )}
                <div className="flex items-center gap-2">
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={() => toggleMethod(method.id)}
                    disabled={method.requiresSetup && !isConfigured}
                  />
                  <Label className="text-sm cursor-pointer">
                    {isEnabled ? "Enabled" : "Disabled"}
                  </Label>
                </div>
              </div>
            </div>
          );
        })}

        <div className="pt-4 border-t">
          <div className="text-sm font-medium mb-2">Payment Gateway Status</div>
          <div className="space-y-2 text-sm text-muted-foreground">
            <div className="flex items-center justify-between">
              <span>M-Pesa Integration</span>
              <Badge variant={configured.mpesa ? "default" : "secondary"}>
                {configured.mpesa ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>Card Payments</span>
              <Badge variant={configured.card ? "default" : "secondary"}>
                {configured.card ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
