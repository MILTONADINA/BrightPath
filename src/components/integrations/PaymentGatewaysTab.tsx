import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import SettingsIcon from "@mui/icons-material/Settings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { usePaymentGateways } from "@/hooks/usePaymentGateways";

const gatewayInfo = {
  mpesa: { name: "M-Pesa", icon: "📱" },
  stripe: { name: "Stripe", icon: "💳" },
  paypal: { name: "PayPal", icon: "🅿️" },
  flutterwave: { name: "Flutterwave", icon: "🦋" },
  paystack: { name: "Paystack", icon: "📊" },
};

export function PaymentGatewaysTab() {
  const { gateways, isLoading, toggleGateway } = usePaymentGateways();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Payment Gateways</CardTitle>
          <CardDescription>
            Configure payment processors for online transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading payment gateways...</div>
          ) : (
            <div className="space-y-3">
              {Object.entries(gatewayInfo).map(([provider, info]) => {
                const gateway = gateways?.find((g) => g.provider === provider);
                
                return (
                  <div key={provider} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{info.icon}</span>
                      <div>
                        <p className="font-medium">{info.name}</p>
                        <div className="flex gap-2 mt-1">
                          {gateway ? (
                            <>
                              {gateway.is_active ? (
                                <Badge variant="secondary">Active</Badge>
                              ) : (
                                <Badge variant="outline">Configured</Badge>
                              )}
                              {gateway.is_test_mode && (
                                <Badge variant="outline">Test Mode</Badge>
                              )}
                            </>
                          ) : (
                            <Badge variant="outline">Not Configured</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {gateway && (
                        <Switch
                          checked={gateway.is_active}
                          onCheckedChange={(checked) =>
                            toggleGateway({ id: gateway.id, is_active: checked })
                          }
                        />
                      )}
                      <Button size="sm" variant="outline">
                        <SettingsIcon className="h-4 w-4 mr-2" />
                        {gateway ? "Configure" : "Set Up"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
