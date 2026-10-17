import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import SettingsIcon from "@mui/icons-material/Settings";
import Box from "@mui/material/Box";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { usePaymentGateways } from "@/hooks/usePaymentGateways";
import { ErrorState } from '@/components/shared/ErrorState';

const gatewayInfo = {
  mpesa: { name: "M-Pesa", icon: "\uD83D\uDCF1" },
  stripe: { name: "Stripe", icon: "\uD83D\uDCB3" },
  paypal: { name: "PayPal", icon: "\uD83C\uDD7F\uFE0F" },
  flutterwave: { name: "Flutterwave", icon: "\uD83E\uDD8B" },
  paystack: { name: "Paystack", icon: "\uD83D\uDCCA" },
};

export function PaymentGatewaysTab() {
  const { gateways, isLoading, error, refetch, toggleGateway } = usePaymentGateways();

  if (error) return <ErrorState error={error} retry={() => void refetch()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Card>
        <CardHeader>
          <CardTitle>Payment Gateways</CardTitle>
          <CardDescription>
            Configure payment processors for online transactions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box>Loading payment gateways...</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {Object.entries(gatewayInfo).map(([provider, info]) => {
                const gateway = gateways?.find((g) => g.provider === provider);

                return (
                  <Box key={provider} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box component="span" sx={{ fontSize: '1.5rem' }}>{info.icon}</Box>
                      <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{info.name}</Box>
                        <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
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
                        </Box>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      {gateway && (
                        <Switch
                          checked={gateway.is_active}
                          onCheckedChange={(checked) =>
                            toggleGateway({ id: gateway.id, is_active: checked })
                          }
                        />
                      )}
                      {/* No credentials-config dialog is wired yet; disable so
                          the control isn't shown as a live (but no-op) action. */}
                      <Button
                        size="sm"
                        variant="outline"
                        disabled
                        title="Gateway credential configuration is coming soon"
                      >
                        <SettingsIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                        {gateway ? "Configure" : "Set Up"}
                      </Button>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
